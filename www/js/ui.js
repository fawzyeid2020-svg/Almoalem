import { t, lang } from './i18n.js';
import { icon } from './icons.js';

// ---------- safe HTML templating ----------
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = s => new Raw(String(s ?? ''));
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtVal = v => v instanceof Raw ? v.s : Array.isArray(v) ? v.map(fmtVal).join('') : (v === null || v === undefined || v === false) ? '' : esc(v);
export function html(strings, ...vals) { return raw(strings.reduce((a, s, i) => a + s + (i < vals.length ? fmtVal(vals[i]) : ''), '')); }
export const ic = (n, c) => raw(icon(n, c));
export const $ = (sel, el = document) => el.querySelector(sel);
export const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

// ---------- formatting ----------
let currency = 'ج.م';
export const setCurrency = c => { currency = c || ''; };
export const num = (n, d = 2) => (n === null || n === undefined || n === '' || Number.isNaN(Number(n))) ? '—' : Number(n).toLocaleString(lang() === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', { maximumFractionDigits: d });
export const money = n => `${num(n)} ${currency}`;
export const pct = n => (n === null || n === undefined) ? '—' : `${num(n, 1)}%`;
export function fdate(d, opts = {}) {
  if (!d) return '—';
  const dt = new Date(String(d).length === 10 ? d + 'T12:00:00' : d);
  if (Number.isNaN(dt.getTime())) return d;
  return dt.toLocaleDateString(lang() === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', year: opts.year === false ? undefined : 'numeric', weekday: opts.weekday ? 'long' : undefined });
}
export const fdt = d => d ? new Date(d).toLocaleString(lang() === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
export function ftime(tm) {
  if (!tm) return '';
  const [h, m] = tm.split(':').map(Number);
  const pm = h >= 12; const hh = ((h + 11) % 12) + 1;
  return `${hh}:${String(m).padStart(2, '0')} ${lang() === 'ar' ? (pm ? 'م' : 'ص') : (pm ? 'PM' : 'AM')}`;
}
export const DAYS = () => [t('الأحد'), t('الاثنين'), t('الثلاثاء'), t('الأربعاء'), t('الخميس'), t('الجمعة'), t('السبت')];
export const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const weekStart = s => { const d = new Date(s + 'T12:00:00'); return addDays(s, -((d.getDay() + 1) % 7)); }; // weeks start on Saturday
export const initials = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('');

const BADGES = {
  active: ['نشط', 'green'], paused: ['متوقفة', 'gray'], stopped: ['متوقف', 'gray'], transferred: ['منقول', 'purple'],
  scheduled: ['مجدولة', 'blue'], done: ['تمت', 'green'], cancelled: ['ملغاة', 'red'], postponed: ['مؤجلة', 'amber'],
  present: ['حاضر', 'green'], absent: ['غائب', 'red'], late: ['متأخر', 'amber'], excused: ['غياب بعذر', 'purple'],
  not_started: ['لم يبدأ', 'gray'], in_progress: ['جارٍ الشرح', 'blue'], review: ['يحتاج إلى مراجعة', 'amber'],
  pending: ['لم يسلّم بعد', 'gray'], submitted: ['سلّم', 'green'], missing: ['لم يسلّم', 'red'],
  planned: ['مخطط', 'blue'], moved: ['منقول', 'purple'], prepared: ['جاهزة', 'gray'], opened: ['تم فتح واتساب', 'amber'], confirmed: ['أكد المدرس الإرسال', 'green'],
  excellent: ['ممتاز', 'green'], very_good: ['جيد جدًا', 'teal'], good: ['جيد', 'blue'], weak: ['ضعيف', 'red'], needs_practice: ['يحتاج إلى تدريب', 'amber'],
  charge: ['مستحق', 'amber'], payment: ['دفعة', 'green'], discount: ['خصم', 'teal'], reversal: ['إلغاء قيد', 'gray'],
  weekly: ['أسبوعي', 'blue'], monthly: ['شهري', 'purple'], quiz: ['اختبار قصير', 'teal'], comprehensive: ['شامل', 'amber'],
};
export const label = k => BADGES[k] ? t(BADGES[k][0]) : t(k);
export const badge = (k, txt) => html`<span class="badge ${BADGES[k]?.[1] || ''}">${txt ?? label(k)}</span>`;

// ---------- toasts ----------
export function toast(msg, kind = '') {
  let box = $('.toasts'); if (!box) { box = document.createElement('div'); box.className = 'toasts'; document.body.append(box); }
  const el = document.createElement('div'); el.className = `toast ${kind}`; el.textContent = msg;
  box.append(el); setTimeout(() => el.remove(), kind === 'err' ? 5000 : 2800);
}

// ---------- modal ----------
export function modal({ title, body, foot, wide, onClose }) {
  const bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = html`<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true"><div class="modal-h"><h3>${title}</h3><button class="iconbtn" data-close aria-label="${t('إغلاق')}">${ic('x')}</button></div>
    <div class="modal-b">${body}</div>${foot ? html`<div class="modal-f">${foot}</div>` : ''}</div>`;
  const close = () => { bg.remove(); document.removeEventListener('keydown', onKey); onClose && onClose(); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('[data-close]')) close(); });
  document.body.append(bg);
  const first = bg.querySelector('input:not([type=hidden]),select,textarea');
  if (first && window.innerWidth > 700) setTimeout(() => first.focus(), 50);
  return { el: bg, close, $: s => bg.querySelector(s), $$: s => [...bg.querySelectorAll(s)] };
}

export function confirmDialog(message, { okText = t('تأكيد'), danger = true, details } = {}) {
  return new Promise(resolve => {
    let done = false;
    const m = modal({
      title: t('تأكيد العملية'), body: html`<p style="margin:0 0 6px;font-weight:700">${message}</p>${details ? html`<p class="muted small">${details}</p>` : ''}`,
      foot: html`<button class="btn sec" data-close>${t('إلغاء')}</button><button class="btn ${danger ? 'danger' : ''}" data-ok>${okText}</button>`,
      onClose: () => { if (!done) resolve(false); },
    });
    m.$('[data-ok]').onclick = () => { done = true; m.close(); resolve(true); };
  });
}

// ---------- forms ----------
// field: {name, label, type:'text'|'number'|'date'|'time'|'select'|'textarea'|'tel'|'email'|'checkbox'|'color', options:[[v,l]], req, full, hint, attrs}
export function fieldHTML(f, v) {
  const id = 'f_' + f.name;
  const req = f.req ? html`<span class="req">*</span>` : '';
  const attrs = raw(Object.entries(f.attrs || {}).map(([k, x]) => `${k}="${esc(x)}"`).join(' '));
  let input;
  if (f.type === 'select') input = html`<select class="input" id="${id}" name="${f.name}" ${f.req ? raw('required') : ''} ${attrs}>${f.placeholder !== false ? html`<option value="">${f.placeholder || t('— اختر —')}</option>` : ''}${(f.options || []).map(([ov, ol]) => html`<option value="${ov}" ${String(ov) === String(v ?? '') ? raw('selected') : ''}>${ol}</option>`)}</select>`;
  else if (f.type === 'textarea') input = html`<textarea class="input" id="${id}" name="${f.name}" ${f.req ? raw('required') : ''} ${attrs}>${v ?? ''}</textarea>`;
  else if (f.type === 'checkbox') return html`<label class="check ${f.full ? 'full' : ''}"><input type="checkbox" name="${f.name}" ${v ? raw('checked') : ''} ${attrs}> ${f.label}</label>`;
  else input = html`<input class="input" id="${id}" name="${f.name}" type="${f.type || 'text'}" value="${v ?? ''}" ${f.req ? raw('required') : ''} ${f.type === 'number' ? raw('step="any" inputmode="decimal"') : ''} ${f.type === 'tel' ? raw('dir="ltr" inputmode="tel"') : ''} ${f.type === 'email' ? raw('dir="ltr"') : ''} ${attrs}>`;
  return html`<label class="f ${f.full ? 'full' : ''}" for="${id}"><span>${f.label} ${req}</span>${input}${f.hint ? html`<span class="muted xs" style="font-weight:600">${f.hint}</span>` : ''}</label>`;
}
export function readForm(form, fields) {
  const out = {};
  for (const f of fields) {
    const el = form.elements[f.name]; if (!el) continue;
    if (f.type === 'checkbox') out[f.name] = el.checked;
    else if (f.type === 'number') out[f.name] = el.value === '' ? null : Number(el.value);
    else out[f.name] = el.value === '' ? null : el.value;
  }
  return out;
}
export function formModal({ title, fields, values = {}, submitText = t('حفظ'), onSubmit, wide, extra, onMount }) {
  return new Promise(resolve => {
    let done = false;
    const m = modal({
      title, wide,
      body: html`<form class="form-grid" novalidate>${fields.map(f => fieldHTML(f, values[f.name]))}${extra || ''}<button type="submit" hidden></button></form>`,
      foot: html`<button class="btn sec" data-close>${t('إلغاء')}</button><button class="btn" data-save>${ic('check')} ${submitText}</button>`,
      onClose: () => { if (!done) resolve(null); },
    });
    const form = m.$('form');
    const submit = async e => {
      e && e.preventDefault();
      const data = readForm(form, fields);
      const miss = fields.find(f => f.req && (data[f.name] === null || data[f.name] === ''));
      if (miss) { toast(`${t('الحقل مطلوب')}: ${miss.label}`, 'err'); form.elements[miss.name]?.focus(); return; }
      const btn = m.$('[data-save]'); btn.disabled = true;
      try { const r = onSubmit ? await onSubmit(data, m) : data; if (r === false) { btn.disabled = false; return; } done = true; m.close(); resolve(r ?? data); }
      catch (err) { btn.disabled = false; toast(err.message || String(err), 'err'); }
    };
    form.addEventListener('submit', submit);
    m.$('[data-save]').onclick = submit;
    if (onMount) onMount(m, form);
  });
}

export const empty = (msg, iconName = 'search') => html`<div class="empty">${ic(iconName)}<div>${msg}</div></div>`;
export const opts = (rows, labelFn = r => r.name) => rows.map(r => [r.id, labelFn(r)]);
export function download(blob, name) { import('./platform.js').then(p => p.saveFile(blob, name)).catch(e => toast(e.message || String(e), 'err')); }
export function bindActions(root, handlers) {
  root.addEventListener('click', e => {
    const a = e.target.closest('[data-act]');
    if (!a || !root.contains(a)) return;
    const fn = handlers[a.dataset.act];
    if (fn) { e.preventDefault(); e.stopPropagation(); fn(a.dataset, a, e); }
  });
}
