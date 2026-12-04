import { t } from '../i18n.js';
import { html, ic, toast, bindActions, empty, badge, label, fdate, ftime, todayStr, addDays, $, $$, num, pct, formModal, confirmDialog } from '../ui.js';
import { E, get, post } from '../api.js';
import { refs } from '../store.js';
import { head, openReport, waSend } from './common.js';
import { go, reload } from '../app.js';

const ST = ['present', 'late', 'excused', 'absent'];
const SHORT = { present: 'حاضر', late: 'متأخر', excused: 'بعذر', absent: 'غائب' };

export async function render(root, params, q) {
  const R = await refs();
  let date = q.get('date') || todayStr();
  root.innerHTML = html`${head(t('الحضور والغياب'))}
    <div class="card" style="margin-bottom:12px"><div class="row between"><div class="row"><button class="btn icon sm sec" data-act="prev">${ic('arrowR')}</button><input type="date" class="input" id="d" value="${date}" style="width:auto"><button class="btn icon sm sec" data-act="next">${ic('arrowL')}</button><button class="btn sm ghost" data-act="today">${t('اليوم')}</button></div></div></div>
    <div id="sessions"></div>
    <h2 class="section" style="font-size:18px;font-weight:800;margin-bottom:10px">${t('تقارير الحضور')}</h2>
    <div class="card"><div class="form-grid">
      <label class="f">${t('المجموعة')}<select class="input" id="rg"><option value="">${t('كل المجموعات')}</option>${R.groupOpts().map(([v, l]) => html`<option value="${v}">${l}</option>`)}</select></label>
      <label class="f">${t('الفترة')}<select class="input" id="rp"><option value="today">${t('اليوم')}</option><option value="week">${t('آخر 7 أيام')}</option><option value="month" selected>${t('هذا الشهر')}</option><option value="30">${t('آخر 30 يومًا')}</option></select></label></div>
      <div class="row" style="margin-top:12px"><button class="btn" data-act="rep">${ic('reports')} ${t('عرض التقرير')}</button></div></div>
    <div class="card section"><div class="card-head"><h3>${t('الطلاب كثيرو الغياب (آخر 30 يومًا)')}</h3></div><div id="freq"></div></div>`;
  const drawDay = async () => {
    const data = await get('/api/calendar', { from: date, to: date });
    $('#sessions', root).innerHTML = data.sessions.length ? html`<div class="card pad0 list">${data.sessions.map(s => html`<a class="item" href="#/sessions/${s.id}" style="color:inherit">
      <div class="av">${ic('attendance')}</div><div class="grow"><div class="main-t">${s.group_name}</div><div class="sub">${s.subject_name} · ${s.grade_name} · ${ftime(s.start_time)}–${ftime(s.end_time)}</div></div>
      <div class="end">${s.marked ? html`<span class="badge green">${t('تم التسجيل')} ${num(s.marked)}/${num(s.students)}</span>` : html`<span class="badge amber">${t('لم يُسجل')}</span>`}${badge(s.status)}</div></a>`)}</div>`
      : html`<div class="card">${empty(t('لا توجد حصص في هذا اليوم. يمكنك توليد الحصص من جدول الحصص.'), 'calendar')}<div class="row" style="justify-content:center"><a class="btn sec" href="#/schedule">${t('جدول الحصص')}</a></div></div>`;
  };
  await drawDay();
  const freq = await get('/api/reports/attendance', { from: addDays(todayStr(), -30), to: todayStr() });
  const top = freq.rows.filter(r => r.absence_rate >= 20 && r.total >= 2).sort((a, b) => b.absence_rate - a.absence_rate);
  $('#freq', root).innerHTML = top.length ? html`<div class="tbl-wrap"><table class="tbl"><thead><tr><th>${t('الطالب')}</th><th>${t('غائب')}</th><th>${t('إجمالي الحصص')}</th><th>${t('نسبة الغياب')}</th></tr></thead><tbody>${top.map(r => html`<tr><td>${r.name} <span class="muted xs">${r.code}</span></td><td>${r.absent}</td><td>${r.total}</td><td><span class="badge red">${pct(r.absence_rate)}</span></td></tr>`)}</tbody></table></div>` : empty(t('لا يوجد طلاب كثيرو الغياب'), 'check');
  $('#d', root).onchange = e => { date = e.target.value; drawDay(); };
  bindActions(root, {
    prev: () => { date = addDays(date, -1); $('#d', root).value = date; drawDay(); },
    next: () => { date = addDays(date, 1); $('#d', root).value = date; drawDay(); },
    today: () => { date = todayStr(); $('#d', root).value = date; drawDay(); },
    rep: () => {
      const p = $('#rp', root).value; const td = todayStr();
      const from = p === 'today' ? td : p === 'week' ? addDays(td, -6) : p === 'month' ? td.slice(0, 8) + '01' : addDays(td, -29);
      openReport('attendance', { group_id: $('#rg', root).value, from, to: td });
    },
  });
}

export async function sessionPage(root, id) {
  const R = await refs();
  const data = await get(`/api/sessions/${id}/attendance`);
  const s = data.session;
  const marks = new Map(data.students.map(x => [x.id, { status: x.status, note: x.note }]));
  root.innerHTML = html`${head(s.group_name, html`<button class="btn sec" data-act="edit">${ic('edit')} ${t('تعديل الموعد')}</button>`, `${s.subject_name} · ${s.grade_name} · ${fdate(s.date, { weekday: true })} · ${ftime(s.start_time)}–${ftime(s.end_time)}`)}
    <div class="card" style="margin-bottom:12px"><div class="row between"><div class="row">${badge(s.status)}${s.place ? html`<span class="small muted">${ic('home')} ${s.place}</span>` : ''}${s.title ? html`<span class="small">${s.title}</span>` : ''}</div>
      <div class="row">${['done', 'cancelled', 'postponed'].filter(x => x !== s.status).map(x => html`<button class="btn sm sec" data-act="setStatus" data-v="${x}">${t('تحويل إلى')} ${label(x)}</button>`)}</div></div></div>
    <div class="card pad0"><div class="row between" style="padding:12px 14px;border-bottom:1px solid var(--line)"><b>${t('تسجيل الحضور')} (${data.students.length})</b>
      <div class="row"><button class="btn sm success" data-act="all" data-v="present">${ic('check')} ${t('الكل حاضر')}</button><button class="btn sm sec" data-act="all" data-v="absent">${t('الكل غائب')}</button></div></div>
      <div id="rows">${data.students.length ? data.students.map(st => html`<div class="att-row" data-id="${st.id}"><div class="nm">${st.name}<div class="xs muted">${st.code}</div></div>
        <div class="seg">${ST.map(k => html`<button class="${k} ${st.status === k ? 'on' : ''}" data-s="${k}" type="button">${t(SHORT[k])}</button>`)}</div>
        <button class="btn icon sm ghost" data-note="${st.id}" title="${t('ملاحظة')}">${ic('edit')}</button></div>`) : empty(t('لا يوجد طلاب في هذه المجموعة بتاريخ الحصة'), 'students')}</div>
      <div class="row between" style="padding:12px 14px;border-top:1px solid var(--line)"><span class="small muted" id="summary"></span><button class="btn" data-act="save">${ic('check')} ${t('حفظ الحضور')}</button></div></div>
    <div class="row section"><button class="btn wa" data-act="waAbs" data-k="absence">${ic('wa')} ${t('إبلاغ أولياء أمور الغائبين')}</button><button class="btn sec" data-act="waAbs" data-k="late">${ic('wa')} ${t('إبلاغ أولياء أمور المتأخرين')}</button></div>`;
  const summary = () => { const c = { present: 0, late: 0, excused: 0, absent: 0, none: 0 }; marks.forEach(m => c[m.status || 'none']++);
    $('#summary', root).textContent = `${t('حاضر')} ${c.present} · ${t('متأخر')} ${c.late} · ${t('بعذر')} ${c.excused} · ${t('غائب')} ${c.absent}${c.none ? ` · ${t('بدون تسجيل')} ${c.none}` : ''}`; };
  summary();
  let dirty = false;
  $('#rows', root).addEventListener('click', async e => {
    const b = e.target.closest('[data-s]');
    if (b) { const row = b.closest('[data-id]'); marks.get(row.dataset.id).status = b.dataset.s; row.querySelectorAll('[data-s]').forEach(x => x.classList.toggle('on', x === b)); dirty = true; summary(); return; }
    const n = e.target.closest('[data-note]');
    if (n) { const m = marks.get(n.dataset.note); const r = await formModal({ title: t('ملاحظة'), values: { note: m.note }, fields: [{ name: 'note', label: t('ملاحظة'), type: 'textarea', full: true }] }); if (r) { m.note = r.note || ''; dirty = true; } }
  });
  const save = async () => {
    const items = [...marks].map(([student_id, m]) => ({ student_id, ...m })).filter(i => i.status);
    if (!items.length) return toast(t('لم تسجل أي حالة بعد'), 'err');
    const r = await post(`/api/sessions/${id}/attendance`, { items, mark_done: true }, { desc: `${t('حضور')} ${s.group_name} ${s.date}` });
    dirty = false;
    toast(r._queued ? t('تم الحفظ على الجهاز – سيُزامن عند عودة الاتصال') : t('تم حفظ الحضور'), r._queued ? 'warn' : 'ok');
  };
  bindActions(root, {
    all: ({ v }) => { marks.forEach(m => { m.status = v; }); $$('#rows [data-s]', root).forEach(x => x.classList.toggle('on', x.dataset.s === v)); dirty = true; summary(); },
    save,
    setStatus: async ({ v }) => { if (v !== 'done' && !(await confirmDialog(`${t('تحويل الحصة إلى')} ${label(v)}؟`, { danger: false }))) return; await E.update('sessions', id, { status: v }); reload(); },
    edit: async () => { const { sessionForm } = await import('./schedule.js'); const full = await E.get('sessions', id); if (await sessionForm(R, full)) reload(); },
    waAbs: async ({ k }) => {
      if (dirty) await save();
      const ids = [...marks].filter(([, m]) => m.status === (k === 'late' ? 'late' : 'absent')).map(([sid]) => sid);
      if (!ids.length) return toast(k === 'late' ? t('لا يوجد متأخرون') : t('لا يوجد غائبون'), 'warn');
      waSend({ kind: k, student_ids: ids, session_id: id });
    },
  });
}
