import { t } from '../i18n.js';
import { html, ic, formModal, confirmDialog, toast, bindActions, empty, badge, label, fdate, todayStr, addDays, weekStart, $, DAYS } from '../ui.js';
import { E } from '../api.js';
import { refs } from '../store.js';
import { head, openReport } from './common.js';

export async function render(root, params, q) {
  const R = await refs();
  let view = sessionStorage.getItem('plan_view') || 'week';
  let anchor = todayStr();
  let group = q.get('group_id') || '';
  const units = await E.list('units');
  const lessons = await E.list('lessons');
  const U = new Map(units.map(u => [u.id, u]));
  const lessonOpts = gid => {
    const g = R.GR.get(gid);
    return lessons.filter(l => !g || (U.get(l.unit_id)?.subject_id === g.subject_id && U.get(l.unit_id)?.grade_id === g.grade_id)).map(l => [l.id, `${U.get(l.unit_id)?.name || ''} ← ${l.name}`]);
  };
  root.innerHTML = html`${head(t('خطتي الأسبوعية'), html`<button class="btn sec" data-act="print">${ic('print')} ${t('طباعة الخطة')}</button><button class="btn" data-act="add">${ic('plus')} ${t('إضافة للخطة')}</button>`)}
    <div class="card" style="margin-bottom:12px"><div class="row between">
      <div class="row"><button class="btn icon sm sec" data-act="prev">${ic('arrowR')}</button><b id="rangeLbl"></b><button class="btn icon sm sec" data-act="next">${ic('arrowL')}</button><button class="btn sm ghost" data-act="today">${t('اليوم')}</button></div>
      <div class="chips">${[['day', 'يوم'], ['week', 'أسبوع'], ['month', 'شهر']].map(([k, l]) => html`<button class="chip" data-act="view" data-v="${k}">${t(l)}</button>`)}</div>
      <select class="input" id="fg" style="max-width:320px"><option value="">${t('كل المجموعات')}</option>${R.groupOpts().map(([v, l]) => html`<option value="${v}" ${v === group ? 'selected' : ''}>${l}</option>`)}</select></div></div>
    <div id="body"></div>`;
  const range = () => {
    if (view === 'day') return [anchor, anchor];
    if (view === 'week') { const s = weekStart(anchor); return [s, addDays(s, 6)]; }
    const s = anchor.slice(0, 8) + '01'; const d = new Date(s + 'T12:00:00'); d.setMonth(d.getMonth() + 1); d.setDate(0);
    return [s, `${s.slice(0, 8)}${String(d.getDate()).padStart(2, '0')}`];
  };
  let items = [];
  const draw = async () => {
    root.querySelectorAll('[data-act=view]').forEach(b => b.classList.toggle('on', b.dataset.v === view));
    const [from, to] = range();
    $('#rangeLbl', root).textContent = from === to ? fdate(from, { weekday: true }) : `${fdate(from, { year: false })} – ${fdate(to)}`;
    items = (await E.list('plans', { from, to, ...(group ? { group_id: group } : {}) }));
    const days = []; for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
    const card = p => { const l = lessons.find(x => x.id === p.lesson_id);
      return html`<div class="card" style="padding:12px;margin-bottom:8px"><div class="row between"><b>${l?.name || p.topics || t('بدون عنوان')}</b>${badge(p.status)}</div>
        <div class="small muted">${p.group_id ? R.groupLabel(R.GR.get(p.group_id)) : ''}</div>
        ${p.topics ? html`<div class="small"><b>${t('الموضوعات')}:</b> ${p.topics}</div>` : ''}${p.objectives ? html`<div class="small"><b>${t('الأهداف')}:</b> ${p.objectives}</div>` : ''}
        ${p.exercises ? html`<div class="small"><b>${t('التدريبات')}:</b> ${p.exercises}</div>` : ''}${p.homework ? html`<div class="small"><b>${t('الواجب')}:</b> ${p.homework}</div>` : ''}
        <div class="row" style="margin-top:6px"><button class="btn sm sec" data-act="edit" data-id="${p.id}">${ic('edit')} ${t('تعديل')}</button><button class="btn sm sec" data-act="move" data-id="${p.id}">${ic('transfer')} ${t('نقل لأسبوع آخر')}</button>
          ${p.status !== 'done' ? html`<button class="btn sm success" data-act="done" data-id="${p.id}">${ic('check')} ${t('تم')}</button>` : ''}<button class="btn icon sm ghost" data-act="del" data-id="${p.id}">${ic('trash')}</button></div></div>`; };
    const withItems = view === 'month' ? days.filter(d => items.some(p => p.date === d)) : days;
    $('#body', root).innerHTML = items.length || view !== 'month' ? html`<div class="grid ${view === 'week' ? 'g2 collapse' : ''}">${withItems.map(d => html`<div><div class="row between" style="margin:4px 2px 6px"><b>${DAYS()[new Date(d + 'T12:00:00').getDay()]} <span class="muted small">${fdate(d, { year: false })}</span></b><button class="btn sm ghost" data-act="add" data-date="${d}">${ic('plus')}</button></div>
      ${items.filter(p => p.date === d).map(card)}${items.some(p => p.date === d) ? '' : html`<div class="muted small" style="padding:4px 6px">${t('لا يوجد')}</div>`}</div>`)}</div>
      ${items.filter(p => !p.date).length ? html`<h3 class="section">${t('بدون يوم محدد')}</h3>${items.filter(p => !p.date).map(card)}` : ''}` : html`<div class="card">${empty(t('لا توجد خطة في هذه الفترة'), 'plan')}</div>`;
  };
  const form = (v = {}) => formModal({ title: v.id ? t('تعديل الخطة') : t('إضافة للخطة'), wide: true, values: { date: anchor, group_id: group, status: 'planned', ...v },
    fields: [
      { name: 'date', label: t('تاريخ الحصة'), type: 'date', req: true }, { name: 'group_id', label: t('المجموعة'), type: 'select', options: R.groupOpts() },
      { name: 'lesson_id', label: t('الوحدة ← الدرس'), type: 'select', full: true, options: lessonOpts(v.group_id || group) },
      { name: 'topics', label: t('الموضوعات التي سأشرحها'), type: 'textarea', full: true }, { name: 'objectives', label: t('أهداف الحصة'), type: 'textarea' },
      { name: 'exercises', label: t('التدريبات المطلوبة'), type: 'textarea' }, { name: 'homework', label: t('الواجب المنزلي'), type: 'textarea' },
      { name: 'status', label: t('الحالة'), type: 'select', placeholder: false, options: [['planned', label('planned')], ['done', label('done')], ['moved', label('moved')]] }, { name: 'notes', label: t('ملاحظات'), type: 'textarea' }],
    onMount: m => { m.$('[name=group_id]').onchange = e => { m.$('[name=lesson_id]').innerHTML = `<option value="">${t('— اختر —')}</option>` + lessonOpts(e.target.value).map(([a, b]) => `<option value="${a}">${b.replace(/</g, '&lt;')}</option>`).join(''); }; },
    onSubmit: d => { d.week_start = weekStart(d.date); return v.id ? E.update('plans', v.id, { ...d, version: v.version }) : E.create('plans', d); } });
  await draw();
  $('#fg', root).onchange = e => { group = e.target.value; draw(); };
  const step = dir => { anchor = view === 'day' ? addDays(anchor, dir) : view === 'week' ? addDays(anchor, 7 * dir) : (() => { const d = new Date(anchor + 'T12:00:00'); d.setDate(1); d.setMonth(d.getMonth() + dir); return d.toISOString().slice(0, 10); })(); draw(); };
  bindActions(root, {
    prev: () => step(-1), next: () => step(1), today: () => { anchor = todayStr(); draw(); },
    view: ({ v }) => { view = v; sessionStorage.setItem('plan_view', v); draw(); },
    add: async ({ date }) => { if (await form(date ? { date } : {})) { toast(t('تم الحفظ'), 'ok'); draw(); } },
    edit: async ({ id }) => { if (await form(items.find(p => p.id === id))) { toast(t('تم الحفظ'), 'ok'); draw(); } },
    done: async ({ id }) => { await E.update('plans', id, { status: 'done' }); draw(); },
    del: async ({ id }) => { if (await confirmDialog(t('حذف هذا البند من الخطة؟'))) { await E.remove('plans', id); draw(); } },
    move: async ({ id }) => {
      const p = items.find(x => x.id === id);
      const r = await formModal({ title: t('نقل الدرس إلى أسبوع آخر'), values: { date: addDays(p.date || anchor, 7) }, fields: [{ name: 'date', label: t('التاريخ الجديد'), type: 'date', req: true, full: true }],
        onSubmit: d => E.update('plans', id, { date: d.date, week_start: weekStart(d.date), status: 'planned' }) });
      if (r) { toast(t('تم النقل'), 'ok'); draw(); }
    },
    print: () => openReport('plan', { week_start: weekStart(anchor) }),
  });
}
