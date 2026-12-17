"""Exercise registration and risk scoring in a disposable local PostgreSQL cluster.

Run with the ML virtual environment after building the backend JAR. Requires PostgreSQL binaries.
"""
import argparse
import os
from pathlib import Path
import secrets
import shutil
import socket
import subprocess
import sys
import tempfile
import time

import httpx

ROOT = Path(__file__).resolve().parents[1]
FLAGS = getattr(subprocess, 'CREATE_NO_WINDOW', 0)
FEATURES = {'age': '[60-70)', 'number_inpatient': 1, 'number_emergency': 0,
            'number_outpatient': 2, 'time_in_hospital': 4, 'num_lab_procedures': 30,
            'num_medications': 12, 'number_diagnoses': 7, 'A1Cresult': 'not_recorded'}


def free_port() -> int:
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        return sock.getsockname()[1]


def resolve_java(command: str) -> str:
    """Bypass Windows Java shims so terminating the child stops the JVM itself."""
    result = subprocess.run([command, '-XshowSettings:properties', '-version'], capture_output=True,
                            text=True, creationflags=FLAGS, check=True)
    for line in (result.stdout + result.stderr).splitlines():
        if line.strip().startswith('java.home = '):
            executable = Path(line.split(' = ', 1)[1].strip()) / 'bin' / ('java.exe' if os.name == 'nt' else 'java')
            if executable.is_file():
                return str(executable)
    return command


def wait_for(url: str, process: subprocess.Popen) -> None:
    end = time.monotonic() + 100
    while time.monotonic() < end:
        if process.poll() is not None:
            raise RuntimeError(f'Service exited before {url} became ready.')
        try:
            if httpx.get(url, timeout=2).status_code == 200:
                return
        except httpx.HTTPError:
            pass
        time.sleep(1)
    raise TimeoutError(f'Timed out waiting for {url}.')


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--postgres-bin', type=Path, required=True)
    parser.add_argument('--java', default=shutil.which('java') or 'java')
    parser.add_argument('--jar', type=Path, default=ROOT / 'backend/target/risklens-backend-0.1.0-SNAPSHOT.jar')
    args = parser.parse_args()
    if not args.jar.is_file():
        parser.error('Build the backend JAR with mvnw package first.')
    temp = Path(tempfile.mkdtemp(prefix='risklens-smoke-')).resolve()
    pgdata = temp / 'pgdata'
    processes = []
    logs = []
    started = False

    def pg(program: str, *arguments: str) -> None:
        # A started server can inherit a capture pipe on Windows and keep it open.
        output = {'stdout': subprocess.DEVNULL, 'stderr': subprocess.DEVNULL} if program == 'pg_ctl' else {'capture_output': True}
        subprocess.run([str(args.postgres_bin / (program + ('.exe' if os.name == 'nt' else ''))), *arguments],
                       cwd=temp, check=True, text=True, creationflags=FLAGS, **output)

    def launch(command: list[str], cwd: Path, env: dict[str, str], log_name: str) -> subprocess.Popen:
        log = (temp / log_name).open('w', encoding='utf-8')
        logs.append(log)
        process = subprocess.Popen(command, cwd=cwd, env=env, stdout=log, stderr=subprocess.STDOUT, creationflags=FLAGS)
        processes.append(process)
        return process

    try:
        db_port, ml_port, api_port = free_port(), free_port(), free_port()
        if len({db_port, ml_port, api_port}) != 3:
            raise RuntimeError('A port was reused. Run again.')
        pg('initdb', '-D', str(pgdata), '-A', 'trust', '-U', 'risklens', '-E', 'UTF8')
        pg('pg_ctl', '-D', str(pgdata), '-l', str(temp / 'postgres.log'), '-o', f'-h 127.0.0.1 -p {db_port}', '-w', 'start')
        started = True
        env = dict(os.environ)
        for key in list(env):
            if key.startswith(('SPRING_', 'DATABASE_URL', 'PG')):
                del env[key]
        token = secrets.token_hex(32)
        env.update({'ML_SERVICE_TOKEN': token, 'RISKLENS_DEMO_SEED': 'false',
                    'SPRING_DATASOURCE_URL': f'jdbc:postgresql://127.0.0.1:{db_port}/postgres',
                    'SPRING_DATASOURCE_USERNAME': 'risklens', 'SPRING_DATASOURCE_PASSWORD': 'unused',
                    'SPRING_FLYWAY_URL': f'jdbc:postgresql://127.0.0.1:{db_port}/postgres',
                    'SPRING_FLYWAY_USER': 'risklens', 'SPRING_FLYWAY_PASSWORD': 'unused',
                    'ML_SERVICE_URL': f'http://127.0.0.1:{ml_port}', 'SERVER_PORT': str(api_port),
                    'SERVER_ADDRESS': '127.0.0.1'})
        ml = launch([sys.executable, '-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', str(ml_port)],
                    ROOT / 'ml-service', env, 'ml.log')
        wait_for(f'http://127.0.0.1:{ml_port}/health', ml)
        api = launch([resolve_java(args.java), '-jar', str(args.jar.resolve())], temp, env, 'backend.log')
        base = f'http://127.0.0.1:{api_port}/api'
        wait_for(base + '/health', api)
        invite_file = temp / 'test.invite.sql'
        result = subprocess.run([sys.executable, str(ROOT / 'scripts/create_registration_invite.py'),
                                 '--organization', 'Smoke Test', '--slug', 'smoke-test', '--email', 'smoke@example.org',
                                 '--role', 'care_manager', '--create-organization', '--output', str(invite_file)],
                                check=True, capture_output=True, text=True, creationflags=FLAGS)
        code = result.stdout.strip().splitlines()[-1].split()[-1]
        pg('psql', '-h', '127.0.0.1', '-p', str(db_port), '-U', 'risklens', '-d', 'postgres',
           '-v', 'ON_ERROR_STOP=1', '-f', str(invite_file))
        with httpx.Client(base_url=base, timeout=30) as client:
            registration = {'fullName': 'Smoke User', 'email': 'smoke@example.org', 'organisation': 'Smoke Test',
                            'password': 'SmokeTest!2026', 'role': 'care_manager', 'invitationCode': code}
            assert client.post('/auth/register', json={**registration, 'role': 'data_engineer'}).status_code == 400
            assert client.post('/auth/register', json=registration).status_code == 201
            assert client.get('/auth/me').status_code == 401
            assert client.post('/auth/login', json={'email': registration['email'], 'password': registration['password']}).status_code == 200
            assert client.get('/auth/me').json()['role'] == 'care_manager'
            catalog = client.get('/disease-risk/models')
            catalog.raise_for_status()
            csrf = client.get('/auth/csrf').json()
            headers = {csrf['headerName']: csrf['token']}
            for model in catalog.json()['models']:
                assert model['available']
                response = client.post('/disease-risk/score', headers=headers,
                                       json={'modelId': model['id'], 'features': FEATURES, 'cohortConfirmed': True})
                response.raise_for_status()
                assert 0 <= response.json()['score'] <= 100
            batch = client.post('/disease-risk/score-batch', headers=headers,
                                json={'modelId': 'type1_diabetes', 'rows': [FEATURES, FEATURES], 'cohortConfirmed': True})
            batch.raise_for_status()
            assert len(batch.json()['results']) == 2
            audit = client.get('/audit')
            audit.raise_for_status()
            events = [event for event in audit.json() if event['title'] == 'Disease research estimate']
            assert len(events) == 4
            assert any('encounter count 2' in event['detail'] for event in events)
        print('Isolated smoke test passed: migration, invitation, registration, login, model catalog, all three scores and CSV batch API.')
    except Exception:
        for name in ['backend.log', 'ml.log', 'postgres.log']:
            path = temp / name
            if path.exists():
                print(f'--- {name} ---\n' + path.read_text(encoding='utf-8', errors='replace')[-3500:], file=sys.stderr)
        raise
    finally:
        for process in reversed(processes):
            process.terminate()
            try:
                process.wait(timeout=10)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait()
        for log in logs:
            log.close()
        if started or (pgdata / 'postmaster.pid').exists():
            pg('pg_ctl', '-D', str(pgdata), '-m', 'fast', '-w', 'stop')
        print(f'Temporary test files retained at {temp}. PostgreSQL has been stopped if it started.')


if __name__ == '__main__':
    main()
