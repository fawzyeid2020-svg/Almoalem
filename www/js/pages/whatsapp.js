import { t } from '../i18n.js';
import { html, ic, formModal, confirmDialog, toast, bindActions, empty, badge, fdt, $, modal } from '../ui.js';
import { E, get, post } from '../api.js';
import { refs } from '../store.js';
import { head, waSend, WA_VARS, WA_KINDS } from './common.js';
import { reload } from '../app.js';

export async function render(root, params) {
  const tab = params[0] || 'send';
  const R = await refs();
  root.innerHTML = html`${head(t('واتساب أولياء الأمور'), '', t('مجاني بالكامل عبر روابط WhatsApp الرسمية (wa.me). لا يُرسل شيء تلقائيًا؛ أنت من يضغط إرسال داخل واتساب.'))}
    <div class="tabs">${[['send', 'إرسال رسائل'], ['templates', 'قوالب الرسائل'], ['log', 'سجل التواصل']].map(([k, l]) => html`<a class="${k === tab ? 'on' : ''}" href="#/whatsapp/${k}">${t(l)}</a>`)}</div><div id="tab"></div>`;
  const T = $('#tab', root);
  if (tab === 'send') {
    T.innerHTML = html`<div class="card"><div class="form-grid">
      <label class="f">${t('المجموعة')}<select class="input" id="g"><option value="">${t('— اختر —')}</option>${R.groupOpts().map(([v, l]) => html`<option value="${v}">${l}</option>`)}</select></label>
      <label class="f">${t('نوع الرسالة')}<select class="input" id="k">${WA_KINDS.map(([k, l]) => html`<option value="${k}">${t(l)}</option>`)}</select></label></div>
      <div id="sts" class="section"></div></div>`;
    const draw = async () => {
      const gid = $('#g', T).value; if (!gid) { $('#sts', T).innerHTML = ''; return; }
      const o = await get(`/api/groups/${gid}/overview`);
      $('#sts', T).innerHTML = html`<div class="row between"><label class="check"><input type="checkbox" id="all" checked> ${t('تحديد الكل')} (${o.students.length})</label><button class="btn wa" data-act="go" data-subject="${o.group.subject_id}">${ic('wa')} ${t('تجهيز الرسائل')}</button></div>
        <div class="list card pad0 section">${o.students.map(s => html`<label class="item"><input type="checkbox" class="st" value="${s.id}" checked style="width:20px;height:20px"><div class="grow"><div class="main-t">${s.name}</div><div class="sub">${s.parent_name || '—'} · <span class="ltr">${s.parent_phone || t('لا يوجد رقم')}</span></div></div></label>`)}</div>`;
      $('#all', T).onchange = e => T.querySelectorAll('.st').forEach(c => { c.checked = e.target.checked; });
    };
    $('#g', T).onchange = draw;
    bindActions(T, { go: ({ subject }) => waSend({ kind: $('#k', T).value, subject_id: subject, student_ids: [...T.querySelectorAll('.st:checked')].map(c => c.value) }) });
  }
  if (tab === 'templates') {
    const list = await E.list('wa_templates');
    T.innerHTML = html`<div class="row" style="margin-bottom:12px"><button class="btn" data-act="add">${ic('plus')} ${t('قالب جديد')}</button></div>
      <div class="grid g2 collapse">${list.map(x => html`<div class="card"><div class="card-head"><div><h3 style="margin:0">${x.name}</h3><span class="badge gray">${t((WA_KINDS.find(k => k[0] === x.kind) || [, x.kind])[1])}</span></div>
        <div class="row"><button class="btn icon sm ghost" data-act="edit" data-id="${x.id}">${ic('edit')}</button><button class="btn icon sm ghost" data-act="del" data-id="${x.id}">${ic('trash')}</button></div></div>
        <div class="small" style="white-space:pre-wrap;background:var(--input);padding:10px;border-radius:10px">${x.body}</div></div>`)}</div>`;
    const form = (v = {}) => formModal({ title: v.id ? t('تعديل القالب') : t('قالب جديد'), wide: true, values: { kind: 'general', ...v }, fields: [
      { name: 'name', label: t('اسم القالب'), req: true }, { name: 'kind', label: t('النوع'), type: 'select', placeholder: false, options: WA_KINDS.map(([k, l]) => [k, t(l)]) },
      { name: 'body', label: t('نص الرسالة'), type: 'textarea', req: true, full: true, attrs: { rows: 7 } }],
      extra: html`<div class="full"><div class="xs muted" style="margin-bottom:4px">${t('اضغط لإدراج متغير يُملأ تلقائيًا من بيانات الطالب:')}</div><div class="chips">${WA_VARS.map(v => html`<button type="button" class="chip" data-v="${v}">${v}</button>`)}</div></div>`,
      onMount: m => { const ta = m.$('[name=body]'); m.$$('[data-v]').forEach(b => b.onclick = () => { const s = ta.selectionStart; ta.value = ta.value.slice(0, s) + b.dataset.v + ta.value.slice(ta.selectionEnd); ta.focus(); }); },
      onSubmit: d => v.id ? E.update('wa_templates', v.id, { ...d, version: v.version }) : E.create('wa_templates', d) });
    bindActions(T, {
      add: async () => { if (await form()) reload(); },
      edit: async ({ id }) => { if (await form(list.find(x => x.id === id))) reload(); },
      del: async ({ id }) => { if (await confirmDialog(t('حذف القالب؟'))) { await E.remove('wa_templates', id); reload(); } },
    });
  }
  if (tab === 'log') {
    const log = await get('/api/wa/log');
    T.innerHTML = html`<p class="small muted">${t('فتح واتساب لا يعني أن الرسالة أُرسلت. الحالة "أكد المدرس الإرسال" تظهر فقط بعد ضغطك على "تم الإرسال".')}</p>
      ${log.length ? html`<div class="card pad0 tbl-wrap"><table class="tbl"><thead><tr><th>${t('الطالب')}</th><th>${t('ولي الأمر')}</th><th>${t('نوع الرسالة')}</th><th>${t('تاريخ التجهيز')}</th><th>${t('الحالة')}</th><th></th></tr></thead>
        <tbody>${log.map(m => html`<tr><td><a href="#/students/${m.student_id}/messages">${m.student_name}</a></td><td>${m.parent_name || '—'}<div class="xs muted ltr">+${m.phone}</div></td><td>${t((WA_KINDS.find(k => k[0] === m.kind) || [, m.kind])[1])}</td><td class="small">${fdt(m.created_at)}</td>
          <td>${badge(m.status)}</td><td class="nowrap"><button class="btn sm sec" data-act="view" data-id="${m.id}">${t('عرض')}</button>${m.status !== 'confirmed' ? html` <button class="btn sm" data-act="confirm" data-id="${m.id}">${t('تم الإرسال')}</button>` : ''}</td></tr>`)}</tbody></table></div>` : html`<div class="card">${empty(t('لا توجد رسائل بعد'), 'wa')}</div>`}`;
    bindActions(T, {
      confirm: async ({ id }) => { await post(`/api/wa/messages/${id}/confirm`, {}); reload(); },
      view: ({ id }) => { const m = log.find(x => x.id === id); const md = modal({ title: m.student_name, body: html`<div style="white-space:pre-wrap">${m.body}</div>`, foot: html`<a class="btn wa" href="https://wa.me/${m.phone}?text=${encodeURIComponent(m.body)}" target="_blank" rel="noopener">${ic('wa')} ${t('فتح واتساب')}</a>` }); md.$('.btn.wa').onclick = e => { e.preventDefault(); import('../platform.js').then(p => p.openExternal(`https://wa.me/${m.phone}?text=${encodeURIComponent(m.body)}`)); post(`/api/wa/messages/${id}/opened`, {}).catch(() => {}); }; },
    });
  }
}
