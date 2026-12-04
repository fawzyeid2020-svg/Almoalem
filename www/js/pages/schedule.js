import { t } from '../i18n.js';
import { html, ic, formModal, toast, bindActions, empty, badge, label, fdate, ftime, todayStr, addDays, weekStart, $, DAYS, num } from '../ui.js';
import { E, get, post } from '../api.js';
import { refs } from '../store.js';
import { head, openReport } from './common.js';
import { go } from '../app.js';

export async function render(root, params, q, key) {
  if (key === 'sessions' && params[0]) { const m = await import('./attendance.js'); return m.sessionPage(root, params[0]); }
  const R = await refs();
  let view = sessionStorage.getItem('cal_view') || (window.innerWidth < 700 ? 'day' : 'week');
  let anchor = todayStr();
  root.innerHTML = html`${head(t('جدول الحصص'), html`<button class="btn sec" data-act="gen">${ic('sync')} ${t('توليد الحصص من مواعيد المجموعات')}</button><button class="btn" data-act="add">${ic('plus')} ${t('حصة')}</button>`)}
    <div class="card" style="margin-bottom:12px"><div class="row between">
      <div class="row"><button class="btn icon sm sec" data-act="prev">${ic('arrowR')}</button><b id="rangeLbl"></b><button class="btn icon sm sec" data-act="next">${ic('arrowL')}</button><button class="btn sm ghost" data-act="today">${t('اليوم')}</button></div>
      <div class="row"><div class="chips">${[['day', 'يومي'], ['week', 'أسبوعي'], ['month', 'شهري']].map(([k, l]) => html`<button class="chip" data-act="view" data-v="${k}">${t(l)}</button>`)}</div><button class="btn sm sec" data-act="print">${ic('print')}</button></div></div></div>
    <div id="conf"></div><div id="cal"></div>`;
  let data;
  const range = () => {
    if (view === 'day') return [anchor, anchor];
    if (view === 'week') { const s = weekStart(anchor); return [s, addDays(s, 6)]; }
    const first = anchor.slice(0, 8) + '01'; const s = weekStart(first); return [s, addDays(s, 41)];
  };
  const evHTML = (e, conflictIds) => e.kind === 'p'
    ? html`<div class="cal-ev private ${e.attendance === 'cancelled' ? 'cancelled' : ''} ${conflictIds.has(e.id) ? 'conflict' : ''}" data-act="openP" data-id="${e.id}">${ftime(e.start_time)} · ${e.student_name}<div class="xs muted">${t('درس فردي')} · ${e.subject_name}</div></div>`
    : html`<div class="cal-ev ${e.status} ${conflictIds.has(e.id) ? 'conflict' : ''}" style="border-color:${e.status === 'scheduled' ? e.color : ''}" data-act="openS" data-id="${e.id}">${ftime(e.start_time)}–${ftime(e.end_time)} · ${e.group_name}<div class="xs muted">${e.subject_name} · ${e.grade_name}${e.place ? ' · ' + e.place : ''}${e.lesson_name || e.title ? ' · ' + (e.lesson_name || e.title) : ''} · ${num(e.students)} ${t('طالب')}${e.status !== 'scheduled' ? ' · ' + label(e.status) : ''}</div></div>`;
  const draw = async () => {
    root.querySelectorAll('[data-act=view]').forEach(b => b.classList.toggle('on', b.dataset.v === view));
    const [from, to] = range();
    $('#rangeLbl', root).textContent = view === 'day' ? fdate(from, { weekday: true }) : view === 'month' ? new Date(anchor + 'T12:00:00').toLocaleDateString(document.documentElement.lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { month: 'long', year: 'numeric' }) : `${fdate(from, { year: false })} – ${fdate(to)}`;
    data = await get('/api/calendar', { from, to });
    const conflictIds = new Set(data.conflicts.flatMap(c => [c.a.id, c.b.id]));
    $('#conf', root).innerHTML = data.conflicts.length ? html`<div class="banner err" style="margin-bottom:12px">${ic('alert')} ${t('يوجد تعارض في المواعيد')}: ${data.conflicts.slice(0, 3).map(c => `${fdate(c.date, { year: false })} (${c.a.label} ↔ ${c.b.label})`).join('، ')}</div>` : '';
    const evs = d => [...data.sessions.filter(s => s.date === d).map(s => ({ ...s, kind: 's' })), ...data.private_lessons.filter(p => p.date === d).map(p => ({ ...p, kind: 'p' }))].sort((a, b) => a.start_time.localeCompare(b.start_time));
    const days = []; for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
    const today = todayStr();
    if (view === 'day') {
      const e = evs(from);
      $('#cal', root).innerHTML = e.length ? html`<div class="stack">${e.map(x => evHTML(x, conflictIds))}</div>` : html`<div class="card">${empty(t('لا توجد حصص في هذا اليوم'), 'calendar')}</div>`;
    } else if (view === 'week') {
      $('#cal', root).innerHTML = html`<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(${window.innerWidth < 700 ? '100%' : '140px'},1fr))">${days.map(d => html`<div class="cal-day ${d === today ? 'today' : ''}"><div class="dn">${DAYS()[new Date(d + 'T12:00:00').getDay()]} ${fdate(d, { year: false })}</div>${evs(d).map(x => evHTML(x, conflictIds))}</div>`)}</div>`;
    } else {
      const month = anchor.slice(0, 7);
      $('#cal', root).innerHTML = html`<div class="month-grid">${[0, 1, 2, 3, 4, 5, 6].map(i => html`<div class="xs bold muted" style="text-align:center">${DAYS()[(i + 6) % 7].slice(0, 3)}</div>`)}
        ${days.map(d => html`<div class="cal-day ${d === today ? 'today' : ''}" style="${d.slice(0, 7) !== month ? 'opacity:.4' : ''};cursor:pointer" data-act="toDay" data-d="${d}"><div class="dn">${Number(d.slice(8))}</div>${evs(d).map(x => evHTML(x, conflictIds))}</div>`)}</div>`;
    }
  };
  await draw();
  const step = dir => { anchor = view === 'day' ? addDays(anchor, dir) : view === 'week' ? addDays(anchor, 7 * dir) : (() => { const d = new Date(anchor.slice(0, 8) + '15T12:00:00'); d.setMonth(d.getMonth() + dir); return d.toISOString().slice(0, 10); })(); draw(); };
  bindActions(root, {
    prev: () => step(-1), next: () => step(1), today: () => { anchor = todayStr(); draw(); },
    view: ({ v }) => { view = v; sessionStorage.setItem('cal_view', v); draw(); },
    toDay: ({ d }) => { anchor = d; view = 'day'; draw(); },
    openS: ({ id }) => go(`#/sessions/${id}`),
    openP: () => go('#/private'),
    print: () => { const [from, to] = range(); openReport('schedule', { from, to }); },
    gen: async () => {
      const r = await formModal({ title: t('توليد الحصص من مواعيد المجموعات'), values: { from: todayStr(), to: addDays(todayStr(), 27) }, submitText: t('توليد'),
        fields: [{ name: 'from', label: t('من'), type: 'date', req: true }, { name: 'to', label: t('إلى'), type: 'date', req: true }],
        extra: html`<p class="full muted small">${t('تُنشأ الحصص لكل المجموعات النشطة حسب أيامها ومواعيدها، ولا تتكرر الحصص الموجودة.')}</p>`,
        onSubmit: d => post('/api/sessions/generate', d, { queue: false }) });
      if (r) { toast(`${t('تم إنشاء')} ${r.created} ${t('حصة')}`, 'ok'); draw(); }
    },
    add: async () => { const r = await sessionForm(R, { date: anchor }); if (r) draw(); },
  });
}

export async function sessionForm(R, v = {}) {
  const lessons = await E.list('lessons');
  const r = await formModal({ title: v.id ? t('تعديل / إعادة جدولة الحصة') : t('حصة جديدة'), wide: true, values: { status: 'scheduled', ...v },
    fields: [
      { name: 'group_id', label: t('المجموعة'), type: 'select', req: true, full: true, options: R.groupOpts(), attrs: v.id ? { disabled: 'disabled' } : {} },
      { name: 'date', label: t('التاريخ'), type: 'date', req: true }, { name: 'place', label: t('مكان الدرس') },
      { name: 'start_time', label: t('وقت البداية'), type: 'time', req: true }, { name: 'end_time', label: t('وقت النهاية'), type: 'time', req: true },
      { name: 'title', label: t('عنوان الدرس') }, { name: 'lesson_id', label: t('الدرس من المنهج'), type: 'select', options: lessons.map(l => [l.id, l.name]) },
      { name: 'status', label: t('حالة الحصة'), type: 'select', placeholder: false, options: ['scheduled', 'done', 'cancelled', 'postponed'].map(s => [s, label(s)]) },
      { name: 'notes', label: t('ملاحظات'), type: 'textarea', full: true }],
    onMount: m => { const g = m.$('[name=group_id]'); g.onchange = () => { const x = R.GR.get(g.value); if (!x) return; const s = (x.days || [])[0]; if (s && !m.$('[name=start_time]').value) { m.$('[name=start_time]').value = s.start; m.$('[name=end_time]').value = s.end; } if (!m.$('[name=place]').value) m.$('[name=place]').value = x.place || ''; }; },
    onSubmit: d => {
      if (d.end_time <= d.start_time) { toast(t('وقت النهاية يجب أن يكون بعد وقت البداية'), 'err'); return false; }
      if (v.id) { delete d.group_id; return E.update('sessions', v.id, { ...d, version: v.version }); }
      return E.create('sessions', d);
    } });
  if (r) {
    if (r._conflicts?.length) toast(`${t('تنبيه: يوجد تعارض مع')} ${r._conflicts.map(c => (c.a.id === r.id ? c.b : c.a).label).join('، ')}`, 'warn');
    else toast(t('تم الحفظ'), 'ok');
  }
  return r;
}
