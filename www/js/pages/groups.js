import { t } from '../i18n.js';
import { html, ic, formModal, confirmDialog, toast, bindActions, empty, badge, money, num, pct, fdate, ftime, DAYS, todayStr, addDays, $, $$, esc, modal } from '../ui.js';
import { E, get, post } from '../api.js';
import { refs, invalidate } from '../store.js';
import { head, openReport, waSend, pctBadge } from './common.js';
import { reload, go } from '../app.js';
import { studentForm } from './students.js';

const slotRow = (s = {}) => html`<div class="row slot" style="flex-wrap:nowrap">
  <select class="input" name="sday" style="flex:1.3">${DAYS().map((d, i) => html`<option value="${i}" ${Number(s.day) === i ? 'selected' : ''}>${d}</option>`)}</select>
  <input class="input" type="time" name="sstart" value="${s.start || '16:00'}" style="flex:1"><input class="input" type="time" name="send" value="${s.end || '17:30'}" style="flex:1">
  <button type="button" class="btn icon sm sec" data-rm>${ic('x')}</button></div>`;

export async function groupForm(R, v = {}) {
  return formModal({
    title: v.id ? t('تعديل المجموعة') : t('مجموعة جديدة'), wide: true, values: { status: 'active', start_date: todayStr(), ...v },
    fields: [
      { name: 'name', label: t('اسم المجموعة'), req: true, hint: t('مثال: مجموعة A') },
      { name: 'status', label: t('الحالة'), type: 'select', placeholder: false, options: [['active', t('نشطة')], ['paused', t('متوقفة')]] },
      { name: 'grade_id', label: t('الصف'), type: 'select', req: true, options: R.gradeOpts() },
      { name: 'subject_id', label: t('المادة'), type: 'select', req: true, options: R.subjectOpts() },
      { name: 'place', label: t('مكان الدرس') }, { name: 'start_date', label: t('تاريخ البداية'), type: 'date' },
      { name: 'fee', label: t('قيمة الاشتراك الشهري'), type: 'number', hint: v.id ? t('لتغيير الاشتراك للطلاب الحاليين استخدم زر "تغيير الاشتراك"') : '' },
      { name: 'notes', label: t('ملاحظات'), type: 'textarea', full: true },
    ],
    extra: html`<div class="full"><div class="row between"><b class="small">${t('أيام ومواعيد الحصص')}</b><button type="button" class="btn sm sec" id="addSlot">${ic('plus')} ${t('موعد')}</button></div>
      <div class="stack" id="slots" style="margin-top:8px;gap:8px">${(v.days || []).map(slotRow)}</div></div>`,
    onMount: (m) => {
      const box = m.$('#slots');
      const wire = () => box.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => b.closest('.slot').remove());
      m.$('#addSlot').onclick = () => { box.insertAdjacentHTML('beforeend', String(slotRow())); wire(); };
      if (!v.id && !(v.days || []).length) m.$('#addSlot').click();
      wire();
    },
    onSubmit: async (d, m) => {
      d.days = m.$$('.slot').map(s => ({ day: Number(s.querySelector('[name=sday]').value), start: s.querySelector('[name=sstart]').value, end: s.querySelector('[name=send]').value }))
        .filter(s => s.start && s.end);
      if (d.days.some(s => s.end <= s.start)) { toast(t('وقت النهاية يجب أن يكون بعد وقت البداية'), 'err'); return false; }
      if (v.id) { delete d.fee; return E.update('groups', v.id, { ...d, version: v.version }); }
      return E.create('groups', d);
    },
  });
}

export async function render(root, params, q) {
  if (params[0]) return detail(root, params[0], params[1] || 'info');
  invalidate('groups');
  const R = await refs();
  const counts = await E.list('enrollments', { status: 'active' });
  const nOf = id => counts.filter(e => e.group_id === id).length;
  const f = { q: '', grade_id: q.get('grade_id') || '', subject_id: q.get('subject_id') || '', status: '' };
  root.innerHTML = html`${head(t('مجموعاتي'), html`<button class="btn" data-act="add">${ic('plus')} ${t('مجموعة جديدة')}</button>`)}
    <div class="filters"><div class="search">${ic('search')}<input class="input" id="q" placeholder="${t('ابحث باسم المجموعة أو الكود')}"></div>
      <select class="input" id="fg"><option value="">${t('كل الصفوف')}</option>${R.gradeOpts().map(([v, l]) => html`<option value="${v}" ${v === f.grade_id ? 'selected' : ''}>${l}</option>`)}</select>
      <select class="input" id="fs"><option value="">${t('كل المواد')}</option>${R.subjectOpts().map(([v, l]) => html`<option value="${v}" ${v === f.subject_id ? 'selected' : ''}>${l}</option>`)}</select>
      <select class="input" id="fst"><option value="">${t('كل الحالات')}</option><option value="active">${t('نشطة')}</option><option value="paused">${t('متوقفة')}</option></select></div>
    <div id="list"></div>`;
  const draw = () => {
    const rows = R.groups.filter(g => (!f.grade_id || g.grade_id === f.grade_id) && (!f.subject_id || g.subject_id === f.subject_id) && (!f.status || g.status === f.status)
      && (!f.q || (g.name + ' ' + g.code + ' ' + (g.place || '')).toLowerCase().includes(f.q.toLowerCase())));
    $('#list', root).innerHTML = rows.length ? html`<div class="grid g3 collapse">${rows.map(g => html`<a class="card" href="#/groups/${g.id}" style="color:inherit;display:block">
      <div class="row between"><span class="badge gray ltr">${g.code}</span>${badge(g.status)}</div>
      <h3 style="margin:8px 0 2px">${g.name}</h3>
      <div class="small"><b style="color:${R.S.get(g.subject_id)?.color || 'inherit'}">${R.subjectName(g.subject_id)}</b> · ${R.gradeName(g.grade_id)}</div>
      <div class="small muted" style="margin-top:6px">${(g.days || []).map(s => `${DAYS()[s.day]} ${ftime(s.start)}`).join(' · ') || t('لم تحدد مواعيد')}</div>
      <div class="row between" style="margin-top:10px"><span class="small">${ic('students')} ${num(nOf(g.id))} ${t('طالب')}</span><span class="small bold">${money(g.fee)}</span></div></a>`)}</div>`
      : html`<div class="card">${empty(R.groups.length ? t('لا توجد نتائج') : t('لا توجد مجموعات بعد. أنشئ أول مجموعة.'), 'groups')}</div>`;
  };
  draw();
  $('#q', root).oninput = e => { f.q = e.target.value; draw(); };
  $('#fg', root).onchange = e => { f.grade_id = e.target.value; draw(); };
  $('#fs', root).onchange = e => { f.subject_id = e.target.value; draw(); };
  $('#fst', root).onchange = e => { f.status = e.target.value; draw(); };
  bindActions(root, {
    add: async () => {
      if (!R.grades.length || !R.subjects.length) { toast(t('أضف الصفوف والمواد أولًا'), 'err'); return go(R.grades.length ? '#/subjects' : '#/grades'); }
      const g = await groupForm(R); if (g) { toast(t('تم إنشاء المجموعة'), 'ok'); invalidate('groups'); go(`#/groups/${g.id}`); }
    },
  });
}

async function detail(root, id, tab) {
  invalidate('groups');
  const R = await refs();
  const o = await get(`/api/groups/${id}/overview`);
  const g = o.group;
  const TABS = [['info', 'البيانات'], ['students', 'الطلاب'], ['sessions', 'جدول الحصص'], ['plan', 'خطة الشرح'], ['attendance', 'الحضور والغياب'], ['exams', 'الامتحانات والنتائج'], ['homework', 'الواجبات'], ['finance', 'التحصيل المالي'], ['reports', 'التقارير']];
  root.innerHTML = html`${head(g.name, html`<button class="btn sec" data-act="edit">${ic('edit')} ${t('تعديل')}</button><button class="btn wa" data-act="wa">${ic('wa')} ${t('رسالة للمجموعة')}</button>`,
    `${g.code} · ${R.subjectName(g.subject_id)} · ${R.gradeName(g.grade_id)}`)}
    <div class="tabs">${TABS.map(([k, l]) => html`<a class="${k === tab ? 'on' : ''}" href="#/groups/${id}/${k}">${t(l)}</a>`)}</div><div id="tab"></div>`;
  const T = $('#tab', root);
  const studentRows = list => list.length ? html`<div class="card pad0 tbl-wrap"><table class="tbl"><thead><tr><th>${t('الكود')}</th><th>${t('الاسم')}</th><th>${t('الحضور')}</th><th>${t('المتوسط')}</th><th>${t('الرصيد')}</th><th></th></tr></thead>
    <tbody>${list.map(s => html`<tr><td class="ltr muted">${s.code}</td><td><a href="#/students/${s.id}" class="bold">${s.name}</a><div class="xs muted">${t('منذ')} ${fdate(s.e_start)}</div></td><td>${pct(s.attendance_rate)}</td><td>${pctBadge(s.avg_pct)}</td>
      <td class="${s.balance > 0 ? 'bold' : ''}" style="color:${s.balance > 0 ? 'var(--red)' : 'inherit'}">${money(s.balance)}</td>
      <td class="nowrap"><button class="btn sm sec" data-act="transfer" data-id="${s.enrollment_id}">${ic('transfer')} ${t('نقل')}</button> <button class="btn sm ghost" data-act="stop" data-id="${s.enrollment_id}">${ic('pause')} ${t('إيقاف')}</button></td></tr>`)}</tbody></table></div>`
    : html`<div class="card">${empty(t('لا يوجد طلاب في هذه المجموعة بعد'), 'students')}</div>`;

  if (tab === 'info') T.innerHTML = html`<div class="grid g2 collapse"><div class="card"><dl class="kv">
      <dt>${t('الكود')}</dt><dd class="ltr">${g.code}</dd><dt>${t('المادة')}</dt><dd>${R.subjectName(g.subject_id)}</dd><dt>${t('الصف')}</dt><dd>${R.gradeName(g.grade_id)}</dd>
      <dt>${t('مكان الدرس')}</dt><dd>${g.place || '—'}</dd><dt>${t('تاريخ البداية')}</dt><dd>${fdate(g.start_date)}</dd><dt>${t('المواعيد')}</dt><dd>${(g.days || []).map(s => `${DAYS()[s.day]} ${ftime(s.start)}–${ftime(s.end)}`).join('، ') || '—'}</dd>
      <dt>${t('الاشتراك الشهري')}</dt><dd>${money(g.fee)} <button class="btn sm ghost" data-act="fee">${t('تغيير الاشتراك')}</button></dd><dt>${t('الحالة')}</dt><dd>${badge(g.status)}</dd><dt>${t('ملاحظات')}</dt><dd>${g.notes || '—'}</dd></dl></div>
    <div class="grid g2"><div class="card stat"><div class="ic c-blue">${ic('students')}</div><div><div class="v">${o.students.length}</div><div class="l">${t('عدد الطلاب')}</div></div></div>
      <div class="card stat"><div class="ic c-teal">${ic('exams')}</div><div><div class="v">${pct(o.avg_pct)}</div><div class="l">${t('متوسط النتائج')}</div></div></div>
      <div class="card stat"><div class="ic c-green">${ic('money')}</div><div><div class="v">${money(o.finance.collected_month)}</div><div class="l">${t('محصل هذا الشهر')}</div></div></div>
      <div class="card stat"><div class="ic c-amber">${ic('money')}</div><div><div class="v">${money(o.finance.outstanding)}</div><div class="l">${t('المتبقي على الطلاب')}</div></div></div></div></div>
    <div class="row section"><button class="btn sec" data-act="archive">${ic('trash')} ${t('أرشفة المجموعة')}</button></div>`;
  if (tab === 'students') T.innerHTML = html`<div class="row" style="margin-bottom:12px"><button class="btn" data-act="addExisting">${ic('plus')} ${t('إضافة طالب مسجل')}</button><button class="btn sec" data-act="addNew">${ic('students')} ${t('طالب جديد في المجموعة')}</button></div>${studentRows(o.students)}`;
  if (tab === 'sessions') T.innerHTML = html`<div class="row" style="margin-bottom:12px"><button class="btn" data-act="gen">${ic('calendar')} ${t('توليد حصص 4 أسابيع')}</button><button class="btn sec" data-act="addSession">${ic('plus')} ${t('حصة إضافية')}</button></div>
    ${o.sessions.length ? html`<div class="card pad0 list">${o.sessions.map(s => html`<a class="item" href="#/sessions/${s.id}" style="color:inherit"><div class="av">${ic('clock')}</div><div><div class="main-t">${fdate(s.date, { weekday: true })}</div><div class="sub">${ftime(s.start_time)}–${ftime(s.end_time)}${s.title ? ' · ' + s.title : ''}</div></div><div class="end">${badge(s.status)}</div></a>`)}</div>` : html`<div class="card">${empty(t('لا توجد حصص بعد'), 'calendar')}</div>`}`;
  if (tab === 'plan') T.innerHTML = html`<div class="row" style="margin-bottom:12px"><a class="btn" href="#/plan?group_id=${id}">${ic('plan')} ${t('فتح الخطة الأسبوعية')}</a></div>
    ${o.plans.length ? html`<div class="card pad0 list">${o.plans.map(p => html`<div class="item" style="cursor:default"><div><div class="main-t">${p.lesson_name || p.topics || '—'}</div><div class="sub">${fdate(p.date || p.week_start)} ${p.objectives ? ' · ' + p.objectives : ''}</div></div><div class="end">${badge(p.status)}</div></div>`)}</div>` : html`<div class="card">${empty(t('لا توجد خطة لهذه المجموعة بعد'), 'plan')}</div>`}`;
  if (tab === 'attendance') {
    const done = o.sessions.filter(s => s.status === 'done');
    T.innerHTML = html`<div class="row" style="margin-bottom:12px"><button class="btn sec" data-act="rep" data-type="attendance">${ic('reports')} ${t('تقرير الحضور')}</button></div>
      <div class="card pad0 tbl-wrap"><table class="tbl"><thead><tr><th>${t('الطالب')}</th><th>${t('نسبة الحضور')}</th></tr></thead><tbody>${o.students.map(s => html`<tr><td>${s.name}</td><td><div class="row"><div class="bar grow" style="max-width:220px"><i style="width:${s.attendance_rate ?? 0}%;background:${(s.attendance_rate ?? 100) < 75 ? 'var(--red)' : 'var(--green)'}"></i></div>${pct(s.attendance_rate)}</div></td></tr>`)}</tbody></table></div>
      <div class="card pad0 list section">${done.slice(0, 20).map(s => html`<a class="item" href="#/sessions/${s.id}" style="color:inherit"><div><div class="main-t">${fdate(s.date, { weekday: true })}</div></div><div class="end">${badge(s.status)}</div></a>`)}</div>`;
  }
  if (tab === 'exams') T.innerHTML = html`<div class="row" style="margin-bottom:12px"><a class="btn" href="#/exams?new=1&group_id=${id}">${ic('plus')} ${t('امتحان جديد')}</a></div>
    ${o.exams.length ? html`<div class="card pad0 list">${o.exams.map(e => html`<a class="item" href="#/exams/${e.id}" style="color:inherit"><div class="av c-purple">${ic('exams')}</div><div><div class="main-t">${e.name}</div><div class="sub">${fdate(e.date)} · ${num(e.count)} ${t('طالب')}</div></div><div class="end">${pctBadge(e.avg_pct)}<span class="xs muted">${t('نجاح')} ${pct(e.pass_rate)}</span></div></a>`)}</div>` : html`<div class="card">${empty(t('لا توجد امتحانات'), 'exams')}</div>`}`;
  if (tab === 'homework') T.innerHTML = html`<div class="row" style="margin-bottom:12px"><a class="btn" href="#/homework?new=1&group_id=${id}">${ic('plus')} ${t('واجب جديد')}</a></div>
    ${o.homework.length ? html`<div class="card pad0 list">${o.homework.map(h => html`<a class="item" href="#/homework/${h.id}" style="color:inherit"><div class="av c-amber">${ic('homework')}</div><div><div class="main-t">${h.title}</div><div class="sub">${t('التسليم')} ${fdate(h.due_date)}</div></div></a>`)}</div>` : html`<div class="card">${empty(t('لا توجد واجبات'), 'homework')}</div>`}`;
  if (tab === 'finance') T.innerHTML = html`<div class="grid g3"><div class="card stat"><div class="ic c-blue">${ic('money')}</div><div><div class="v">${money(o.finance.expected_month)}</div><div class="l">${t('مستحق هذا الشهر')}</div></div></div>
    <div class="card stat"><div class="ic c-green">${ic('money')}</div><div><div class="v">${money(o.finance.collected_month)}</div><div class="l">${t('محصل هذا الشهر')}</div></div></div>
    <div class="card stat"><div class="ic c-red">${ic('money')}</div><div><div class="v">${money(o.finance.outstanding)}</div><div class="l">${t('المتبقي')}</div></div></div></div>
    <div class="card pad0 tbl-wrap section"><table class="tbl"><thead><tr><th>${t('الطالب')}</th><th>${t('الاشتراك')}</th><th>${t('الرصيد')}</th><th></th></tr></thead><tbody>${o.students.map(s => html`<tr><td><a href="#/students/${s.id}/finance">${s.name}</a></td><td>${money(s.e_fee)}${s.e_discount ? html` <span class="xs muted">(${t('خصم')} ${money(s.e_discount)})</span>` : ''}</td>
      <td style="color:${s.balance > 0 ? 'var(--red)' : 'var(--green)'}" class="bold">${money(s.balance)}</td><td><a class="btn sm" href="#/finance?pay=${s.id}">${t('تسجيل دفعة')}</a></td></tr>`)}</tbody></table></div>`;
  if (tab === 'reports') T.innerHTML = html`<div class="grid g3 collapse">${[['group_students', 'كشف طلاب المجموعة'], ['attendance', 'تقرير الحضور والغياب'], ['group_perf', 'تقرير أداء المجموعة'], ['homework', 'تقرير الواجبات']].map(([k, l]) => html`<button class="card" style="text-align:start;cursor:pointer" data-act="rep" data-type="${k}"><div class="row">${ic('reports')}<b>${t(l)}</b></div></button>`)}</div>`;

  bindActions(root, {
    edit: async () => { const r = await groupForm(R, g); if (r) { toast(t('تم الحفظ'), 'ok'); reload(); } },
    archive: async () => { if (await confirmDialog(t('أرشفة المجموعة؟'), { details: t('ستُخفى المجموعة وتتوقف اشتراكاتها الجديدة، مع الاحتفاظ بكل السجلات والدرجات والمدفوعات.') })) { await E.update('groups', id, { status: 'paused' }); await E.remove('groups', id); invalidate('groups'); go('#/groups'); } },
    fee: async () => {
      const r = await formModal({ title: t('تغيير الاشتراك الشهري'), values: { fee: g.fee, apply: true }, fields: [{ name: 'fee', label: t('القيمة الجديدة'), type: 'number', req: true, full: true }, { name: 'apply', label: t('تطبيقها على الطلاب الحاليين بدءًا من الشهر القادم'), type: 'checkbox', full: true }],
        extra: html`<p class="full muted small">${t('لن تتغير المستحقات والمدفوعات السابقة.')}</p>`,
        onSubmit: d => post(`/api/groups/${id}/fee`, { fee: d.fee, apply_to_students: d.apply }, { queue: false }) });
      if (r) { toast(t('تم الحفظ'), 'ok'); reload(); }
    },
    addExisting: async () => {
      const [all, ens] = await Promise.all([E.list('students', { status: 'active' }), E.list('enrollments', { group_id: id, status: 'active' })]);
      const inG = new Set(ens.map(e => e.student_id));
      const cand = all.filter(s => !inG.has(s.id));
      const m = modal({ title: t('إضافة طلاب للمجموعة'), body: html`<div class="search" style="margin-bottom:8px">${ic('search')}<input class="input" id="sq" placeholder="${t('بحث')}"></div>
        <div class="list card pad0" style="max-height:50vh;overflow:auto">${cand.map(s => html`<label class="item" data-n="${(s.name + ' ' + s.code).toLowerCase()}"><input type="checkbox" value="${s.id}" style="width:20px;height:20px"> <div><div class="main-t">${s.name}</div><div class="sub">${s.code} · ${R.gradeName(s.grade_id)}</div></div></label>`)}</div>
        ${cand.length ? '' : empty(t('كل الطلاب مسجلون بالفعل'))}`, foot: html`<button class="btn sec" data-close>${t('إلغاء')}</button><button class="btn" data-ok>${t('إضافة')}</button>` });
      m.$('#sq').oninput = e => m.$$('[data-n]').forEach(x => x.classList.toggle('hidden', !x.dataset.n.includes(e.target.value.toLowerCase())));
      m.$('[data-ok]').onclick = async () => {
        const ids = m.$$('input[type=checkbox]:checked').map(x => x.value);
        for (const sid of ids) await E.create('enrollments', { student_id: sid, group_id: id });
        m.close(); toast(t('تمت الإضافة'), 'ok'); reload();
      };
    },
    addNew: async () => { const s = await studentForm(R, { grade_id: g.grade_id }); if (s) { await E.create('enrollments', { student_id: s.id, group_id: id }); toast(t('تمت الإضافة'), 'ok'); reload(); } },
    transfer: ({ id: eid }) => transferDialog(R, eid, g).then(r => r && reload()),
    stop: async ({ id: eid }) => { if (await confirmDialog(t('إيقاف اشتراك الطالب في هذه المجموعة؟'), { details: t('يبقى سجل الطالب كاملًا ولا تُحتسب عليه اشتراكات جديدة.') })) { await post(`/api/enrollments/${eid}/stop`, {}); toast(t('تم الإيقاف'), 'ok'); reload(); } },
    gen: async () => { const r = await post('/api/sessions/generate', { group_id: id, from: todayStr(), to: addDays(todayStr(), 27) }, { queue: false }); toast(`${t('تم إنشاء')} ${r.created} ${t('حصة')}`, 'ok'); reload(); },
    addSession: async () => {
      const r = await formModal({ title: t('حصة إضافية'), values: { date: todayStr(), start_time: g.days?.[0]?.start || '16:00', end_time: g.days?.[0]?.end || '17:30', place: g.place },
        fields: [{ name: 'date', label: t('التاريخ'), type: 'date', req: true }, { name: 'place', label: t('المكان') }, { name: 'start_time', label: t('وقت البداية'), type: 'time', req: true }, { name: 'end_time', label: t('وقت النهاية'), type: 'time', req: true }, { name: 'title', label: t('عنوان الدرس'), full: true }],
        onSubmit: d => E.create('sessions', { ...d, group_id: id }) });
      if (r) { if (r._conflicts) toast(t('تنبيه: يوجد تعارض مع حصة أخرى في نفس الوقت'), 'warn'); else toast(t('تم الحفظ'), 'ok'); reload(); }
    },
    wa: () => waSend({ kind: 'general', student_ids: o.students.map(s => s.id), subject_id: g.subject_id, title: `${t('رسالة لأولياء أمور')} ${g.name}` }),
    rep: ({ type }) => openReport(type, { group_id: id }),
  });
}

export async function transferDialog(R, enrollmentId, fromGroup) {
  const opts = R.groupOpts(x => x.id !== fromGroup?.id && x.status === 'active' && (!fromGroup || x.subject_id === fromGroup.subject_id));
  const other = R.groupOpts(x => x.id !== fromGroup?.id && x.status === 'active' && fromGroup && x.subject_id !== fromGroup.subject_id);
  return formModal({ title: t('نقل الطالب إلى مجموعة أخرى'), values: { date: todayStr() },
    fields: [{ name: 'to_group_id', label: t('المجموعة الجديدة'), type: 'select', req: true, full: true, options: [...opts, ...other] }, { name: 'date', label: t('تاريخ النقل'), type: 'date', req: true }],
    extra: html`<p class="full muted small">${t('يحتفظ الطالب بكامل سجله (الحضور، الدرجات، المدفوعات) في المجموعة السابقة.')}</p>`,
    onSubmit: d => post(`/api/enrollments/${enrollmentId}/transfer`, d, { queue: false }).then(r => { toast(t('تم نقل الطالب'), 'ok'); return r; }) });
}
