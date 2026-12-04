import { t } from '../i18n.js';
import { html, raw, ic, modal, toast, fieldHTML, num, esc, download, empty, badge } from '../ui.js';
import { get, post, E } from '../api.js';
import { state } from '../store.js';
import { setTitle } from '../app.js';
import { openExternal, printPage } from '../platform.js';

export function head(title, actions = '', sub = '') {
  setTitle(title);
  return html`<div class="page-head"><div><h1>${title}</h1>${sub ? html`<div class="muted small">${sub}</div>` : ''}</div><div class="row">${actions}</div></div>`;
}

// ---------- reports ----------
export async function openReport(type, params = {}) {
  let rep;
  try { rep = await get(`/api/reports/${type}`, params); } catch (e) { toast(e.message, 'err'); return; }
  const body = html`<div class="report" id="rep">
    <div class="rhead"><div><div style="font-weight:800;font-size:16px">${state.me?.name || ''}</div><div class="small">${[state.me?.specialty, state.me?.center_name].filter(Boolean).join(' · ')}</div></div>
      <img src="icons/logo-full.png" alt="المعلم"></div>
    <h2>${rep.title}</h2>
    <div class="rmeta">${rep.meta.filter(m => m[1] !== undefined && m[1] !== null && m[1] !== '').map(([k, v]) => html`<span><b>${k}:</b> ${v}</span>`)}</div>
    ${rep.rows.length ? html`<table><thead><tr>${rep.columns.map(c => html`<th>${c.label}</th>`)}</tr></thead>
      <tbody>${rep.rows.map(r => html`<tr>${rep.columns.map(c => html`<td>${typeof r[c.key] === 'number' ? num(r[c.key]) : r[c.key]}</td>`)}</tr>`)}</tbody></table>` : html`<p style="text-align:center">${t('لا توجد بيانات')}</p>`}
    ${rep.summary.length ? html`<div class="rsum">${rep.summary.map(([k, v]) => html`<span>${k}: ${typeof v === 'number' ? num(v) : v}</span>`)}</div>` : ''}
    <div class="rfoot">المعلم – Al Moallem · Designed by Fawzy Eid · 0568823265</div></div>`;
  const m = modal({
    title: rep.title, wide: true, body,
    foot: html`<button class="btn sec" data-close>${t('إغلاق')}</button><button class="btn sec" data-x>${ic('excel')} Excel</button><button class="btn" data-p>${ic('print')} ${t('طباعة / PDF')}</button>`,
  });
  m.$('[data-p]').onclick = () => printPage(rep.title);
  m.$('[data-x]').onclick = async () => {
    try {
      const res = await fetch(`/api/reports/${type}?${new URLSearchParams({ ...params, format: 'xlsx' })}`, { credentials: 'same-origin' });
      if (!res.ok) throw new Error(t('تعذر إنشاء الملف'));
      download(await res.blob(), `${rep.title}-${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch (e) { toast(e.message, 'err'); }
  };
}

// ---------- WhatsApp ----------
export const WA_VARS = ['{student_name}', '{parent_name}', '{exam_score}', '{total_score}', '{percentage}', '{subject}', '{group_name}', '{absence_date}', '{homework}', '{amount_due}', '{exam_name}', '{due_date}', '{teacher_name}'];
export const WA_KINDS = [['exam', 'إشعار بنتيجة الامتحان'], ['absence', 'إشعار بالغياب'], ['late', 'إشعار بالتأخير'], ['homework', 'إشعار بالواجبات'], ['weak', 'إشعار بضعف المستوى'], ['excellent', 'تحسن المستوى والتفوق'], ['dues', 'تذكير بالاشتراك المستحق'], ['general', 'رسالة عامة']];

export async function waSend({ kind = 'general', student_ids, exam_id, session_id, homework_id, subject_id, title }) {
  if (!student_ids || !student_ids.length) { toast(t('اختر طالبًا واحدًا على الأقل'), 'err'); return; }
  const templates = await E.list('wa_templates');
  const pick = templates.find(x => x.kind === kind) || templates[0];
  const m = modal({
    title: title || t('رسالة واتساب لولي الأمر'), wide: true,
    body: html`<div class="stack">
      <div class="banner info">${ic('wa')} ${t('سيتم تجهيز رسالة مستقلة لكل ولي أمر ببيانات ابنه فقط. الإرسال النهائي يتم منك داخل واتساب.')}</div>
      <div class="form-grid">
        ${fieldHTML({ name: 'tpl', label: t('القالب'), type: 'select', placeholder: false, options: templates.map(x => [x.id, `${x.name}`]) }, pick?.id)}
        <div class="f"><span class="bold small">${t('عدد الطلاب')}</span><div class="input" style="display:flex;align-items:center">${student_ids.length}</div></div>
        ${fieldHTML({ name: 'body', label: t('نص الرسالة'), type: 'textarea', full: true, attrs: { rows: 6 } }, pick?.body || '')}
      </div>
      <div class="chips">${WA_VARS.map(v => html`<button class="chip" data-v="${v}" type="button">${v}</button>`)}</div>
      <div id="waOut"></div></div>`,
    foot: html`<button class="btn sec" data-close>${t('إغلاق')}</button><button class="btn wa" data-prep>${ic('wa')} ${t('تجهيز الرسائل')}</button>`,
  });
  const ta = m.$('[name=body]');
  m.$('[name=tpl]').onchange = e => { ta.value = templates.find(x => x.id === e.target.value)?.body || ''; };
  m.$$('[data-v]').forEach(b => b.onclick = () => { const s = ta.selectionStart; ta.value = ta.value.slice(0, s) + b.dataset.v + ta.value.slice(ta.selectionEnd); ta.focus(); });
  m.$('[data-prep]').onclick = async () => {
    let list;
    try { list = await post('/api/wa/prepare', { body: ta.value, kind: templates.find(x => x.id === m.$('[name=tpl]').value)?.kind || kind, student_ids, exam_id, session_id, homework_id, subject_id }, { queue: false }); }
    catch (e) { toast(e.message, 'err'); return; }
    m.$('#waOut').innerHTML = html`<div class="card pad0 list">${list.map((x, i) => html`<div class="item" style="cursor:default;align-items:flex-start">
      <div class="grow"><div class="main-t">${x.name} <span class="muted small">← ${x.parent_name || t('ولي الأمر')}</span> ${x.phone ? html`<span class="ltr muted small">+${x.phone}</span>` : ''}</div>
        <div class="small" style="white-space:pre-wrap;margin-top:4px;background:var(--input);padding:8px;border-radius:10px">${x.text}</div></div>
      <div class="end" style="min-width:130px">${x.link ? html`<button class="btn wa sm" data-open="${i}">${ic('wa')} ${t('فتح واتساب')}</button>
        <button class="btn sec sm" data-confirm="${i}">${ic('check')} ${t('تم الإرسال')}</button><span class="xs muted" id="st${i}">${t('جاهزة – لم تُرسل بعد')}</span>`
        : html`<span class="badge red">${t('لا يوجد رقم واتساب لولي الأمر')}</span>`}</div></div>`)}</div>`;
    m.$$('[data-open]').forEach(b => b.onclick = () => {
      const x = list[b.dataset.open];
      openExternal(x.link);
      post(`/api/wa/messages/${x.message_id}/opened`, {}).catch(() => {});
      m.$(`#st${b.dataset.open}`).textContent = t('تم فتح واتساب – بانتظار تأكيدك');
    });
    m.$$('[data-confirm]').forEach(b => b.onclick = async () => {
      const x = list[b.dataset.confirm];
      try { await post(`/api/wa/messages/${x.message_id}/confirm`, {}); m.$(`#st${b.dataset.confirm}`).innerHTML = html`<span class="badge green">${t('أكدت الإرسال')}</span>`; b.disabled = true; } catch (e) { toast(e.message, 'err'); }
    });
  };
}

export function waDirect(phone, cc) {
  let d = String(phone || '').replace(/[^\d+]/g, '');
  if (!d) return null;
  if (d.startsWith('+')) d = d.slice(1); else if (d.startsWith('00')) d = d.slice(2); else if (d.startsWith('0')) d = (cc || state.me?.country_code || '20') + d.slice(1);
  return `https://wa.me/${d.replace(/\D/g, '')}`;
}

export const pctBadge = p => p === null || p === undefined ? html`<span class="muted">—</span>` : html`<span class="badge ${p >= 85 ? 'green' : p >= 65 ? 'teal' : p >= 50 ? 'amber' : 'red'}">${num(p, 1)}%</span>`;

// Chart.js loaded lazily from the local vendor copy.
let chartP;
export function Chart() {
  if (!chartP) chartP = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'vendor/chart.umd.js'; s.onload = () => res(window.Chart); s.onerror = rej; document.head.append(s); });
  return chartP;
}
export async function chart(canvas, cfg) {
  const C = await Chart();
  const css = getComputedStyle(document.documentElement);
  C.defaults.font.family = 'Cairo, sans-serif';
  C.defaults.color = css.getPropertyValue('--muted').trim();
  C.defaults.borderColor = css.getPropertyValue('--line').trim();
  return new C(canvas, { ...cfg, options: { locale: 'en-US', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, ...(cfg.options || {}) } });
}
export const cssVar = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
