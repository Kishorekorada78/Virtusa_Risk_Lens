from fastapi.testclient import TestClient

from app.main import app


FEATURES = {
    'age': '[60-70)', 'number_inpatient': 1, 'number_emergency': 0,
    'number_outpatient': 2, 'time_in_hospital': 4, 'num_lab_procedures': 30,
    'num_medications': 12, 'number_diagnoses': 7, 'A1Cresult': 'not_recorded',
}


def test_disease_models_and_scoring(monkeypatch):
    monkeypatch.delenv('ML_SERVICE_TOKEN', raising=False)
    with TestClient(app) as client:
        catalog = client.get('/ml/disease-risk/models').json()
        assert len(catalog['models']) == 3
        assert all(model['available'] for model in catalog['models'])
        for model in catalog['models']:
            assert 0 < model['report']['metrics']['test']['rocAuc'] < 1
            body = {'modelId': model['id'], 'features': FEATURES, 'cohortConfirmed': True}
            response = client.post('/ml/disease-risk/score', json=body)
            assert response.status_code == 200
            result = response.json()
            assert 0 <= result['probability'] <= 1 and result['factors']
            assert client.post('/ml/disease-risk/score', json=body).json() == result


def test_disease_validation_and_batch(monkeypatch):
    monkeypatch.delenv('ML_SERVICE_TOKEN', raising=False)
    with TestClient(app) as client:
        single = {'modelId': 'type1_diabetes', 'features': FEATURES, 'cohortConfirmed': False}
        assert client.post('/ml/disease-risk/score', json=single).status_code == 422
        single['cohortConfirmed'] = True
        single['features'] = {**FEATURES, 'patient_id': 'not-allowed'}
        assert client.post('/ml/disease-risk/score', json=single).status_code == 422
        single['features'] = {**FEATURES, 'time_in_hospital': -1}
        assert client.post('/ml/disease-risk/score', json=single).status_code == 422
        batch = {'modelId': 'type1_diabetes', 'rows': [FEATURES, FEATURES], 'cohortConfirmed': True}
        response = client.post('/ml/disease-risk/score-batch', json=batch)
        assert response.status_code == 200
        assert [r['rowNumber'] for r in response.json()['results']] == [1, 2]
        batch['rows'] = [FEATURES, {**FEATURES, 'age': 'unknown'}]
        assert client.post('/ml/disease-risk/score-batch', json=batch).status_code == 422
        batch['rows'] = [FEATURES] * 251
        assert client.post('/ml/disease-risk/score-batch', json=batch).status_code == 422


def test_service_token(monkeypatch):
    monkeypatch.setenv('ML_SERVICE_TOKEN', 'test-service-secret')
    with TestClient(app) as client:
        assert client.get('/health').status_code == 200
        assert client.get('/ml/disease-risk/models').status_code == 401
        assert client.get('/ml/disease-risk/models', headers={'X-RiskLens-Service-Token': 'test-service-secret'}).status_code == 200
