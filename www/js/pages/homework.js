import { t } from '../i18n.js';
import { html, ic, formModal, confirmDialog, toast, bindActions, empty, badge, label, fdate, todayStr, addDays, $, $$, num } from '../ui.js';
import { E, get, post } from '../api.js';
import { refs } from '../store.js';
import { head, openReport, waSend } from './common.js';
import { go, reload } from '../app.js';

const HS = ['submitted', 'late', 'missing', 'pending'];

async function hwForm(R, v = {}) {
  const lessons = await E.list('lessons');
  const students = v.id ? [] : await E.list('students', { status: 'active' });
  const ens = v.id ? [] : await E.list('enrollments', { status: 'active' });
  return formModal({ title: v.id ? t('تعديل الواجب') : t('واجب جديد'), wide: true, values: { assigned_date: todayStr(), due_date: addDays(todayStr(), 3), max_score: 10, ...v },
    fields: [
      { name: 'title', label: t('عنوان الواجب'), req: true, full: true }, { name: 'description', label: t('التفاصيل'), type: 'textarea', full: true },
      { name: 'group_id', label: t('المجموعة'), type: 'select', options: R.groupOpts() }, { name: 'subject_id', label: t('المادة'), type: 'select', req: true, options: R.subjectOpts() },
      { name: 'grade_id', label: t('الصف'), type: 'select', options: R.gradeOpts() }, { name: 'lesson_id', label: t('الدرس'), type: 'select', options: lessons.map(l => [l.id, l.name]) },
      { name: 'assigned_date', label: t('تاريخ الإعطاء'), type: 'date' }, { name: 'due_date', label: t('تاريخ التسليم'), type: 'date', req: true }, { name: 'max_score', label: t('الدرجة'), type: 'number' }],
    extra: v.id ? '' : html`<div class="full"><b class="small">${t('الطلاب المطلوب منهم الواجب')}</b> <span class="muted xs">${t('(إن لم تختر أحدًا يُطلب من كل طلاب المجموعة)')}</span><div class="chips" id="stPick" style="margin-top:6px;max-height:180px;overflow:auto"></div></div>`,
    onMount: m => {
      if (v.id) return;
      const g = m.$('[name=group_id]');
      const fill = () => {
        const x = R.GR.get(g.value); if (x) { m.$('[name=subject_id]').value = x.subject_id; m.$('[name=grade_id]').value = x.grade_id; }
        const inG = new Set(ens.filter(e => e.group_id === g.value).map(e => e.student_id));
        const list = g.value ? students.filter(s => inG.has(s.id)) : students.filter(s => !m.$('[name=grade_id]').value || s.grade_id === m.$('[name=grade_id]').value);
        m.$('#stPick').innerHTML = list.map(s => `<button type="button" class="chip" data-s="${s.id}">${s.name.replace(/</g, '&lt;')}</button>`).join('');
        m.$$('[data-s]').forEach(b => b.onclick = () => b.classList.toggle('on'));
      };
      g.addEventListener('change', fill); m.$('[name=grade_id]').addEventListener('change', fill); fill();
    },
    onSubmit: async (d, m) => {
      if (d.assigned_date && d.due_date < d.assigned_date) { toast(t('تاريخ التسليم قبل تاريخ الإعطاء'), 'err'); return false; }
      if (v.id) return E.update('homework', v.id, { ...d, version: v.version });
      const ids = m.$$('[data-s].on').map(b => b.dataset.s);
      if (!ids.length && !d.group_id) { toast(t('اختر مجموعة أو طلابًا'), 'err'); return false; }
      const h = await E.create('homework', d);
      if (!h._queued) await post(`/api/homework/${h.id}/assign`, { student_ids: ids });
      else await post(`/api/homework/${h.id}/assign`, { student_ids: ids });
      return h;
    } });
}

export async function render(root, params, q) {
  if (params[0]) return detail(root, params[0]);
  const R = await refs();
  const list = await E.list('homework');
  const f = { group_id: q.get('group_id') || '', state: '' };
  root.innerHTML = html`${head(t('الواجبات'), html`<button class="btn sec" data-act="rep">${ic('print')} ${t('تقرير')}</button><button class="btn" data-act="add">${ic('plus')} ${t('واجب جديد')}</button>`)}
    <div class="filters"><select class="input" id="fg"><option value="">${t('كل المجموعات')}</option>${R.groupOpts().map(([v, l]) => html`<option value="${v}" ${v === f.group_id ? 'selected' : ''}>${l}</option>`)}</select>
      <select class="input" id="fs"><option value="">${t('الكل')}</option><option value="open">${t('مفتوحة')}</option><option value="past">${t('انتهى موعدها')}</option></select></div><div id="list"></div>`;
  const draw = () => {
    const td = todayStr();
    const rows = list.filter(h => (!f.group_id || h.group_id === f.group_id) && (!f.state || (f.state === 'open' ? h.due_date >= td : h.due_date < td)));
    $('#list', root).innerHTML = rows.length ? html`<div class="card pad0 list">${rows.map(h => html`<a class="item" href="#/homework/${h.id}" style="color:inherit"><div class="av c-amber">${ic('homework')}</div>
      <div class="grow"><div class="main-t">${h.title}</div><div class="sub">${R.subjectName(h.subject_id)}${h.group_id ? ' · ' + R.groupName(h.group_id) : ''}</div></div>
      <div class="end"><span class="small bold">${t('التسليم')} ${fdate(h.due_date, { year: false })}</span>${h.due_date < td ? html`<span class="badge gray">${t('انتهى')}</span>` : html`<span class="badge blue">${t('مفتوح')}</span>`}</div></a>`)}</div>` : html`<div class="card">${empty(t('لا توجد واجبات'), 'homework')}</div>`;
  };
  draw();
  $('#fg', root).onchange = e => { f.group_id = e.target.value; draw(); };
  $('#fs', root).onchange = e => { f.state = e.target.value; draw(); };
  const add = async () => { const h = await hwForm(R, f.group_id ? { group_id: f.group_id } : {}); if (h) { toast(t('تم إنشاء الواجب'), 'ok'); go(h._queued ? '#/homework' : `#/homework/${h.id}`); } };
  bindActions(root, { add, rep: () => openReport('homework', { group_id: f.group_id }) });
  if (q.get('new')) add();
}

async function detail(root, id) {
  const R = await refs();
  const d = await get(`/api/homework/${id}/submissions`);
  const h = d.homework;
  const overdue = h.due_date < todayStr();
  root.innerHTML = html`${head(h.title, html`<button class="btn sec" data-act="edit">${ic('edit')}</button><button class="btn sec" data-act="assign">${ic('plus')} ${t('إضافة طلاب')}</button>`,
    `${R.subjectName(h.subject_id)}${h.group_id ? ' · ' + R.groupName(h.group_id) : ''} · ${t('التسليم')} ${fdate(h.due_date)}`)}
    ${h.description ? html`<div class="card" style="margin-bottom:12px;white-space:pre-wrap">${h.description}</div>` : ''}
    <div class="grid g4" style="margin-bottom:12px">${HS.map(s => html`<div class="card stat"><div><div class="v">${d.submissions.filter(x => x.status === s).length}</div><div class="l">${label(s)}</div></div></div>`)}</div>
    <div class="card pad0">${d.submissions.length ? d.submissions.map(s => html`<div class="att-row" data-id="${s.student_id}"><div class="nm">${s.name}<div class="xs muted">${s.submitted_date ? `${t('سلّم')} ${fdate(s.submitted_date)}` : ''}</div></div>
      <div class="seg">${HS.map(k => html`<button type="button" class="${k === 'submitted' ? 'present' : k === 'missing' ? 'absent' : k === 'late' ? 'late' : 'excused'} ${s.status === k ? 'on' : ''}" data-s="${k}">${label(k)}</button>`)}</div>
      <input class="input sc" type="number" min="0" max="${h.max_score}" placeholder="${t('الدرجة')}/${h.max_score}" value="${s.score ?? ''}" style="width:110px;min-height:40px"><input class="input nt" placeholder="${t('ملاحظة')}" value="${s.note || ''}" style="width:160px;min-height:40px"></div>`)
      : empty(t('لم يُحدد طلاب لهذا الواجب'))}
      <div class="row" style="padding:12px 14px;justify-content:flex-end"><button class="btn" data-act="save">${ic('check')} ${t('حفظ')}</button></div></div>
    <div class="row section">${overdue ? html`<button class="btn sec" data-act="markMissing">${t('تحويل غير المسلّم إلى "لم يسلّم"')}</button>` : ''}<button class="btn wa" data-act="wa">${ic('wa')} ${t('تذكير أولياء أمور غير المسلّمين')}</button><button class="btn ghost" data-act="del">${ic('trash')} ${t('أرشفة')}</button></div>`;
  const state = new Map(d.submissions.map(s => [s.student_id, s.status]));
  root.addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (!b) return; const row = b.closest('[data-id]'); state.set(row.dataset.id, b.dataset.s); row.querySelectorAll('[data-s]').forEach(x => x.classList.toggle('on', x === b)); });
  const save = async () => {
    const items = $$('[data-id]', root).filter(r => r.classList.contains('att-row')).map(r => ({ student_id: r.dataset.id, status: state.get(r.dataset.id), score: r.querySelector('.sc').value, note: r.querySelector('.nt').value }));
    const r = await post(`/api/homework/${id}/submissions`, { items }, { desc: h.title });
    toast(r._queued ? t('تم الحفظ على الجهاز – سيُزامن عند عودة الاتصال') : t('تم الحفظ'), r._queued ? 'warn' : 'ok');
  };
  bindActions(root, {
    save,
    edit: async () => { if (await hwForm(R, h)) reload(); },
    assign: async () => { const r = await post(`/api/homework/${id}/assign`, {}, { queue: false }).catch(e => toast(e.message, 'err')); if (r) { toast(`${t('أضيف')} ${r.assigned}`, 'ok'); reload(); } },
    markMissing: async () => { const items = [...state].filter(([, s]) => s === 'pending').map(([student_id]) => ({ student_id, status: 'missing' })); if (!items.length) return toast(t('لا يوجد'), 'ok'); await post(`/api/homework/${id}/submissions`, { items }); reload(); },
    wa: () => { const ids = [...state].filter(([, s]) => s === 'pending' || s === 'missing').map(([sid]) => sid); if (!ids.length) return toast(t('الجميع سلّموا'), 'ok'); waSend({ kind: 'homework', homework_id: id, student_ids: ids }); },
    del: async () => { if (await confirmDialog(t('أرشفة الواجب؟'))) { await E.remove('homework', id); go('#/homework'); } },
  });
}
