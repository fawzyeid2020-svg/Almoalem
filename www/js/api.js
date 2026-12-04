// API client with an offline outbox.
// - Reads: network first; the service worker serves the last copy when offline.
// - Writes while offline are kept in IndexedDB (not localStorage) and replayed in order when the connection returns.
// - A replayed edit whose record changed on the server meanwhile becomes a "conflict" the teacher resolves.
import { t } from './i18n.js';

const DB_NAME = 'almoalem-sync', V = 1;
let dbp;
function idb() {
  if (!dbp) dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, V);
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('outbox', { keyPath: 'qid', autoIncrement: true }); d.createObjectStore('conflicts', { keyPath: 'qid' }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  return dbp;
}
async function store(name, mode, fn) {
  const d = await idb();
  return new Promise((res, rej) => {
    const tx = d.transaction(name, mode); const st = tx.objectStore(name); let out;
    Promise.resolve(fn(st)).then(v => { out = v; });
    tx.oncomplete = () => res(out); tx.onerror = () => rej(tx.error);
  });
}
const reqP = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
export const outbox = {
  add: item => store('outbox', 'readwrite', st => reqP(st.add(item))),
  all: () => store('outbox', 'readonly', st => reqP(st.getAll())),
  del: qid => store('outbox', 'readwrite', st => reqP(st.delete(qid))),
  clear: () => store('outbox', 'readwrite', st => reqP(st.clear())),
};
export const conflicts = {
  put: item => store('conflicts', 'readwrite', st => reqP(st.put(item))),
  all: () => store('conflicts', 'readonly', st => reqP(st.getAll())),
  del: qid => store('conflicts', 'readwrite', st => reqP(st.delete(qid))),
};

const listeners = new Set();
export const onSyncChange = fn => listeners.add(fn);
async function notify() { const [p, c] = await Promise.all([outbox.all(), conflicts.all()]); listeners.forEach(fn => fn({ pending: p.length, conflicts: c.length })); }

export class ApiError extends Error { constructor(msg, status, data) { super(msg); this.status = status; this.data = data; } }
export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12));

let onUnauthorized = () => {};
export const setUnauthorizedHandler = fn => { onUnauthorized = fn; };

async function raw(method, url, body, headers = {}) {
  const isBin = body instanceof Blob || body instanceof ArrayBuffer;
  return fetch(url, {
    method, credentials: 'same-origin',
    headers: { 'X-Requested-With': 'almoalem', ...(body !== undefined && !isBin ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body === undefined ? undefined : isBin ? body : JSON.stringify(body),
  });
}

async function parse(res) {
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('json') ? await res.json().catch(() => ({})) : null;
  if (res.status === 503 && data?.error === 'offline') throw new ApiError(t('لا يوجد اتصال بالإنترنت'), 0, data);
  if (res.status === 401) { onUnauthorized(); throw new ApiError(t('انتهت الجلسة، سجّل الدخول مرة أخرى'), 401, data); }
  if (res.status === 402) window.dispatchEvent(new CustomEvent('license-blocked', { detail: data?.license }));
  if (!res.ok) throw new ApiError(t(data?.error || 'حدث خطأ غير متوقع'), res.status, data);
  return data;
}

export async function api(method, url, body, opts = {}) {
  if (method !== 'GET' && body && typeof body === 'object' && !(body instanceof Blob) && opts.newId && !body.id) body = { ...body, id: uid() };
  let res;
  try { res = await raw(method, url, body, opts.headers); }
  catch (netErr) {
    if (method === 'GET' || opts.queue === false || body instanceof Blob) throw new ApiError(t('لا يوجد اتصال بالإنترنت'), 0);
    await outbox.add({ method, url, body, at: new Date().toISOString(), desc: opts.desc || '' });
    notify();
    return { ...(body || {}), _queued: true };
  }
  return parse(res);
}
export const get = (u, q) => api('GET', q ? `${u}?${new URLSearchParams(Object.entries(q).filter(([, v]) => v !== undefined && v !== null && v !== ''))}` : u);
export const post = (u, b, o) => api('POST', u, b, o);
export const put = (u, b, o) => api('PUT', u, b, o);
export const del = (u, o) => api('DELETE', u, undefined, o);

// Entity helpers. Creates carry a client id so a replayed offline create is never duplicated.
export const E = {
  list: (e, q) => get(`/api/e/${e}`, q),
  get: (e, id) => get(`/api/e/${e}/${id}`),
  create: (e, b, desc) => post(`/api/e/${e}`, b, { newId: true, desc }),
  update: (e, id, b, desc) => put(`/api/e/${e}/${id}`, b, { desc }),
  remove: (e, id) => del(`/api/e/${e}/${id}`),
  restore: (e, id) => post(`/api/e/${e}/${id}/restore`, {}),
};

let syncing = false;
export async function sync() {
  if (syncing || !navigator.onLine) return;
  syncing = true;
  let done = 0;
  try {
    for (const it of await outbox.all()) {
      let res;
      try { res = await raw(it.method, it.url, it.body); } catch { break; } // still offline
      if (res.ok) { await outbox.del(it.qid); done++; continue; }
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) { onUnauthorized(); break; }
      await conflicts.put({ ...it, status: res.status, error: data.error, server: data.server || null });
      await outbox.del(it.qid);
    }
  } finally { syncing = false; notify(); }
  return done;
}
export async function resolveConflict(c, choice) {
  if (choice === 'mine') {
    const url = c.method === 'PUT' ? c.url + (c.url.includes('?') ? '&' : '?') + 'force=1' : c.url;
    const res = await raw(c.method, url, c.body);
    await parse(res);
  }
  await conflicts.del(c.qid);
  notify();
}
window.addEventListener('online', () => sync());
setInterval(() => sync(), 30000);
notify();
