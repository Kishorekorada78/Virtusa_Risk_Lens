"""Browser and API workflow audit using disposable PostgreSQL and local services.

Build the backend JAR and frontend dependencies first. Run with the ML virtual
environment, with httpx and playwright installed. No production database is used.
"""
import argparse
from datetime import date, timedelta
import os
from pathlib import Path
import secrets
import shutil
import subprocess
import sys
import tempfile
import time

import httpx
from playwright.sync_api import expect, sync_playwright
from smoke_isolated import ROOT, FLAGS, FEATURES, free_port, wait_for, resolve_java


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--postgres-bin', type=Path, required=True)
    parser.add_argument('--chrome', required=True)
    parser.add_argument('--java', default=shutil.which('java') or 'java')
    args = parser.parse_args()
    jar = ROOT / 'backend/target/risklens-backend-0.1.0-SNAPSHOT.jar'
    if not jar.exists():
        parser.error('Build the backend JAR first.')
    temp = Path(tempfile.mkdtemp(prefix='risklens-audit-')).resolve()
    pgdata = temp / 'pgdata'
    processes, logs = [], []
    results = []

    def pg(program, *arguments):
        output = {'stdout': subprocess.DEVNULL, 'stderr': subprocess.DEVNULL} if program == 'pg_ctl' else {'capture_output': True}
        subprocess.run([str(args.postgres_bin / (program + ('.exe' if os.name == 'nt' else ''))), *arguments],
                       cwd=temp, check=True, text=True, creationflags=FLAGS, **output)

    def launch(command, cwd, env, name):
        log = (temp / name).open('w', encoding='utf-8')
        logs.append(log)
        process = subprocess.Popen(command, cwd=cwd, env=env, stdout=log, stderr=subprocess.STDOUT, creationflags=FLAGS)
        processes.append(process)
        return process

    def check(label, condition):
        results.append((label, bool(condition)))
        print(('PASS ' if condition else 'FAIL ') + label, flush=True)
        if not condition:
            raise AssertionError(label)

    try:
        ports = set()
        while len(ports) < 4:
            ports.add(free_port())
        db_port, ml_port, api_port, web_port = sorted(ports)
        pg('initdb', '-D', str(pgdata), '-A', 'trust', '-U', 'risklens', '-E', 'UTF8')
        pg('pg_ctl', '-D', str(pgdata), '-l', str(temp / 'postgres.log'), '-o', f'-h 127.0.0.1 -p {db_port}', '-w', 'start')
        env = {k: v for k, v in os.environ.items() if not k.startswith(('SPRING_', 'DATABASE_URL', 'PG', 'VITE_'))}
        env.update({'ML_SERVICE_TOKEN': secrets.token_hex(32), 'RISKLENS_DEMO_SEED': 'false',
                    'CORS_ALLOWED_ORIGINS': f'http://127.0.0.1:{web_port}',
                    'SPRING_DATASOURCE_URL': f'jdbc:postgresql://127.0.0.1:{db_port}/postgres',
                    'SPRING_DATASOURCE_USERNAME': 'risklens', 'SPRING_DATASOURCE_PASSWORD': 'unused',
                    'SPRING_FLYWAY_URL': f'jdbc:postgresql://127.0.0.1:{db_port}/postgres',
                    'SPRING_FLYWAY_USER': 'risklens', 'SPRING_FLYWAY_PASSWORD': 'unused',
                    'ML_SERVICE_URL': f'http://127.0.0.1:{ml_port}', 'SERVER_PORT': str(api_port),
                    'SERVER_ADDRESS': '127.0.0.1'})
        ml = launch([sys.executable, '-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', str(ml_port)],
                    ROOT / 'ml-service', env, 'ml.log')
        wait_for(f'http://127.0.0.1:{ml_port}/health', ml)
        api = launch([resolve_java(args.java), '-jar', str(jar)], temp, env, 'backend.log')
        base = f'http://127.0.0.1:{api_port}/api'
        wait_for(base + '/health', api)
        web_env = {**env, 'VITE_DEV_PROXY_TARGET': f'http://127.0.0.1:{api_port}', 'VITE_API_BASE_URL': '/api'}
        web = launch([shutil.which('node') or 'node', str(ROOT / 'frontend/node_modules/vite/bin/vite.js'),
                      '--host', '127.0.0.1', '--port', str(web_port), '--strictPort'], ROOT / 'frontend', web_env, 'vite.log')
        site = f'http://127.0.0.1:{web_port}'
        wait_for(site, web)

        accounts = {}
        for role in ('data_engineer', 'care_manager'):
            email = role + '@example.org'
            invite = temp / (role + '.invite.sql')
            output = subprocess.run([sys.executable, str(ROOT / 'scripts/create_registration_invite.py'),
                '--organization', 'Audit Clinic', '--slug', 'audit-clinic', '--email', email,
                '--role', role, '--create-organization', '--output', str(invite)], check=True,
                capture_output=True, text=True, creationflags=FLAGS)
            pg('psql', '-h', '127.0.0.1', '-p', str(db_port), '-U', 'risklens', '-d', 'postgres',
               '-v', 'ON_ERROR_STOP=1', '-f', str(invite))
            accounts[role] = {'email': email, 'password': 'AuditTest!2026', 'role': role,
                              'fullName': 'Audit Tester', 'organisation': 'Audit Clinic',
                              'invitationCode': output.stdout.strip().splitlines()[-1].split()[-1]}

        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=args.chrome, headless=True)
            context = browser.new_context(accept_downloads=True)
            page = context.new_page()
            page.set_default_timeout(12000)
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('requestfailed', lambda request: print('REQUEST FAILED', request.url.split('?')[0], request.failure, flush=True))
            page.goto(site + '/register')
            page.get_by_role('radio', name='Data engineer').click()
            engineer = accounts['data_engineer']
            for selector, value in {'#fullName': engineer['fullName'], '#org': engineer['organisation'],
                '#work-email': engineer['email'], '#invitation-code': engineer['invitationCode'],
                '#new-password': engineer['password'], '#confirm-password': engineer['password']}.items():
                page.locator(selector).fill(value)
            page.locator('#accept-terms').check()
            page.get_by_role('button', name='Create account', exact=True).click()
            try:
                page.get_by_role('link', name='Sign in as Data engineer').wait_for()
            except Exception:
                print('Registration page feedback: ' + page.locator('body').inner_text()[-3000:], file=sys.stderr)
                raise
            check('Registration stays on success screen', '/register' in page.url)
            check('Registration does not create a session', context.request.get(site + '/api/auth/me').status == 401)
            page.get_by_role('link', name='Sign in as Data engineer').click()
            page.locator('#email').fill(engineer['email'])
            page.locator('#password').fill(engineer['password'])
            page.get_by_role('button', name='Sign in', exact=True).click()
            page.wait_for_url('**/upload')
            check('Engineer sign-in routes to upload', '/upload' in page.url)

            def api_call(method, path, **kwargs):
                cookies = {c['name']: c['value'] for c in context.cookies()}
                if method != 'GET':
                    context.request.get(site + '/api/auth/csrf')
                    cookies = {c['name']: c['value'] for c in context.cookies()}
                    kwargs['headers'] = {**kwargs.get('headers', {}), 'X-XSRF-TOKEN': cookies.get('XSRF-TOKEN', '')}
                return context.request.fetch(site + '/api' + path, method=method, **kwargs)

            check('Engineer cannot access care home API', api_call('GET', '/home').status == 403)
            invalid = api_call('POST', '/datasets/validate', multipart={
                'file': {'name': 'lookup.csv', 'mimeType': 'text/csv',
                         'buffer': b'admission_type_id,description\n1,Example\n'}})
            check('Incomplete CSV flagged by validation', invalid.ok and not invalid.json()['allPassed'])
            page.locator('input[type=file]').set_input_files(str(ROOT / 'data/demo/customer_a.csv'))
            page.locator('#dataset-name').fill('Audit synthetic cohort')
            page.locator('#dataset-customer').fill('Audit Clinic')
            page.get_by_role('button', name='Upload and register').click()
            page.get_by_role('link', name='Continue to mapping').wait_for(timeout=60000)
            check('CSV upload and registration visible', True)
            page.get_by_role('link', name='Continue to mapping').click()
            page.get_by_text('Dataset fields', exact=True).wait_for()
            mapping = api_call('GET', '/mapping').json()
            check('Mapping contains required fields', mapping['progress']['totalRequired'] > 0)
            for field in mapping['fields']:
                if field['required'] and not field['approved']:
                    switch = page.get_by_role('switch', name=f"Approve mapping {field['source']} to {field['target']}", exact=True)
                    switch.click()
                    expect(switch).to_have_attribute('aria-checked', 'true')
                    check('Approve field ' + field['source'], True)
            mapping = api_call('GET', '/mapping').json()
            check('Required mappings approved', mapping['progress']['allApproved'])
            page.get_by_role('button', name='Approve mapping', exact=True).click()
            page.wait_for_url('**/upload', timeout=90000)
            check('Approved cohort scored', api_call('GET', '/pipeline').ok)
            check('Engineer monitoring API responds', api_call('GET', '/insights/monitoring').ok)
            for route, heading in {'/upload': 'Upload data', '/mapping': 'Mapping approval',
                '/monitoring': 'Workspace monitoring', '/disease-risk': 'Disease risk analysis',
                '/evidence': 'Evidence report', '/audit': 'Audit log', '/profile': 'Your profile', '/settings': 'Settings'}.items():
                page.goto(site + route)
                page.get_by_role('heading', name=heading, exact=True).wait_for()
                check('Engineer page ' + route, not '/login' in page.url)

            catalog = api_call('GET', '/disease-risk/models').json()
            page.goto(site + '/disease-risk')
            for index, field in enumerate(catalog['features']):
                control = page.locator('fieldset').first.locator('input, select').nth(index)
                if field['kind'] == 'choice':
                    control.select_option(str(FEATURES[field['key']]))
                else:
                    control.fill(str(FEATURES[field['key']]))
            page.get_by_label('I confirm the encounter meets this cohort definition and the patient was discharged home.').check()
            page.get_by_role('button', name='Calculate estimate').click()
            page.get_by_role('heading', name='Type 1 diabetes readmission estimate').wait_for()
            check('Disease estimate rendered in browser', True)
            import csv
            batch_file = temp / 'audit-input.csv'
            with batch_file.open('w', newline='', encoding='utf-8') as output:
                writer = csv.DictWriter(output, fieldnames=list(FEATURES))
                writer.writeheader()
                writer.writerows([FEATURES, FEATURES])
            page.locator('input[type=file]').set_input_files(str(batch_file))
            page.get_by_label('I confirm every row meets the selected cohort and discharge criteria.').check()
            page.get_by_role('button', name='Calculate batch estimates').click()
            with page.expect_download() as download:
                page.get_by_role('button', name='Download 2 research estimates').click()
            check('Disease batch results downloaded', download.value.suggested_filename == 'risklens-research-estimates.csv')
            for model in catalog['models']:
                response = api_call('POST', '/disease-risk/score', data={'modelId': model['id'], 'features': FEATURES, 'cohortConfirmed': True})
                check('Disease model ' + model['id'], model['available'] and response.ok and 0 <= response.json()['score'] <= 100)
            research_file = temp / 'research-input.csv'
            with research_file.open('w', newline='', encoding='utf-8') as output:
                writer = csv.DictWriter(output, fieldnames=['member_id', *FEATURES])
                writer.writeheader()
                writer.writerows([{'member_id': 'AUDIT-001', **FEATURES}, {'member_id': 'AUDIT-002', **FEATURES}])
            page.goto(site + '/research-workflow')
            page.locator('input[type=file]').set_input_files(str(research_file))
            page.get_by_role('heading', name='Map columns · 2 encounters').wait_for()
            page.get_by_label('I confirm all encounters meet the selected cohort and home-discharge criteria.').check()
            page.get_by_role('button', name='Approve mapping and score').click()
            page.get_by_text('Research scores saved. The care team can now review this run.').wait_for(timeout=90000)
            runs = api_call('GET', '/research-workflow/runs').json()
            check('Research cohort saved', len(runs) == 1 and runs[0]['rowCount'] == 2)
            research_run = runs[0]['id']
            detail = api_call('GET', '/research-workflow/runs/' + research_run).json()
            check('Research scores and reasons persisted', len(detail['estimates']) == 2 and bool(detail['estimates'][0]['factors']))
            response = api_call('POST', '/auth/logout')
            check('Engineer logout', response.ok)
            context.close()
            context = browser.new_context(accept_downloads=True)
            page = context.new_page()
            page.set_default_timeout(12000)
            page.on('pageerror', lambda error: errors.append(str(error)))
            care = accounts['care_manager']
            response = context.request.post(site + '/api/auth/register', data=care)
            check('Care manager registration', response.status == 201)
            page.goto(site + '/login')
            page.locator('#email').fill(care['email'])
            page.locator('#password').fill(care['password'])
            page.get_by_role('button', name='Sign in', exact=True).click()
            page.wait_for_url('**/home')
            check('Care manager sign-in routes to home', '/home' in page.url)
            page.goto(site + '/research-workflow')
            page.get_by_role('heading', name='Member AUDIT-001').wait_for()
            page.get_by_role('button', name='Mark reviewed').first.click()
            page.get_by_text('Reviewed', exact=True).first.wait_for()
            check('Care manager reviews research estimate', True)
            check('Care manager cannot upload research', api_call('POST', '/research-workflow/preview', multipart={
                'file': {'name': 'test.csv', 'mimeType': 'text/csv', 'buffer': b'a\nb\n'}}).status == 403)
            page.get_by_role('button', name='Account menu for Audit Tester').click()
            page.get_by_role('menuitem', name='Profile').click()
            page.get_by_role('heading', name='Your profile').wait_for()
            check('Profile opens from account menu', True)
            page.get_by_role('switch', name='Toggle colour theme').click()
            check('Colour theme switches', True)
            page.get_by_role('button', name='Notifications', exact=False).click()
            page.get_by_role('heading', name='Risk alerts').wait_for()
            check('Notifications panel opens', True)
            page.keyboard.press('Escape')
            page.keyboard.press('Control+k')
            page.get_by_placeholder('Search commands or pages').fill('Worklist')
            check('Command search finds worklist', page.get_by_text('Worklist', exact=True).count() > 0)
            page.keyboard.press('Escape')
            page.goto(site + '/settings')
            page.get_by_text('Frosted glass', exact=True).click()
            expect(page.locator('input[name="workspace-finish"][value="frosted"]')).to_be_checked()
            page.reload()
            expect(page.locator('input[name="workspace-finish"][value="frosted"]')).to_be_checked()
            check('Appearance persists after reload', True)
            check('Care manager cannot upload', api_call('GET', '/datasets/current').status == 403)
            home = api_call('GET', '/home')
            check('Care home API responds', home.ok)
            members = api_call('GET', '/members').json()['items']
            check('Scored members visible to care manager', len(members) > 0)
            member_id = members[0]['id']
            check('Member details', api_call('GET', '/members/' + member_id).ok)
            check('Review member', api_call('POST', '/members/' + member_id + '/review').ok)
            check('Add member note', api_call('POST', '/members/' + member_id + '/notes', data={'body': 'Isolated audit note'}).ok)
            check('Assign outreach', api_call('POST', '/members/' + member_id + '/outreach',
                data={'owner': 'Audit Tester', 'dueDate': (date.today() + timedelta(days=7)).isoformat(), 'channel': 'phone'}).ok)
            followups = api_call('GET', '/insights/follow-ups').json()
            check('Assigned outreach appears in planner', any(item['memberId'] == member_id for item in followups))
            followup = next(item for item in followups if item['memberId'] == member_id)
            check('Complete follow-up', api_call('PATCH', '/insights/follow-ups/' + followup['id'], data={'status': 'completed'}).ok)
            check('Completed follow-up appears', any(item['id'] == followup['id'] for item in
                api_call('GET', '/insights/follow-ups?status=completed').json()))
            alerts = api_call('GET', '/insights/alerts').json()
            if alerts:
                alert_id = alerts[0]['id']
                check('Mark risk alert read', api_call('POST', '/insights/alerts/' + alert_id + '/read').ok)
                check('Read status persists', next(a for a in api_call('GET', '/insights/alerts').json() if a['id'] == alert_id)['read'])
            for endpoint in ('/insights/members/' + member_id + '/history', '/insights/alerts', '/insights/follow-ups', '/evidence', '/audit', '/pipeline'):
                check('Care API ' + endpoint.split('/')[1], api_call('GET', endpoint).ok)
            check('Capacity update', api_call('PUT', '/settings/capacity', data={'value': 15}).ok)
            for route, heading in {'/home': 'Good day, Audit Tester', '/worklist': 'Worklist',
                '/members': 'Member reasons', '/member/' + member_id: 'Member ' + member_id,
                '/follow-ups': 'Follow-up planner', '/disease-risk': 'Disease risk analysis',
                '/evidence': 'Evidence report', '/audit': 'Audit log', '/profile': 'Your profile', '/settings': 'Settings'}.items():
                page.goto(site + route)
                page.get_by_role('heading', name=heading, exact=True).wait_for()
                check('Care page ' + ('/member/:id' if route.startswith('/member/') else route), '/login' not in page.url)
            page.goto(site + '/upload')
            page.wait_for_url('**/home')
            check('Care route guard redirects upload', '/home' in page.url)
            other_invite = temp / 'other.invite.sql'
            output = subprocess.run([sys.executable, str(ROOT / 'scripts/create_registration_invite.py'),
                '--organization', 'Other Audit Clinic', '--slug', 'other-audit-clinic', '--email', 'other@example.org',
                '--role', 'care_manager', '--create-organization', '--output', str(other_invite)],
                check=True, capture_output=True, text=True, creationflags=FLAGS)
            pg('psql', '-h', '127.0.0.1', '-p', str(db_port), '-U', 'risklens', '-d', 'postgres',
               '-v', 'ON_ERROR_STOP=1', '-f', str(other_invite))
            with httpx.Client(base_url=base, timeout=30) as other:
                credentials = {'email': 'other@example.org', 'password': 'AuditTest!2026'}
                response = other.post('/auth/register', json={**credentials, 'fullName': 'Other Tester',
                    'organisation': 'Other Audit Clinic', 'role': 'care_manager',
                    'invitationCode': output.stdout.strip().splitlines()[-1].split()[-1]})
                check('Second organization registration', response.status_code == 201)
                check('Second organization login', other.post('/auth/login', json=credentials).is_success)
                check('Cross-organization member is inaccessible', other.get('/members/' + member_id).status_code == 404)
                check('Cross-organization research is inaccessible', other.get('/research-workflow/runs/' + research_run).status_code == 404)
                check('Other organization has no members', other.get('/members').json()['total'] == 0)
            check('No uncaught browser errors', not errors)
            browser.close()
        print(f'Completed {len(results)} checks. Logs: {temp}', flush=True)
    except Exception:
        print(f'Audit stopped. Diagnostic logs: {temp}', file=sys.stderr)
        for name in ('backend.log', 'ml.log', 'vite.log'):
            path = temp / name
            if path.exists():
                print(f'--- {name} ---\n' + path.read_text(encoding='utf-8', errors='replace')[-1800:], file=sys.stderr)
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
        if (pgdata / 'postmaster.pid').exists():
            pg('pg_ctl', '-D', str(pgdata), '-m', 'fast', '-w', 'stop')


if __name__ == '__main__':
    main()
