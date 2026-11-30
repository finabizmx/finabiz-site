import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import worker, { BookingSignals } from '../infra/cloudflare/booking-conversion.mjs';

const now = Math.floor(Date.now() / 1000);
const stamp = new Date(now * 1000).toISOString();
const token = 'R123456789abcdefghijklmnopqrstuvwxyz';
const booking = '23456789-0192-472c-b647-03e47d19007a';
const event = '132468ac-da5b-43f2-9cdc-08396ba24eca';
const type = 'https://api.calendly.com/event_types/' + event;
const origin = 'https://finabiz.mx';
const root = origin + '/api/booking-conversion/';

function typeform() {
  return {
    event_type: 'form_response',
    form_response: {
      form_id: 'ykt2ayIi',
      token,
      submitted_at: stamp,
      answers: [
        { type: 'email', email: 'cliente-prueba@example.invalid' },
        {
          type: 'url',
          field: { id: 'd0SJ7KyMKxIL', type: 'calendly' },
          url: 'https://calendly.com/finabiz-mx/sesion-estrategica-gratuita/invitees/' + booking,
        },
      ],
    },
  };
}

function calendly() {
  return {
    event: 'invitee.created',
    payload: {
      name: 'Cliente ficticio',
      email: 'cliente-prueba@example.invalid',
      uri: 'https://api.calendly.com/scheduled_events/' + event + '/invitees/' + booking,
      status: 'active',
      created_at: stamp,
      scheduled_event: { event_type: type },
    },
  };
}

function browser() {
  return { response_id: token, client_id: '12345678.' + (now - 5), session_id: String(now - 5), analytics_granted: true };
}

function setup(t, mode = 'validate') {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  let alarm = null;
  const env = {
    TYPEFORM_SIGNING_SECRET: 'typeform-test',
    CALENDLY_SIGNING_SECRET: 'calendly-test',
    CALENDLY_EVENT_TYPE_URI: type,
    GA4_API_SECRET: 'ga-test',
    GA4_MODE: mode,
  };
  const state = new BookingSignals({
    storage: {
      sql: {
        exec(query, ...values) {
          if (query.trimStart().startsWith('CREATE TABLE')) { db.exec(query); return; }
          const rows = db.prepare(query).all(...values);
          return { toArray: () => rows, one: () => rows[0] };
        },
      },
      getAlarm: () => alarm,
      setAlarm: value => { alarm = value; },
    },
  }, env);
  env.BOOKING_SIGNALS = { idFromName: value => value, get: () => ({ fetch: (url, init) => state.fetch(new Request(url, init)) }) };
  const ga4 = t.mock.method(globalThis, 'fetch', async () => Response.json({ validationMessages: [] }));

  function send(kind, value, { timestamp = now, overrides = {}, signed = true } = {}) {
    const body = JSON.stringify(value);
    const headers = { 'Content-Type': 'application/json' };
    if (kind === 'browser') {
      headers.Origin = origin;
      headers['Sec-Fetch-Site'] = 'same-origin';
    } else if (signed && kind === 'typeform') {
      headers['Typeform-Signature'] = 'sha256=' + createHmac('sha256', env.TYPEFORM_SIGNING_SECRET).update(body).digest('base64');
    } else if (signed) {
      const signature = createHmac('sha256', env.CALENDLY_SIGNING_SECRET).update(timestamp + '.' + body).digest('hex');
      headers['Calendly-Webhook-Signature'] = 't=' + timestamp + ',v1=' + signature;
    }
    return worker.fetch(new Request(root + kind, { method: 'POST', headers: { ...headers, ...overrides }, body }), env);
  }
  return { send, ga4, db, state };
}

test('sends one sanitized GA4 event after all three signals arrive, including webhook-first and simultaneous retries', async t => {
  const { send, ga4, db } = setup(t);
  assert.equal((await send('calendly', calendly())).status, 204);
  assert.equal((await send('typeform', typeform())).status, 204);
  assert.equal(ga4.mock.callCount(), 0);
  const retries = [send('browser', browser()), send('browser', browser()), send('calendly', calendly()), send('typeform', typeform())];
  assert.ok((await Promise.all(retries)).every(response => response.status === 204));
  assert.equal(ga4.mock.callCount(), 1);
  const [url, request] = ga4.mock.calls[0].arguments;
  assert.equal(url.hostname, 'www.google-analytics.com');
  assert.equal(url.pathname, '/debug/mp/collect');
  assert.doesNotMatch(request.body, /example\.invalid|ficticio|invitees|response_id|23456789|utm_|R123456789/);
  assert.deepEqual(JSON.parse(request.body), {
    client_id: browser().client_id,
    timestamp_micros: now * 1_000_000,
    consent: { ad_user_data: 'DENIED', ad_personalization: 'DENIED' },
    events: [{
      name: 'llamada_agendada',
      params: { session_id: now - 5, engagement_time_msec: 1, page_location: origin + '/', event_category: 'lead', page_path: '/' },
    }],
  });
  assert.equal(db.prepare('SELECT status FROM deliveries').get().status, 'validated');
});

test('denied or missing consent, unrelated event type and cancellations do not dispatch', async t => {
  const { send, ga4 } = setup(t);
  await send('typeform', typeform());
  await send('browser', { ...browser(), analytics_granted: false });
  await send('calendly', { ...calendly(), payload: { ...calendly().payload, scheduled_event: { event_type: type + 'x' } } });
  assert.equal(ga4.mock.callCount(), 0);
  await send('calendly', { ...calendly(), event: 'invitee.canceled' });
  await send('calendly', calendly());
  await send('browser', browser());
  assert.equal(ga4.mock.callCount(), 0);
});

test('rejects unsigned or stale webhooks, oversized bodies and cross-origin booking hints', async t => {
  const { send, ga4 } = setup(t);
  assert.equal((await send('typeform', typeform(), { signed: false })).status, 401);
  assert.equal((await send('calendly', calendly(), { timestamp: now - 301 })).status, 401);
  assert.equal((await send('calendly', calendly(), { signed: false })).status, 401);
  assert.equal((await send('browser', browser(), { overrides: { Origin: 'https://example.invalid' } })).status, 403);
  assert.equal((await send('browser', { ...browser(), extra: 'x'.repeat(2000) })).status, 413);
  assert.equal(ga4.mock.callCount(), 0);
});

test('an ambiguous GA4 delivery claims the booking once even when providers retry', async t => {
  const { send, ga4, db } = setup(t, 'live');
  ga4.mock.mockImplementation(async () => { throw new Error('Response was lost'); });
  await send('browser', browser());
  await send('typeform', typeform());
  await send('calendly', calendly());
  await send('browser', browser());
  await send('typeform', typeform());
  await send('calendly', calendly());
  assert.equal(ga4.mock.callCount(), 1);
  assert.equal(ga4.mock.calls[0].arguments[0].pathname, '/mp/collect');
  assert.equal(db.prepare('SELECT status FROM deliveries').get().status, 'unknown');
});

test('the storage alarm removes expired sessions and provider references', async t => {
  const { send, db, state } = setup(t);
  await send('browser', browser());
  await send('typeform', typeform());
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM sessions').get().n, 1);
  db.exec('UPDATE sessions SET expires = 0; UPDATE submissions SET expires = 0');
  await state.alarm();
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM sessions').get().n, 0);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM submissions').get().n, 0);
});
