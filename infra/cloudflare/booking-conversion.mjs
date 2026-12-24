const site = 'https://finabiz.mx';
const form = 'ykt2ayIi';
const calendlyField = 'd0SJ7KyMKxIL';
const measurementId = 'G-VDZXBBNES7';
const namespace = '/api/booking-conversion/';
const day = 86_400_000;
const decisionRetention = 7 * day;
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const responseToken = /^[a-z0-9_-]{24,80}$/i;
const clientId = /^\d{1,20}\.\d{1,20}$/;
const sessionId = /^\d{10}$/;
const uuid = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const publicInvitee = new RegExp('^https://calendly\\.com/finabiz-mx/sesion-estrategica-gratuita/invitees/(' + uuid + ')$', 'i');
const apiInvitee = new RegExp('^https://api\\.calendly\\.com/scheduled_events/' + uuid + '/invitees/(' + uuid + ')$', 'i');

const reply = status => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });
const hex = bytes => Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, '0')).join('');
async function hash(value) {
  return hex(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
}

async function boundedBody(request, limit) {
  if (!request.body || Number(request.headers.get('Content-Length')) > limit) return null;
  const reader = request.body.getReader();
  const buffer = new Uint8Array(limit);
  let length = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return buffer.subarray(0, length);
    if (length + value.length > limit) {
      await reader.cancel();
      return null;
    }
    buffer.set(value, length);
    length += value.length;
  }
}

async function verify(secret, bytes, signature) {
  if (!secret || signature.length !== 32) return false;
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  return crypto.subtle.verify('HMAC', key, signature, bytes);
}

function verifyTypeform(request, body, env) {
  const signature = request.headers.get('Typeform-Signature')?.match(/^sha256=([a-z0-9+/]{43}=)$/i);
  return signature && verify(env.TYPEFORM_SIGNING_SECRET, body, Uint8Array.from(atob(signature[1]), c => c.charCodeAt(0)));
}

function verifyCalendly(request, body, env, now) {
  const fields = new URLSearchParams(request.headers.get('Calendly-Webhook-Signature')?.replaceAll(',', '&') || '');
  const time = fields.get('t');
  const signature = fields.get('v1');
  if (!/^\d{10}$/.test(time) || !/^[0-9a-f]{64}$/i.test(signature)
      || Math.abs(now - Number(time) * 1000) > 300_000) return false;
  const data = new Uint8Array(11 + body.length);
  data.set(encoder.encode(time + '.'));
  data.set(body, 11);
  return verify(env.CALENDLY_SIGNING_SECRET, data, Uint8Array.from(signature.match(/../g), value => parseInt(value, 16)));
}

async function browserSignal(body, now) {
  if (body?.analytics_granted !== true || typeof body.response_id !== 'string' || !responseToken.test(body.response_id)
      || typeof body.client_id !== 'string' || !clientId.test(body.client_id)
      || typeof body.session_id !== 'string' || !sessionId.test(body.session_id)) return null;
  const session = Number(body.session_id);
  if (session * 1000 < now - day || session * 1000 > now + 60_000) return null;
  return { kind: 'browser', response: await hash(body.response_id), client: body.client_id, session, now };
}

async function typeformSignal(body, now) {
  const submission = body?.form_response;
  if (body?.event_type !== 'form_response' || submission?.form_id !== form
      || typeof submission.token !== 'string' || !responseToken.test(submission.token) || !Array.isArray(submission.answers)) return null;
  const answer = submission.answers.find(item => item?.type === 'url' && item.field?.id === calendlyField && item.field.type === 'calendly');
  const invitee = publicInvitee.exec(answer?.url)?.[1];
  const submitted = Date.parse(submission.submitted_at);
  if (!invitee || !Number.isFinite(submitted) || submitted < now - day || submitted > now + 60_000) return null;
  return { kind: 'typeform', response: await hash(submission.token), booking: await hash(invitee.toLowerCase()), now };
}

async function calendlySignal(body, env, now) {
  const invitee = apiInvitee.exec(body?.payload?.uri)?.[1];
  if (!env.CALENDLY_EVENT_TYPE_URI || body?.payload?.scheduled_event?.event_type !== env.CALENDLY_EVENT_TYPE_URI
      || !invitee || !['invitee.created', 'invitee.canceled'].includes(body.event)) return null;
  const canceled = body.event === 'invitee.canceled';
  if (!canceled && (body.payload.status !== 'active' || body.payload.rescheduled === true)) return null;
  const created = Date.parse(body.payload.created_at);
  if (!canceled && (!Number.isFinite(created) || created < now - day || created > now + 60_000)) return null;
  return { kind: 'calendly', booking: await hash(invitee.toLowerCase()), canceled, created: canceled ? now : created, now };
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    const kind = path.startsWith(namespace) ? path.slice(namespace.length) : '';
    if (!['browser', 'typeform', 'calendly'].includes(kind)) return reply(404);
    if (request.method !== 'POST') return reply(405);
    if (!env.BOOKING_SIGNALS || !env.GA4_API_SECRET || !['validate', 'live'].includes(env.GA4_MODE)) return reply(503);
    if (kind === 'browser' && (request.headers.get('Origin') !== site || request.headers.get('Sec-Fetch-Site') !== 'same-origin')) return reply(403);

    const raw = await boundedBody(request, kind === 'browser' ? 1024 : 131_072);
    if (!raw) return reply(413);
    const now = Date.now();
    if (kind === 'typeform' && !await verifyTypeform(request, raw, env)) return reply(401);
    if (kind === 'calendly' && !await verifyCalendly(request, raw, env, now)) return reply(401);

    let body;
    try { body = JSON.parse(decoder.decode(raw)); }
    catch { return reply(400); }
    const signal = kind === 'browser' ? await browserSignal(body, now)
      : kind === 'typeform' ? await typeformSignal(body, now)
      : await calendlySignal(body, env, now);
    if (!signal) return reply(204);
    const store = env.BOOKING_SIGNALS.get(env.BOOKING_SIGNALS.idFromName(form));
    return store.fetch('https://booking-signals.internal/', { method: 'POST', body: JSON.stringify(signal) });
  },
};

export class BookingSignals {
  constructor(state, env) {
    this.storage = state.storage;
    this.sql = state.storage.sql;
    this.env = env;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS sessions (response TEXT PRIMARY KEY, client TEXT, session INTEGER, expires INTEGER);
      CREATE TABLE IF NOT EXISTS submissions (response TEXT PRIMARY KEY, booking TEXT, expires INTEGER);
      CREATE INDEX IF NOT EXISTS submissions_booking ON submissions (booking);
      CREATE TABLE IF NOT EXISTS appointments (booking TEXT PRIMARY KEY, created INTEGER, canceled INTEGER, expires INTEGER);
      CREATE TABLE IF NOT EXISTS deliveries (booking TEXT PRIMARY KEY, status TEXT, expires INTEGER);
    `);
  }

  async fetch(request) {
    const signal = await request.json();
    const { kind, response, booking, now } = signal;
    if ((await this.storage.getAlarm()) === null) await this.storage.setAlarm(now + day);
    if (kind === 'browser') {
      this.sql.exec('INSERT OR IGNORE INTO sessions VALUES (?, ?, ?, ?)', response, signal.client, signal.session, now + day);
    } else if (kind === 'typeform') {
      this.sql.exec('INSERT OR IGNORE INTO submissions VALUES (?, ?, ?)', response, booking, now + day);
    } else {
      this.sql.exec(`INSERT INTO appointments VALUES (?, ?, ?, ?)
        ON CONFLICT (booking) DO UPDATE SET canceled = MAX(appointments.canceled, excluded.canceled)`,
      booking, signal.created, Number(signal.canceled), now + day);
    }

    const match = this.sql.exec(`
      SELECT f.booking, s.client, s.session, c.created
      FROM submissions f JOIN sessions s USING (response) JOIN appointments c USING (booking)
      WHERE ${response ? 'f.response' : 'f.booking'} = ? AND c.canceled = 0
        AND f.expires > ? AND s.expires > ? AND c.expires > ?
        AND s.session * 1000 <= c.created AND s.session * 1000 > ?
      ORDER BY s.session DESC LIMIT 1`,
    response || booking, now, now, now, now - day).toArray()[0];
    if (!match) return reply(204);

    // Claim before external I/O so concurrent arrivals and ambiguous transport errors cannot double-count.
    const claimed = this.sql.exec("INSERT OR IGNORE INTO deliveries VALUES (?, 'claimed', ?) RETURNING booking", match.booking, now + decisionRetention).toArray();
    if (!claimed.length) return reply(204);
    this.sql.exec('DELETE FROM sessions WHERE response IN (SELECT response FROM submissions WHERE booking = ?)', match.booking);
    this.sql.exec('DELETE FROM submissions WHERE booking = ?', match.booking);

    let status = 'unknown';
    try { status = await this.send(match); }
    catch { /* A transport error may follow acceptance. Retain the claim for reconciliation. */ }
    this.sql.exec('UPDATE deliveries SET status = ? WHERE booking = ?', status, match.booking);
    return reply(204);
  }

  async send(match) {
    const validate = this.env.GA4_MODE === 'validate';
    const url = new URL(validate ? '/debug/mp/collect' : '/mp/collect', 'https://www.google-analytics.com');
    url.searchParams.set('measurement_id', measurementId);
    url.searchParams.set('api_secret', this.env.GA4_API_SECRET);
    const result = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(6000),
      body: JSON.stringify({
        client_id: match.client,
        timestamp_micros: match.created * 1000,
        consent: { ad_user_data: 'DENIED', ad_personalization: 'DENIED' },
        events: [{
          name: 'llamada_agendada',
          params: { session_id: match.session, engagement_time_msec: 1, page_location: site + '/', event_category: 'lead', page_path: '/' },
        }],
      }),
    });
    if (!result.ok) return 'http_' + result.status;
    if (!validate) return 'accepted';
    const validation = await result.json();
    return Array.isArray(validation.validationMessages) && !validation.validationMessages.length ? 'validated' : 'validation_error';
  }

  async alarm() {
    const now = Date.now();
    this.sql.exec('DELETE FROM sessions WHERE expires <= ?', now);
    this.sql.exec('DELETE FROM submissions WHERE expires <= ?', now);
    this.sql.exec('DELETE FROM appointments WHERE expires <= ?', now);
    this.sql.exec('DELETE FROM deliveries WHERE expires <= ?', now);
    const next = this.sql.exec(`SELECT MIN(expires) AS time FROM (
      SELECT expires FROM sessions UNION ALL SELECT expires FROM submissions
      UNION ALL SELECT expires FROM appointments UNION ALL SELECT expires FROM deliveries)`).one().time;
    if (next !== null) await this.storage.setAlarm(next);
  }
}
