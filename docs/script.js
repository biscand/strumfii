const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('.main-nav');
const adminSection = document.querySelector('#admin');
const adminKeyStorageName = 'clasa3a_admin_key';
const apiBaseUrl = 'https://strumfii.abisceanu.workers.dev';
const adminKeyExchangeEndpoint = `${apiBaseUrl}/api/auth/exchange`;
const notificationsEndpoint = `${apiBaseUrl}/api/notifications`;
const homeworkEndpoint = `${apiBaseUrl}/api/homework`;
const homeworkDataUrl = 'homework.json';

const weekdayNames = ['Duminică', 'Luni', 'Marți', 'Miercuri', 'Joi', 'Vineri', 'Sâmbătă'];
const monthNames = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
const lessonColors = ['coral', 'blue', 'yellow', 'green', 'purple'];

function nextSchoolDay(date) {
  const result = new Date(date);
  result.setDate(result.getDate() + 1);
  while (result.getDay() === 0 || result.getDay() === 6) result.setDate(result.getDate() + 1);
  return result;
}

function renderSchedule() {
  const now = new Date();
  const afterCutoff = now.getHours() >= 13;
  let date = afterCutoff ? nextSchoolDay(now) : new Date(now);
  while (date.getDay() === 0 || date.getDay() === 6) date = nextSchoolDay(date);
  const dayName = weekdayNames[date.getDay()];
  const lessons = weeklySchedule[dayName] || [];
  document.querySelector('#schedule-day').textContent = afterCutoff ? 'Programul de mâine' : 'Programul de astăzi';
  document.querySelector('#schedule-date').textContent = `${weekdayNames[date.getDay()]}, ${date.getDate()} ${monthNames[date.getMonth()]}`;
  document.querySelector('#lesson-list').innerHTML = lessons.length ? lessons.map((subject, index) => `<div class="lesson"><span class="lesson-number">${index + 1}</span><span class="lesson-dot ${lessonColors[index % lessonColors.length]}"></span><div><strong>${subject}</strong></div></div>`).join('') : '<p class="empty-schedule">Nu există ore planificate pentru această zi.</p>';
}

const notificationBar = document.querySelector('#notification-bar');
function renderNotification(message) {
  if (message) {
    document.querySelector('#notification-text').textContent = message;
    notificationBar.hidden = false;
    return;
  }

  notificationBar.hidden = true;
}

document.querySelector('#notification-close').addEventListener('click', () => { notificationBar.hidden = true; });

async function loadNotification() {
  try {
    const response = await fetch(notificationsEndpoint);
    if (!response.ok) throw new Error('Nu s-a putut încărca notificarea.');
    const payload = await response.json();
    const notification = Array.isArray(payload) ? payload[0] : payload;
    renderNotification(notification?.message || notification?.text || notification);
  } catch (error) {
    renderNotification('');
    console.error(error);
  }
}

function renderHomework(items) {
  const homeworkList = document.querySelector('#homework-list');
  if (!Array.isArray(items) || !items.length) {
    homeworkList.innerHTML = '<p class="empty-schedule">Nu există teme publicate momentan.</p>';
    return;
  }

  const badgeClasses = ['coral-bg', 'blue-bg', 'yellow-bg', 'green-bg', 'purple-bg'];
  homeworkList.innerHTML = items.map((item, index) => `
    <div class="homework-row">
      <span class="subject-badge ${badgeClasses[index % badgeClasses.length]}">${item.subject.slice(0, 1)}</span>
      <div><strong>${item.subject}</strong><p>${item.assignment}</p></div>
      <span class="check">✓</span>
    </div>`).join('');
}

async function loadHomework() {
  try {
    const response = await fetch(homeworkDataUrl);
    if (!response.ok) throw new Error('Nu s-au putut încărca temele.');
    const payload = await response.json();
    renderHomework(Array.isArray(payload) ? payload : payload.items);
  } catch (error) {
    renderHomework([]);
    console.error(error);
  }
}

loadNotification();
loadHomework();

renderSchedule();

async function renderNews() {
  const newsList = document.querySelector('#news-list');
  const newsSection = document.querySelector('#noutati');
  const newsNavLink = document.querySelector('.main-nav a[href="#noutati"]');
  try {
    const response = await fetch('news.json');
    if (!response.ok) throw new Error('Nu s-au putut încărca noutățile.');
    const news = await response.json();
    newsSection.hidden = news.length === 0;
    newsNavLink.hidden = news.length === 0;
    newsList.innerHTML = news.length ? news.map((item) => `
      <article class="card news-card${item.featured ? ' featured' : ''}">
        <span class="tag ${item.tagClass || 'tag-blue'}">${item.tag}</span>
        <p class="date">${item.date}</p>
        <h3>${item.title}</h3>
        <p>${item.text}</p>
        ${item.link ? `<a href="${item.link}" class="text-link">Citește mai mult →</a>` : ''}
      </article>`).join('') : '<p class="empty-news">Nu există noutăți momentan.</p>';
  } catch (error) {
    newsSection.hidden = true;
    newsNavLink.hidden = true;
    console.error(error);
  }
}

renderNews();

function showAdminSection() {
  adminSection.hidden = false;
  document.querySelector('#admin-login').hidden = Boolean(localStorage.getItem(adminKeyStorageName));
  document.querySelector('#admin-panel').hidden = !localStorage.getItem(adminKeyStorageName);
}

async function loadHomeworkEditor() {
  try {
    const response = await adminFetch(homeworkEndpoint);
    if (!response.ok) throw new Error('Nu s-au putut încărca temele curente.');
    const payload = await response.json();
    const items = Array.isArray(payload) ? payload : payload.items;
    items.forEach((item) => {
      const input = document.querySelector(`input[data-subject="${CSS.escape(item.subject)}"]`);
      if (input) input.value = item.assignment;
    });
  } catch (error) {
    console.error(error);
  }
}

function getAdminKey() {
  return localStorage.getItem(adminKeyStorageName);
}

function adminFetch(url, options = {}) {
  const key = getAdminKey();
  const headers = { ...options.headers };
  if (key) headers.Authorization = `Bearer ${key}`;

  return fetch(url, {
    ...options,
    headers,
  });
}

async function exchangeAdminKey(key) {
  const response = await fetch(adminKeyExchangeEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key }),
  });

  let payload = {};
  try {
    payload = await response.json();
  } catch (error) {
    // Keep the API error below useful even when the backend returns no JSON.
  }

  if (!response.ok) {
    throw new Error(payload.message || 'Cheia nu a putut fi verificată.');
  }

  const exchangedKey = payload.key || payload.exchangedKey;
  if (!exchangedKey) {
    throw new Error('Backend-ul nu a returnat cheia schimbată.');
  }

  localStorage.setItem(adminKeyStorageName, exchangedKey);
}

async function authenticateAdminKey(key) {
  const message = document.querySelector('#admin-login-message');
  const submitButton = document.querySelector('#admin-login-form button[type="submit"]');
  const normalizedKey = key.trim();

  if (!normalizedKey) return;

  message.textContent = 'Se verifică cheia…';
  submitButton.disabled = true;

  try {
    await exchangeAdminKey(normalizedKey);
    message.textContent = '';
    document.querySelector('#admin-key').value = '';
    showAdminSection();
    loadHomeworkEditor();
  } catch (error) {
    message.textContent = error.message;
  } finally {
    submitButton.disabled = false;
  }
}

function setFormMessage(selector, message, isError = false) {
  const element = document.querySelector(selector);
  element.textContent = message;
  element.classList.toggle('success', !isError);
}

async function submitNotification(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const message = form.querySelector('#notification-message').value.trim();
  const validToInput = form.querySelector('#notification-valid-to').value;
  if (!message || !validToInput) return;

  const validTo = new Date(validToInput);
  if (Number.isNaN(validTo.getTime()) || validTo <= new Date()) {
    setFormMessage('#notification-form-message', 'Alege o dată de expirare din viitor.', true);
    return;
  }

  try {
    const response = await adminFetch(notificationsEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, validTo: validTo.toISOString() }),
    });
    if (!response.ok) throw new Error('Notificarea nu a putut fi publicată.');
    form.reset();
    renderNotification(message);
    setFormMessage('#notification-form-message', 'Notificarea a fost publicată.');
  } catch (error) {
    setFormMessage('#notification-form-message', error.message, true);
  }
}

async function submitHomework(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const items = [...form.querySelectorAll('input[data-subject]')].map((input) => ({
    subject: input.dataset.subject,
    assignment: input.value.trim(),
  }));

  try {
    const response = await adminFetch(homeworkEndpoint, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
    });
    if (!response.ok) throw new Error('Tema nu a putut fi salvată.');
    renderHomework(items);
    setFormMessage('#homework-form-message', 'Tema a fost actualizată.');
  } catch (error) {
    setFormMessage('#homework-form-message', error.message, true);
  }
}

function getQueryAdminKey() {
  const params = new URLSearchParams(window.location.search);
  return params.get('key') || params.get('authKey');
}

function removeQueryAdminKey() {
  const url = new URL(window.location.href);
  url.searchParams.delete('key');
  url.searchParams.delete('authKey');
  window.history.replaceState({}, document.title, `${url.pathname}${url.search}${url.hash}`);
}

document.querySelector('.admin-link').addEventListener('click', (event) => {
  event.preventDefault();
  document.querySelector('main').hidden = true;
  showAdminSection();
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

document.querySelectorAll('.main-nav a:not(.admin-link)').forEach((link) => {
  link.addEventListener('click', () => {
    document.querySelector('main').hidden = false;
    adminSection.hidden = true;
  });
});

document.querySelector('#admin-login-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const keyInput = document.querySelector('#admin-key');
  authenticateAdminKey(keyInput.value);
});

document.querySelector('#admin-logout').addEventListener('click', () => {
  localStorage.removeItem(adminKeyStorageName);
  showAdminSection();
});

document.querySelector('#notification-form').addEventListener('submit', submitNotification);
document.querySelector('#homework-form').addEventListener('submit', submitHomework);

menuButton.addEventListener('click', () => {
  const isOpen = navigation.classList.toggle('open');
  menuButton.setAttribute('aria-expanded', String(isOpen));
});

navigation.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => {
    navigation.classList.remove('open');
    menuButton.setAttribute('aria-expanded', 'false');
  });
});

const queryAdminKey = getQueryAdminKey();
if (queryAdminKey) {
  removeQueryAdminKey();
  document.querySelector('main').hidden = true;
  adminSection.hidden = false;
  document.querySelector('#admin-login').hidden = false;
  document.querySelector('#admin-panel').hidden = true;
  authenticateAdminKey(queryAdminKey);
}
