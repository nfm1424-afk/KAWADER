"""Optional Claude explanation endpoint, tested with a fake Anthropic client (no network, no key needed)."""
from types import SimpleNamespace

import anthropic
import httpx
import pytest

from flask_backend import advisor, create_app
from flask_backend.config import TestConfig

from .test_api import JOB, PY_CV, bearer, register, register_full, upload


class FakeMessages:
    def __init__(self, reply=None, error=None):
        self.calls, self.reply, self.error = [], reply, error

    def create(self, **kwargs):
        self.calls.append(kwargs)
        if self.error:
            raise self.error
        return self.reply or SimpleNamespace(stop_reason='end_turn', content=[
            SimpleNamespace(type='thinking', thinking=''), SimpleNamespace(type='text', text='Strengths: Python. Gaps: AWS.')])


@pytest.fixture()
def keyed(tmp_path, monkeypatch):
    class Cfg(TestConfig):
        UPLOAD_DIR = str(tmp_path / 'uploads')
        ANTHROPIC_API_KEY = 'sk-ant-test-not-real'
        ANTHROPIC_MODEL = 'claude-opus-5-5'
    app = create_app(Cfg)
    fake = FakeMessages()
    monkeypatch.setattr(advisor, '_client', lambda: SimpleNamespace(messages=fake))
    return app, fake


def setup(client):
    emp = register(client, 'emp@x.com', 'employer')
    cand = register_full(client, 'jane@x.com', 'candidate')
    job_id = client.post('/api/job/create', json=JOB, headers=bearer(emp)).get_json()['job_id']
    assert upload(client, cand['token'], PY_CV).status_code == 201
    return emp, cand, job_id


def test_explanation_sends_only_anonymised_text(keyed):
    app, fake = keyed
    client = app.test_client()
    emp, cand, job_id = setup(client)
    r = client.get(f"/api/job/{job_id}/match/{cand['user_id']}/explain?lang=ar", headers=bearer(emp))
    assert r.status_code == 200
    assert 'Strengths' in r.get_json()['explanation'] and r.get_json()['model'] == 'claude-opus-5-5'
    sent = fake.calls[0]
    prompt = sent['messages'][0]['content']
    assert sent['model'] == 'claude-opus-5-5' and 'Arabic' in prompt
    for private in ('jane@example.com', '+966 55 123 4567', 'Jane Doe'):  # name, e-mail, phone never leave the server
        assert private not in prompt
    assert 'python' in prompt.lower() and 'untrusted' in sent['system']


def test_explanation_access_control_and_errors(keyed, monkeypatch):
    app, fake = keyed
    client = app.test_client()
    emp, cand, job_id = setup(client)
    other = register(client, 'emp2@x.com', 'employer')
    url = f"/api/job/{job_id}/match/{cand['user_id']}/explain"
    assert client.get(url).status_code == 401
    assert client.get(url, headers=bearer(cand['token'])).status_code == 403          # candidates cannot use it
    assert client.get(url, headers=bearer(other)).status_code == 403                  # not the job's owner
    assert client.get(f'/api/job/{job_id}/match/999/explain', headers=bearer(emp)).status_code == 404
    req = httpx.Request('POST', 'https://api.anthropic.com/v1/messages')
    fake.error = anthropic.RateLimitError('slow down', response=httpx.Response(429, request=req), body=None)
    r = client.get(url, headers=bearer(emp))
    assert r.status_code == 429 and r.get_json()['code'] == 'RATE_LIMITED'
    fake.error = None
    fake.reply = SimpleNamespace(stop_reason='refusal', content=[])
    assert client.get(url, headers=bearer(emp)).get_json()['code'] == 'REFUSED'


def test_key_missing_does_not_break_the_app(tmp_path):
    app = create_app(type('C', (TestConfig,), {'UPLOAD_DIR': str(tmp_path)}))
    client = app.test_client()
    assert client.get('/api/advisor/status').get_json() == {'configured': False}
    emp, cand, job_id = setup(client)
    r = client.get(f"/api/job/{job_id}/match/{cand['user_id']}/explain", headers=bearer(emp))
    assert r.status_code == 503 and r.get_json()['code'] == 'KEY_MISSING'
    assert client.get(f'/api/job/{job_id}/match', headers=bearer(emp)).status_code == 200
