const DEFAULT_HOMEWORK = [
  { subject: 'Limba română', assignment: 'Exercițiile 1–4, pagina 56' },
  { subject: 'Matematică', assignment: 'Problemele 2 și 3, pagina 42' },
  { subject: 'Lectură', assignment: 'Citește capitolul 3 din cartea aleasă' },
];

const DEFAULT_NEWS = [
  {
    tag: 'Important',
    tagClass: 'tag-yellow',
    date: '12 decembrie 2026',
    title: 'Serbarea de iarnă',
    text: 'Serbarea va avea loc Joi, 17 decembrie, la ora 17:00, în sala multifuncțională.',
    featured: true,
  },
];

const DEFAULT_SCHEDULE = {
  Luni: ['LLR', 'Matematică', 'Engleză', 'Educație Civică'],
  Marți: ['LLR', 'Sport', 'Matematică', 'Joc și Mișcare'],
  Miercuri: ['LLR', 'Religie', 'Matematică', 'Muzica și Mișcare'],
  Joi: ['LLR', 'Matematică', 'Sport', 'AVAP'],
  Vineri: ['LLR', 'Științe ale Naturii', 'Engleză', 'AVAP'],
};

const DEFAULT_CALENDAR = {
  breaks: [],
  holidays: [],
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(env) });

    try {
      if (url.pathname === '/api/auth/exchange' && request.method === 'POST') return exchangeKey(request, env);
      if (url.pathname === '/api/notifications') return handleNotifications(request, env);
      if (url.pathname === '/api/homework') return handleHomework(request, env);
      if (url.pathname === '/api/news') return handleNews(request, env);
      if (url.pathname === '/api/schedule') return handleSchedule(request, env);
      if (url.pathname === '/api/calendar') return handleCalendar(request, env);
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

async function handleNews(request, env) {
  if (request.method === 'GET') {
    return json((await env.KV.get('news', 'json')) ?? DEFAULT_NEWS, 200, env);
  }
  if (request.method === 'PUT') {
    requireAdmin(request, env);
    const body = await readJson(request);
    if (!Array.isArray(body?.items)) return json({ message: 'items trebuie să fie o listă.' }, 400, env);
    const items = body.items.map((item) => ({
      tag: typeof item?.tag === 'string' && item.tag.trim() ? item.tag.trim() : 'Noutate',
      tagClass: typeof item?.tagClass === 'string' && item.tagClass.trim() ? item.tagClass.trim() : 'tag-blue',
      date: typeof item?.date === 'string' ? item.date.trim() : '',
      title: typeof item?.title === 'string' ? item.title.trim() : '',
      text: typeof item?.text === 'string' ? item.text.trim() : '',
      featured: Boolean(item?.featured),
      ...(typeof item?.link === 'string' && item.link.trim() ? { link: item.link.trim() } : {}),
    }));
    if (items.some((item) => !item.title || !item.text)) {
      return json({ message: 'Fiecare noutate trebuie să aibă titlu și text.' }, 400, env);
    }
    await env.KV.put('news', JSON.stringify(items));
    return json(items, 200, env);
  }
  return json({ message: 'Method not allowed' }, 405, env);
}

async function handleSchedule(request, env) {
  if (request.method === 'GET') {
    return json((await env.KV.get('schedule', 'json')) ?? DEFAULT_SCHEDULE, 200, env);
  }
  if (request.method === 'PUT') {
    requireAdmin(request, env);
    const body = await readJson(request);
    const raw = body?.schedule && typeof body.schedule === 'object' && !Array.isArray(body.schedule) ? body.schedule : body;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return json({ message: 'Programul trebuie să fie un obiect pe zile.' }, 400, env);
    }
    const schedule = {};
    for (const day of Object.keys(DEFAULT_SCHEDULE)) {
      if (!Array.isArray(raw[day])) {
        return json({ message: `Ziua ${day} trebuie să conțină o listă de materii.` }, 400, env);
      }
      schedule[day] = raw[day].map((subject) => (typeof subject === 'string' ? subject.trim() : '')).filter(Boolean);
    }
    await env.KV.put('schedule', JSON.stringify(schedule));
    return json(schedule, 200, env);
  }
  return json({ message: 'Method not allowed' }, 405, env);
}

function isIsoDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

async function handleCalendar(request, env) {
  if (request.method === 'GET') {
    return json((await env.KV.get('calendar', 'json')) ?? DEFAULT_CALENDAR, 200, env);
  }
  if (request.method === 'PUT') {
    requireAdmin(request, env);
    const body = await readJson(request);
    const raw = body?.calendar && typeof body.calendar === 'object' && !Array.isArray(body.calendar) ? body.calendar : body;
    if (!Array.isArray(raw?.breaks) || !Array.isArray(raw?.holidays)) {
      return json({ message: 'breaks și holidays trebuie să fie liste.' }, 400, env);
    }
    const breaks = raw.breaks.map((item) => ({
      start: typeof item?.start === 'string' ? item.start.trim() : '',
      end: typeof item?.end === 'string' ? item.end.trim() : '',
      ...(typeof item?.label === 'string' && item.label.trim() ? { label: item.label.trim() } : {}),
    }));
    if (breaks.some((item) => !isIsoDate(item.start) || !isIsoDate(item.end) || item.start > item.end)) {
      return json({ message: 'Fiecare vacanță trebuie să aibă date valide (început <= sfârșit).' }, 400, env);
    }
    const holidays = raw.holidays.map((item) => ({
      date: typeof item?.date === 'string' ? item.date.trim() : '',
      ...(typeof item?.label === 'string' && item.label.trim() ? { label: item.label.trim() } : {}),
    }));
    if (holidays.some((item) => !isIsoDate(item.date))) {
      return json({ message: 'Fiecare zi liberă trebuie să aibă o dată validă.' }, 400, env);
    }
    const calendar = { breaks, holidays };
    await env.KV.put('calendar', JSON.stringify(calendar));
    return json(calendar, 200, env);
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
