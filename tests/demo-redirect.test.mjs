import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../infra/cloudflare/demo-redirect.mjs';

const target = 'https://claude.ai/artifact/tablero-de-prueba';
const request = (path, method = 'GET') => new Request(`https://demo.finabiz.mx${path}`, { method });

test('demo redirects GET and HEAD to the fixed HTTPS artifact and drops the incoming query', () => {
  for (const method of ['GET', 'HEAD']) {
    const response = worker.fetch(request('/?origen=qa', method), { DEMO_DESTINATION: target });
    assert.equal(response.status, 302);
    assert.equal(response.headers.get('Location'), target);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
  }
});

test('demo keeps the 404 for unknown paths', () => {
  const response = worker.fetch(request('/ruta-qa'), { DEMO_DESTINATION: target });
  assert.equal(response.status, 404);
});

test('demo serves the redirect only for read requests', () => {
  const request = new Request('https://demo.finabiz.mx/', { method: 'POST' });
  const response = worker.fetch(request, { DEMO_DESTINATION: target });
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('Allow'), 'GET, HEAD');
  assert.equal(response.headers.has('Location'), false);
});

test('demo rejects missing, non-HTTPS, unrelated and parameterized targets', () => {
  for (const invalid of [undefined, target.replace('https:', 'http:'), 'https://example.test/artifact/tablero', `${target}?extra=1`]) {
    const response = worker.fetch(request('/'), { DEMO_DESTINATION: invalid });
    assert.equal(response.status, 503);
    assert.equal(response.headers.has('Location'), false);
  }
});
