// ---------------------------------------------------------------------------
// Minimal state. No framework, no build step — plain fetch() against the API.
// ---------------------------------------------------------------------------
const state = {
  accessToken: null,
  refreshToken: null,
  user: null,
  page: 1,
  limit: 10,
};

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const apiBaseInput = $('#api-base');
const getBaseUrl = () => apiBaseInput.value.replace(/\/$/, '');

// ---------------------------------------------------------------------------
// Request log panel (signature UI element) — every API call is recorded here
// so the person testing the backend can see exactly what happened.
// ---------------------------------------------------------------------------
function logRequest({ method, path, status, ok, durationMs }) {
  const list = $('#log-list');
  const empty = list.querySelector('.log-empty');
  if (empty) empty.remove();

  const entry = document.createElement('div');
  entry.className = 'log-entry';
  entry.innerHTML = `
    <div class="log-line1">
      <span class="log-method">${method}</span>
      <span class="log-status ${ok ? 'ok' : 'err'}">${status}</span>
    </div>
    <div class="log-path">${path}</div>
    <div class="log-time">${new Date().toLocaleTimeString()} · ${durationMs}ms</div>
  `;
  list.prepend(entry);
}

$('#clear-log').addEventListener('click', () => {
  $('#log-list').innerHTML = '<div class="log-empty">API calls will appear here as you use the console.</div>';
});

// ---------------------------------------------------------------------------
// Core fetch wrapper: attaches JWT, logs every call, normalizes JSON errors.
// ---------------------------------------------------------------------------
async function apiFetch(path, { method = 'GET', body, auth = false } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth && state.accessToken) {
    headers.Authorization = `Bearer ${state.accessToken}`;
  }

  const started = performance.now();
  let response, data;
  try {
    response = await fetch(`${getBaseUrl()}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    data = await response.json().catch(() => ({}));
  } catch (networkErr) {
    logRequest({ method, path, status: 'NETWORK', ok: false, durationMs: Math.round(performance.now() - started) });
    throw new Error('Could not reach the API. Is the backend running and is the API base URL correct?');
  }

  const durationMs = Math.round(performance.now() - started);
  logRequest({ method, path, status: response.status, ok: response.ok, durationMs });

  if (!response.ok) {
    const message = data?.message || `Request failed with status ${response.status}`;
    const err = new Error(message);
    err.details = data?.details;
    err.status = response.status;
    throw err;
  }
  return data;
}

// ---------------------------------------------------------------------------
// View routing
// ---------------------------------------------------------------------------
function showView(view) {
  $$('.view').forEach((v) => v.classList.remove('active'));
  $(`#view-${view}`).classList.add('active');
  $$('.nav-item').forEach((n) => n.classList.remove('active'));
  const navBtn = document.querySelector(`.nav-item[data-view="${view}"]`);
  if (navBtn) navBtn.classList.add('active');
  if (view === 'dashboard') loadTasks();
}

$$('.nav-item[data-view]').forEach((btn) => {
  btn.addEventListener('click', () => showView(btn.dataset.view));
});
$$('[data-view-link]').forEach((a) => {
  a.addEventListener('click', (e) => {
    e.preventDefault();
    showView(a.dataset.viewLink);
  });
});

function banner(id, message, type) {
  const el = $(id);
  el.textContent = message;
  el.className = `banner show ${type}`;
}
function clearBanner(id) {
  const el = $(id);
  el.textContent = '';
  el.className = 'banner';
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------
function setSession({ user, accessToken, refreshToken }) {
  state.user = user;
  state.accessToken = accessToken;
  state.refreshToken = refreshToken;

  $('#session-status').textContent = `${user.name} · ${user.role}`;
  $('#logout-btn').style.display = 'inline-block';
  $('#nav-dashboard').disabled = false;
  $('#dashboard-sub').textContent = `Signed in as ${user.email} (role: ${user.role}). ${
    user.role === 'admin' ? 'You can see every task in the system.' : 'You can see only tasks you created.'
  }`;
}

function clearSession() {
  state.user = null;
  state.accessToken = null;
  state.refreshToken = null;
  $('#session-status').textContent = 'Not authenticated';
  $('#logout-btn').style.display = 'none';
  $('#nav-dashboard').disabled = true;
}

$('#register-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  clearBanner('#register-banner');
  const form = new FormData(e.target);
  try {
    const res = await apiFetch('/auth/register', {
      method: 'POST',
      body: { name: form.get('name'), email: form.get('email'), password: form.get('password') },
    });
    setSession(res.data);
    banner('#register-banner', 'Account created. Redirecting to your dashboard…', 'success');
    setTimeout(() => showView('dashboard'), 600);
    e.target.reset();
  } catch (err) {
    banner('#register-banner', formatError(err), 'error');
  }
});

$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  clearBanner('#login-banner');
  const form = new FormData(e.target);
  try {
    const res = await apiFetch('/auth/login', {
      method: 'POST',
      body: { email: form.get('email'), password: form.get('password') },
    });
    setSession(res.data);
    banner('#login-banner', 'Logged in. Redirecting to your dashboard…', 'success');
    setTimeout(() => showView('dashboard'), 500);
    e.target.reset();
  } catch (err) {
    banner('#login-banner', formatError(err), 'error');
  }
});

$('#logout-btn').addEventListener('click', () => {
  clearSession();
  showView('login');
});

function formatError(err) {
  if (err.details && Array.isArray(err.details)) {
    return `${err.message} (${err.details.map((d) => d.message || d.msg).join('; ')})`;
  }
  return err.message;
}

// ---------------------------------------------------------------------------
// Tasks (protected dashboard)
// ---------------------------------------------------------------------------
$('#task-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  clearBanner('#dashboard-banner');
  const form = new FormData(e.target);
  const title = form.get('title')?.trim();
  const description = form.get('description')?.trim();
  const status = form.get('status');

  if (!title) return;

  try {
    await apiFetch('/tasks', {
      method: 'POST',
      auth: true,
      body: { title, description: description || undefined, status },
    });
    e.target.reset();
    banner('#dashboard-banner', 'Task created.', 'success');
    state.page = 1;
    loadTasks();
  } catch (err) {
    banner('#dashboard-banner', formatError(err), 'error');
  }
});

async function loadTasks() {
  clearBanner('#dashboard-banner');
  try {
    const res = await apiFetch(`/tasks?page=${state.page}&limit=${state.limit}`, { auth: true });
    renderTasks(res.data.tasks, res.data.pagination);
  } catch (err) {
    banner('#dashboard-banner', formatError(err), 'error');
  }
}

function renderTasks(tasks, pagination) {
  const list = $('#task-list');
  const empty = $('#empty-state');

  list.querySelectorAll('.task-row').forEach((r) => r.remove());

  if (!tasks.length) {
    empty.style.display = 'block';
  } else {
    empty.style.display = 'none';
    tasks.forEach((task) => list.appendChild(renderTaskRow(task)));
  }

  renderPagination(pagination);
}

function renderTaskRow(task) {
  const row = document.createElement('div');
  row.className = 'task-row';
  row.innerHTML = `
    <div class="task-main">
      <div class="task-title">${escapeHtml(task.title)}</div>
      ${task.description ? `<div class="task-desc">${escapeHtml(task.description)}</div>` : ''}
      ${task.owner ? `<div class="task-owner">owner: ${escapeHtml(task.owner.email)}</div>` : ''}
    </div>
    <span class="status-pill status-${task.status}">${task.status.replace('_', ' ')}</span>
    <div class="task-actions">
      <button class="icon-btn" data-action="cycle" title="Advance status">↻</button>
      <button class="icon-btn danger" data-action="delete" title="Delete task">✕</button>
    </div>
  `;

  const statusOrder = ['pending', 'in_progress', 'completed'];

  row.querySelector('[data-action="cycle"]').addEventListener('click', async () => {
    const next = statusOrder[(statusOrder.indexOf(task.status) + 1) % statusOrder.length];
    try {
      await apiFetch(`/tasks/${task.id}`, { method: 'PATCH', auth: true, body: { status: next } });
      loadTasks();
    } catch (err) {
      banner('#dashboard-banner', formatError(err), 'error');
    }
  });

  row.querySelector('[data-action="delete"]').addEventListener('click', async () => {
    if (!confirm(`Delete "${task.title}"?`)) return;
    try {
      await apiFetch(`/tasks/${task.id}`, { method: 'DELETE', auth: true });
      banner('#dashboard-banner', 'Task deleted.', 'success');
      loadTasks();
    } catch (err) {
      banner('#dashboard-banner', formatError(err), 'error');
    }
  });

  return row;
}

function renderPagination(pagination) {
  const el = $('#pagination');
  el.innerHTML = '';
  if (!pagination || pagination.totalPages <= 1) return;

  const prev = document.createElement('button');
  prev.textContent = '← Prev';
  prev.disabled = pagination.page <= 1;
  prev.addEventListener('click', () => { state.page--; loadTasks(); });

  const next = document.createElement('button');
  next.textContent = 'Next →';
  next.disabled = pagination.page >= pagination.totalPages;
  next.addEventListener('click', () => { state.page++; loadTasks(); });

  const label = document.createElement('span');
  label.textContent = `Page ${pagination.page} of ${pagination.totalPages} · ${pagination.total} total`;

  el.append(prev, label, next);
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// Start on the login view.
showView('login');
