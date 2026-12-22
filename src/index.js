const DEFAULT_HOMEWORK = [
  { subject: 'Limba română', assignment: 'Exercițiile 1–4, pagina 56' },
  { subject: 'Matematică', assignment: 'Problemele 2 și 3, pagina 42' },
  { subject: 'Lectură', assignment: 'Citește capitolul 3 din cartea aleasă' },
];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(env) });

    try {
      if (url.pathname === '/api/auth/exchange' && request.method === 'POST') return exchangeKey(request, env);
      if (url.pathname === '/api/notifications') return handleNotifications(request, env);
      if (url.pathname === '/api/homework') return handleHomework(request, env);
      return json({ message: 'Not found' }, 404, env);
    } catch (error) {
      if (error instanceof HttpError) return json({ message: error.message }, error.status, env);
      console.error(error);
      return json({ message: 'Internal server error' }, 500, env);
    }
  },
};

async function exchangeKey(request, env) {
  const body = await readJson(request);
  if (!body?.key || !env.ADMIN_KEY || !constantTimeEqual(body.key, env.ADMIN_KEY)) {
    return json({ message: 'Cheia nu este validă.' }, 401, env);
  }
  if (!env.ADMIN_TOKEN) return json({ message: 'ADMIN_TOKEN nu este configurat.' }, 500, env);
  return json({ key: env.ADMIN_TOKEN }, 200, env);
}

async function handleNotifications(request, env) {
  if (request.method === 'GET') {
    const notification = await env.KV.get('notification', 'json');
    const validTo = Date.parse(notification?.validTo || '');
    return json(notification?.message && Number.isFinite(validTo) && validTo > Date.now() ? notification : null, 200, env);
  }
  if (request.method === 'POST') {
    requireAdmin(request, env);
    const body = await readJson(request);
    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    if (!message) return json({ message: 'Mesajul este obligatoriu.' }, 400, env);
    const validTo = Date.parse(body?.validTo || '');
    if (!Number.isFinite(validTo) || validTo <= Date.now()) {
      return json({ message: 'Data de expirare trebuie să fie validă și în viitor.' }, 400, env);
    }
    const notification = { message, validTo: new Date(validTo).toISOString(), updatedAt: new Date().toISOString() };
    await env.KV.put('notification', JSON.stringify(notification));
    return json(notification, 201, env);
  }
  return json({ message: 'Method not allowed' }, 405, env);
}

async function handleHomework(request, env) {
  if (request.method === 'GET') {
    return json((await env.KV.get('homework', 'json')) ?? DEFAULT_HOMEWORK, 200, env);
  }
  if (request.method === 'PUT') {
    requireAdmin(request, env);
    const body = await readJson(request);
    if (!Array.isArray(body?.items)) return json({ message: 'items trebuie să fie o listă.' }, 400, env);
    const items = body.items.map((item) => ({
      subject: typeof item?.subject === 'string' ? item.subject.trim() : '',
      assignment: typeof item?.assignment === 'string' ? item.assignment.trim() : '',
    }));
    if (items.some((item) => !item.subject || !item.assignment)) {
      return json({ message: 'Fiecare temă trebuie să aibă materie și descriere.' }, 400, env);
    }
    await env.KV.put('homework', JSON.stringify(items));
    return json(items, 200, env);
  }
  return json({ message: 'Method not allowed' }, 405, env);
}

function requireAdmin(request, env) {
  const authorization = request.headers.get('Authorization') || '';
  if (!env.ADMIN_TOKEN || !constantTimeEqual(authorization, `Bearer ${env.ADMIN_TOKEN}`)) {
    throw new HttpError('Neautorizat.', 401);
  }
}

async function readJson(request) {
  try { return await request.json(); } catch { throw new HttpError('JSON invalid.', 400); }
}

function constantTimeEqual(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string' || left.length !== right.length) return false;
  let result = 0;
  for (let index = 0; index < left.length; index += 1) result |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return result === 0;
}

function corsHeaders(env) {
  return {
    'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
    'Access-Control-Max-Age': '86400',
  };
}

function json(value, status, env) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...corsHeaders(env) },
  });
}

class HttpError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}
