import { t } from '../i18n.js';
import { html, ic, formModal, confirmDialog, toast, bindActions, empty, badge, money, num, pct, fdate, ftime, todayStr, $, $$, initials, label, fdt } from '../ui.js';
import { E, get, post } from '../api.js';
import { refs, invalidate, state } from '../store.js';
import { head, openReport, waSend, waDirect, pctBadge, chart, cssVar } from './common.js';
import { reload, go } from '../app.js';

export function studentForm(R, v = {}, { groups = true } = {}) {
  return formModal({
    title: v.id ? t('تعديل بيانات الطالب') : t('طالب جديد'), wide: true, values: { status: 'active', reg_date: todayStr(), ...v },
    fields: [
      { name: 'name', label: t('الاسم بالكامل'), req: true, full: true },
      { name: 'phone', label: t('رقم هاتف الطالب'), type: 'tel' }, { name: 'school', label: t('المدرسة') },
      { name: 'parent_name', label: t('اسم ولي الأمر') }, { name: 'parent_phone', label: t('رقم واتساب ولي الأمر'), type: 'tel', hint: t('بمفتاح الدولة مثل +201001234567، أو رقم محلي يبدأ بصفر') },
      { name: 'grade_id', label: t('الصف الدراسي'), type: 'select', options: R.gradeOpts() }, { name: 'status', label: t('الحالة'), type: 'select', placeholder: false, options: [['active', t('نشط')], ['stopped', t('متوقف')]] },
      { name: 'reg_date', label: t('تاريخ التسجيل'), type: 'date' }, { name: 'birth_date', label: t('تاريخ الميلاد (اختياري)'), type: 'date' },
      { name: 'notes', label: t('ملاحظات'), type: 'textarea', full: true },
    ],
    extra: !v.id && groups ? html`<div class="full"><b class="small">${t('تسجيل في مجموعات (اختياري)')}</b><div class="chips" id="grpPick" style="margin-top:6px">${R.groups.filter(g => g.status === 'active').map(g => html`<button type="button" class="chip" data-g="${g.id}" data-grade="${g.grade_id}">${g.name} · ${R.subjectName(g.subject_id)} · ${R.gradeName(g.grade_id)}</button>`)}</div></div>` : '',
    onMount: m => {
      m.$$('[data-g]').forEach(b => b.onclick = () => b.classList.toggle('on'));
      const sel = m.$('[name=grade_id]');
      const filter = () => m.$$('[data-g]').forEach(b => b.classList.toggle('hidden', !!sel.value && b.dataset.grade !== sel.value));
      if (sel) { sel.addEventListener('change', filter); filter(); }
    },
    onSubmit: async (d, m) => {
      if (v.id) return E.update('students', v.id, { ...d, version: v.version });
      const s = await E.create('students', d);
      for (const b of m.$$('[data-g].on')) await E.create('enrollments', { student_id: s.id, group_id: b.dataset.g });
      return s;
    },
  });
}

export async function render(root, params, q) {
  if (params[0]) return profile(root, params[0], params[1] || 'overview');
  const R = await refs();
  const f = { q: q.get('q') || '', grade_id: '', group_id: '', status: q.get('status') || 'active' };
  root.innerHTML = html`${head(t('الطلاب'), html`<button class="btn sec" data-act="rep">${ic('print')} ${t('كشف الطلاب')}</button><button class="btn" data-act="add">${ic('plus')} ${t('طالب جديد')}</button>`)}
    <div class="filters"><div class="search">${ic('search')}<input class="input" id="q" value="${f.q}" placeholder="${t('ابحث بالاسم أو الكود أو الهاتف')}"></div>
      <select class="input" id="fg"><option value="">${t('كل الصفوف')}</option>${R.gradeOpts().map(([v, l]) => html`<option value="${v}">${l}</option>`)}</select>
      <select class="input" id="fgr"><option value="">${t('كل المجموعات')}</option>${R.groupOpts().map(([v, l]) => html`<option value="${v}">${l}</option>`)}</select>
      <select class="input" id="fs"><option value="">${t('كل الحالات')}</option><option value="active" selected>${t('نشط')}</option><option value="stopped">${t('متوقف')}</option></select></div>
    <div id="list"></div>`;
  const [students, ens] = await Promise.all([E.list('students'), E.list('enrollments', { status: 'active' })]);
  const byStudent = new Map();
  ens.forEach(e => { if (!byStudent.has(e.student_id)) byStudent.set(e.student_id, []); byStudent.get(e.student_id).push(e.group_id); });
  $('#fs', root).value = f.status;
  const draw = () => {
    const ql = f.q.toLowerCase();
    const rows = students.filter(s => (!f.status || s.status === f.status) && (!f.grade_id || s.grade_id === f.grade_id) && (!f.group_id || (byStudent.get(s.id) || []).includes(f.group_id))
      && (!ql || [s.name, s.code, s.phone, s.parent_phone, s.parent_name].join(' ').toLowerCase().includes(ql)));
    $('#list', root).innerHTML = html`<div class="muted small" style="margin-bottom:6px">${num(rows.length)} ${t('طالب')}</div>` + (rows.length ? html`<div class="card pad0 list">${rows.slice(0, 500).map(s => html`<a class="item" href="#/students/${s.id}" style="color:inherit">
      <div class="av">${initials(s.name)}</div><div class="grow" style="min-width:0"><div class="main-t">${s.name}</div><div class="sub">${s.code} · ${R.gradeName(s.grade_id)}${(byStudent.get(s.id) || []).length ? ' · ' + byStudent.get(s.id).map(R.groupName).join('، ') : ''}</div></div>
      <div class="end">${s.status !== 'active' ? badge(s.status) : ''}</div></a>`)}</div>` : html`<div class="card">${empty(students.length ? t('لا توجد نتائج') : t('لا يوجد طلاب بعد'), 'students')}</div>`);
  };
  draw();
  $('#q', root).oninput = e => { f.q = e.target.value; draw(); };
  $('#fg', root).onchange = e => { f.grade_id = e.target.value; draw(); };
  $('#fgr', root).onchange = e => { f.group_id = e.target.value; draw(); };
  $('#fs', root).onchange = e => { f.status = e.target.value; draw(); };
  const add = async () => { const s = await studentForm(R); if (s) { toast(t('تم حفظ الطالب'), 'ok'); go(s._queued ? '#/students' : `#/students/${s.id}`); } };
  bindActions(root, { add, rep: () => openReport('students', { grade_id: f.grade_id, status: f.status }) });
  if (q.get('new')) add();
}

async function profile(root, id, tab) {
  const R = await refs();
  const p = await get(`/api/students/${id}/profile`);
  const s = p.student;
  const active = p.enrollments.filter(e => e.status === 'active');
  const TABS = [['overview', 'الملف'], ['results', 'النتائج والتطور'], ['analysis', 'نقاط القوة والضعف'], ['attendance', 'الحضور'], ['homework', 'الواجبات'], ['finance', 'الحساب المالي'], ['messages', 'التواصل']];
  const wa = waDirect(s.parent_phone);
  root.innerHTML = html`
    <div class="card" style="margin-bottom:12px"><div class="hero"><div class="big-av">${initials(s.name)}</div><div class="grow">
      <h1 style="font-size:21px;font-weight:800">${s.name}</h1>
      <div class="small muted">${s.code} · ${R.gradeName(s.grade_id)}${s.school ? ' · ' + s.school : ''} ${s.status !== 'active' ? badge(s.status) : ''}</div>
      <div class="chips" style="margin-top:6px">${active.map(e => html`<a class="badge" href="#/groups/${e.group_id}">${e.subject_name} · ${e.group_name}</a>`)}</div></div></div>
      <div class="row" style="margin-top:12px">
        <button class="btn sm sec" data-act="edit">${ic('edit')} ${t('تعديل')}</button>
        <button class="btn sm sec" data-act="enroll">${ic('plus')} ${t('تسجيل في مجموعة')}</button>
        ${wa ? html`<a class="btn sm wa" href="${wa}" target="_blank" rel="noopener">${ic('wa')} ${t('محادثة ولي الأمر')}</a>` : ''}
        <button class="btn sm sec" data-act="msg">${ic('wa')} ${t('رسالة جاهزة')}</button>
        <button class="btn sm sec" data-act="print">${ic('print')} ${t('طباعة الملف')}</button>
      </div></div>
    <div class="tabs">${TABS.map(([k, l]) => html`<a class="${k === tab ? 'on' : ''}" href="#/students/${id}/${k}">${t(l)}</a>`)}</div><div id="tab"></div>`;
  setTitleSafe(s.name);
  const T = $('#tab', root);
  const subj = sid => R.subjectName(sid);

  if (tab === 'overview') T.innerHTML = html`<div class="grid g2 collapse">
    <div class="card"><h3>${t('البيانات الشخصية والدراسية')}</h3><dl class="kv">
      <dt>${t('الكود')}</dt><dd class="ltr">${s.code}</dd><dt>${t('هاتف الطالب')}</dt><dd class="ltr">${s.phone || '—'}</dd>
      <dt>${t('ولي الأمر')}</dt><dd>${s.parent_name || '—'}</dd><dt>${t('هاتف ولي الأمر')}</dt><dd class="ltr">${s.parent_phone || '—'}</dd>
      <dt>${t('الصف')}</dt><dd>${R.gradeName(s.grade_id)}</dd><dt>${t('المدرسة')}</dt><dd>${s.school || '—'}</dd>
      <dt>${t('تاريخ التسجيل')}</dt><dd>${fdate(s.reg_date)}</dd><dt>${t('تاريخ الميلاد')}</dt><dd>${fdate(s.birth_date)}</dd><dt>${t('ملاحظات')}</dt><dd>${s.notes || '—'}</dd></dl>
      <div class="row section">${s.status === 'active' ? html`<button class="btn sm sec" data-act="status" data-v="stopped">${ic('pause')} ${t('إيقاف الطالب')}</button>` : html`<button class="btn sm sec" data-act="status" data-v="active">${ic('play')} ${t('إعادة تنشيط')}</button>`}
        <button class="btn sm ghost" data-act="archive">${ic('trash')} ${t('أرشفة')}</button></div></div>
    <div class="stack"><div class="grid g2">
      <div class="card stat"><div class="ic c-teal">${ic('exams')}</div><div><div class="v">${pct(p.avg_pct)}</div><div class="l">${t('متوسط الدرجات')}</div></div></div>
      <div class="card stat"><div class="ic c-blue">${ic('star')}</div><div><div class="v">${p.last_result ? pct(p.last_result.pct) : '—'}</div><div class="l">${t('آخر امتحان')}${p.last_result ? ': ' + p.last_result.exam_name : ''}</div></div></div>
      <div class="card stat"><div class="ic c-green">${ic('attendance')}</div><div><div class="v">${pct(avgOf(p.attendance_by_group.map(g => g.rate)))}</div><div class="l">${t('نسبة الحضور')}</div></div></div>
      <div class="card stat"><div class="ic ${p.finance.totals.balance > 0 ? 'c-red' : 'c-green'}">${ic('money')}</div><div><div class="v">${money(p.finance.totals.balance)}</div><div class="l">${t('الرصيد المستحق')}</div></div></div></div>
      <div class="card"><div class="card-head"><h3>${t('المواد والمجموعات')}</h3></div>
        <div class="list">${p.enrollments.map(e => html`<div class="item" style="cursor:default"><div class="grow"><div class="main-t">${e.subject_name} · ${e.group_name}</div><div class="sub">${fdate(e.start_date)} ← ${e.end_date ? fdate(e.end_date) : t('حتى الآن')} · ${money(e.fee)}</div></div>
          <div class="end">${badge(e.status)}${e.status === 'active' ? html`<div class="row"><button class="btn sm sec" data-act="transfer" data-id="${e.id}" data-g="${e.group_id}">${t('نقل')}</button><button class="btn sm ghost" data-act="stop" data-id="${e.id}">${t('إيقاف')}</button></div>` : e.status === 'stopped' ? html`<button class="btn sm ghost" data-act="resume" data-id="${e.id}">${t('استئناف')}</button>` : ''}</div></div>`)}</div>
        ${p.enrollments.length ? '' : empty(t('غير مسجل في أي مجموعة'))}</div></div></div>`;

  if (tab === 'results') {
    T.innerHTML = html`<div class="card"><div class="card-head"><h3>${t('تطور المستوى عبر الزمن')}</h3></div><div class="chart-box" style="height:280px">${p.results.length ? html`<canvas id="trend"></canvas>` : empty(t('لا توجد نتائج بعد'), 'exams')}</div></div>
      <div class="grid g3 collapse section">${p.by_subject.map(b => html`<div class="card"><h3>${b.subject_name}</h3><dl class="kv"><dt>${t('المتوسط')}</dt><dd>${pctBadge(b.avg_pct)}</dd><dt>${t('آخر امتحان')}</dt><dd>${b.last ? `${b.last.exam_name} (${pct(b.last.pct)})` : '—'}</dd>
        <dt>${t('الاتجاه')}</dt><dd>${b.trend === null ? '—' : html`<span style="color:${b.trend >= 0 ? 'var(--green)' : 'var(--red)'}">${b.trend >= 0 ? '▲' : '▼'} ${num(Math.abs(b.trend), 1)}</span>`}</dd></dl></div>`)}</div>
      <div class="card pad0 tbl-wrap section"><table class="tbl"><thead><tr><th>${t('التاريخ')}</th><th>${t('الامتحان')}</th><th>${t('المادة')}</th><th>${t('الدرجة')}</th><th>${t('النسبة')}</th><th>${t('ملاحظات')}</th></tr></thead>
        <tbody>${[...p.results].reverse().map(r => html`<tr class="click" data-href="#/exams/${r.exam_id}"><td>${fdate(r.date)}</td><td>${r.exam_name}</td><td>${subj(r.subject_id)}</td><td>${r.absent ? badge('absent') : `${num(r.score)} / ${num(r.max_score)}`}</td><td>${pctBadge(r.pct)}</td><td class="small">${r.note || ''}</td></tr>`)}</tbody></table></div>`;
    if (p.results.length) {
      const colors = ['--primary', '--teal', '--purple', '--amber', '--red'].map(cssVar);
      const subs = p.by_subject;
      const dates = [...new Set(p.results.filter(r => r.pct !== null).map(r => r.date))].sort();
      chart($('#trend', T), { type: 'line', data: { labels: dates.map(d => fdate(d, { year: false })), datasets: subs.map((b, i) => ({ label: b.subject_name, data: dates.map(d => b.results.find(r => r.date === d && r.pct !== null)?.pct ?? null), borderColor: colors[i % 5], backgroundColor: colors[i % 5], tension: .3, spanGaps: true })) },
        options: { plugins: { legend: { display: subs.length > 1 } }, scales: { y: { min: 0, max: 100 } } } });
    }
  }

  if (tab === 'analysis') T.innerHTML = html`<div class="row" style="margin-bottom:12px"><button class="btn" data-act="rate">${ic('plus')} ${t('تقييم موضوع / مهارة')}</button><button class="btn sec" data-act="note" data-kind="recommendation">${ic('star')} ${t('توصية')}</button><button class="btn sec" data-act="note" data-kind="followup">${ic('task')} ${t('خطة متابعة')}</button><button class="btn sec" data-act="note" data-kind="note">${ic('edit')} ${t('ملاحظة')}</button></div>
    <div class="grid g2 collapse">
      <div class="card"><h3 style="color:var(--green)">${t('نقاط القوة')}</h3>${p.strengths.length ? html`<div class="list">${p.strengths.map(r => ratingItem(r))}</div>` : html`<p class="muted small">${t('لم تُسجل بعد')}</p>`}</div>
      <div class="card"><h3 style="color:var(--red)">${t('نقاط الضعف')}</h3>${p.weaknesses.length ? html`<div class="list">${p.weaknesses.map(r => ratingItem(r))}</div>` : html`<p class="muted small">${t('لم تُسجل بعد')}</p>`}</div>
      <div class="card"><h3>${t('موضوعات مقترحة للمراجعة')}</h3><p class="xs muted">${t('اقتراح تلقائي من نتائج الامتحانات وتقييماتك – القرار النهائي لك.')}</p>
        ${p.suggestions.length ? html`<div class="list">${p.suggestions.map(x => html`<div class="item" style="cursor:default"><div class="av c-amber">${ic('alert')}</div><div><div class="main-t">${x.topic}</div><div class="sub">${x.subject} · ${x.reason === 'exam' ? `${t('نتيجة')} ${pct(x.pct)}` : label(x.rating)}</div></div></div>`)}</div>` : html`<p class="muted small">${t('لا توجد موضوعات مقترحة')}</p>`}</div>
      <div class="card"><h3>${t('كل التقييمات')}</h3>${p.ratings.filter(r => ['good'].includes(r.rating)).length || p.ratings.length ? html`<div class="list">${p.ratings.map(r => ratingItem(r, true))}</div>` : html`<p class="muted small">${t('لا توجد تقييمات')}</p>`}</div>
    </div>
    <div class="card section"><h3>${t('ملاحظات المدرس والتوصيات وخطة المتابعة')}</h3>${p.notes.length ? html`<div class="list">${p.notes.map(n => html`<div class="item" style="cursor:default;align-items:flex-start">
      <div class="grow"><div class="row"><span class="badge ${n.kind === 'followup' ? 'amber' : n.kind === 'recommendation' ? 'teal' : 'gray'}">${t({ note: 'ملاحظة', recommendation: 'توصية', followup: 'متابعة' }[n.kind])}</span>${n.subject_id ? html`<span class="small muted">${subj(n.subject_id)}</span>` : ''}${n.due_date ? html`<span class="small muted">${t('حتى')} ${fdate(n.due_date)}</span>` : ''}</div>
      <div style="white-space:pre-wrap;margin-top:4px">${n.text}</div><div class="xs muted">${fdt(n.created_at)}</div></div>
      <div class="end">${n.kind === 'followup' ? html`<label class="check small"><input type="checkbox" data-done="${n.id}" ${n.done ? 'checked' : ''}> ${t('تم')}</label>` : ''}<button class="btn icon sm ghost" data-act="delNote" data-id="${n.id}">${ic('trash')}</button></div></div>`)}</div>` : html`<p class="muted small">${t('لا توجد ملاحظات')}</p>`}</div>`;

  if (tab === 'attendance') T.innerHTML = html`<div class="grid g3 collapse">${p.attendance_by_group.map(g => html`<div class="card"><h3>${g.group_name}</h3><div class="row small"><span class="badge green">${t('حاضر')} ${g.present}</span><span class="badge amber">${t('متأخر')} ${g.late}</span><span class="badge purple">${t('بعذر')} ${g.excused}</span><span class="badge red">${t('غائب')} ${g.absent}</span></div><div class="bar" style="margin-top:10px"><i style="width:${g.rate || 0}%"></i></div><div class="small muted">${t('نسبة الحضور')} ${pct(g.rate)}</div></div>`)}</div>
    <div class="card pad0 tbl-wrap section">${p.attendance.length ? html`<table class="tbl"><thead><tr><th>${t('التاريخ')}</th><th>${t('المجموعة')}</th><th>${t('الحالة')}</th><th>${t('ملاحظات')}</th></tr></thead><tbody>${p.attendance.map(a => html`<tr class="click" data-href="#/sessions/${a.session_id}"><td>${fdate(a.date, { weekday: true })}</td><td>${a.group_name}</td><td>${badge(a.status)}</td><td class="small">${a.note || ''}</td></tr>`)}</tbody></table>` : empty(t('لا يوجد سجل حضور'))}</div>`;

  if (tab === 'homework') {
    const late = p.homework.filter(h => h.overdue || h.status === 'late').length;
    T.innerHTML = html`<div class="grid g3"><div class="card stat"><div class="ic c-blue">${ic('homework')}</div><div><div class="v">${p.homework.length}</div><div class="l">${t('الواجبات المطلوبة')}</div></div></div>
      <div class="card stat"><div class="ic c-green">${ic('check')}</div><div><div class="v">${p.homework.filter(h => h.status === 'submitted').length}</div><div class="l">${t('المنجزة')}</div></div></div>
      <div class="card stat"><div class="ic c-red">${ic('alert')}</div><div><div class="v">${late}</div><div class="l">${t('المتأخرة')}</div></div></div></div>
      <div class="card pad0 tbl-wrap section">${p.homework.length ? html`<table class="tbl"><thead><tr><th>${t('الواجب')}</th><th>${t('المادة')}</th><th>${t('التسليم')}</th><th>${t('الحالة')}</th><th>${t('الدرجة')}</th></tr></thead><tbody>${p.homework.map(h => html`<tr class="click" data-href="#/homework/${h.id}"><td>${h.title}</td><td>${subj(h.subject_id)}</td><td>${fdate(h.due_date)}</td><td>${h.overdue ? badge('missing', t('متأخر')) : badge(h.status)}</td><td>${h.score ?? '—'} / ${h.max_score}</td></tr>`)}</tbody></table>` : empty(t('لا توجد واجبات'))}</div>`;
  }

  if (tab === 'finance') T.innerHTML = html`<div class="grid g4"><div class="card stat"><div class="ic c-amber">${ic('money')}</div><div><div class="v">${money(p.finance.totals.charges)}</div><div class="l">${t('إجمالي المستحق')}</div></div></div>
    <div class="card stat"><div class="ic c-teal">${ic('money')}</div><div><div class="v">${money(p.finance.totals.discounts)}</div><div class="l">${t('الخصومات')}</div></div></div>
    <div class="card stat"><div class="ic c-green">${ic('money')}</div><div><div class="v">${money(p.finance.totals.paid)}</div><div class="l">${t('المدفوع')}</div></div></div>
    <div class="card stat"><div class="ic c-red">${ic('money')}</div><div><div class="v">${money(p.finance.totals.balance)}</div><div class="l">${t('المتبقي')}</div></div></div></div>
    <div class="row section"><a class="btn" href="#/finance?pay=${id}">${ic('plus')} ${t('تسجيل دفعة')}</a><button class="btn sec" data-act="statement">${ic('print')} ${t('كشف حساب')}</button>${p.finance.totals.balance > 0 ? html`<button class="btn wa" data-act="dues">${ic('wa')} ${t('تذكير ولي الأمر')}</button>` : ''}</div>
    <div class="card pad0 tbl-wrap section">${p.finance.entries.length ? html`<table class="tbl"><thead><tr><th>${t('التاريخ')}</th><th>${t('النوع')}</th><th>${t('البيان')}</th><th>${t('مستحق')}</th><th>${t('مدفوع/خصم')}</th><th>${t('الرصيد')}</th></tr></thead>
      <tbody>${p.finance.entries.map(e => html`<tr style="${e.reversed ? 'opacity:.55;text-decoration:line-through' : ''}"><td>${fdate(e.date)}</td><td>${badge(e.type)}</td><td class="small">${e.description || ''}</td><td>${e.effect > 0 ? money(e.amount) : ''}</td><td>${e.effect < 0 ? money(e.amount) : ''}</td><td class="bold">${money(e.balance)}</td></tr>`)}</tbody></table>` : empty(t('لا توجد حركات مالية'))}</div>`;

  if (tab === 'messages') {
    const log = await get('/api/wa/log', { student_id: id });
    T.innerHTML = html`<div class="row" style="margin-bottom:12px"><button class="btn wa" data-act="msg">${ic('wa')} ${t('رسالة جديدة')}</button></div>
      <div class="card pad0 list">${log.length ? log.map(m => html`<div class="item" style="cursor:default;align-items:flex-start"><div class="grow"><div class="row"><span class="badge gray">${t(WA_LABEL[m.kind] || m.kind)}</span>${badge(m.status)}<span class="xs muted">${fdt(m.created_at)}</span></div>
        <div class="small" style="white-space:pre-wrap;margin-top:4px">${m.body}</div></div></div>`) : empty(t('لا توجد رسائل'))}</div>`;
  }

  T.addEventListener('click', e => { const tr = e.target.closest('[data-href]'); if (tr) go(tr.dataset.href); });
  T.addEventListener('change', async e => { const c = e.target.closest('[data-done]'); if (c) { await E.update('student_notes', c.dataset.done, { done: c.checked }); toast(t('تم الحفظ'), 'ok'); } });

  bindActions(root, {
    edit: async () => { const r = await studentForm(R, s); if (r) { toast(t('تم الحفظ'), 'ok'); reload(); } },
    enroll: async () => {
      const inIds = new Set(active.map(e => e.group_id));
      const r = await formModal({ title: t('تسجيل في مجموعة'), values: { start_date: todayStr() }, fields: [
        { name: 'group_id', label: t('المجموعة'), type: 'select', req: true, full: true, options: R.groupOpts(g => g.status === 'active' && !inIds.has(g.id)) },
        { name: 'start_date', label: t('تاريخ البداية'), type: 'date' }, { name: 'fee', label: t('الاشتراك (اتركه فارغًا لاستخدام اشتراك المجموعة)'), type: 'number' },
        { name: 'discount', label: t('خصم شهري ثابت'), type: 'number' }], onSubmit: d => E.create('enrollments', { ...d, student_id: id }) });
      if (r) { toast(t('تم التسجيل'), 'ok'); reload(); }
    },
    transfer: async ({ id: eid, g }) => { const { transferDialog } = await import('./groups.js'); if (await transferDialog(R, eid, R.GR.get(g))) reload(); },
    stop: async ({ id: eid }) => { if (await confirmDialog(t('إيقاف اشتراك الطالب في هذه المجموعة؟'), { details: t('يبقى سجل الطالب كاملًا ولا تُحتسب عليه اشتراكات جديدة.') })) { await post(`/api/enrollments/${eid}/stop`, {}); reload(); } },
    resume: async ({ id: eid }) => { await post(`/api/enrollments/${eid}/resume`, {}); reload(); },
    status: async ({ v }) => { if (v === 'active' || await confirmDialog(t('إيقاف الطالب؟'), { danger: false })) { await E.update('students', id, { status: v }); reload(); } },
    archive: async () => { if (await confirmDialog(t('أرشفة ملف الطالب؟'), { details: t('يُخفى الطالب من القوائم مع الاحتفاظ بكل سجله المالي والتعليمي. يمكن استعادته من الإعدادات.') })) { await E.remove('students', id); toast(t('تمت الأرشفة'), 'ok'); go('#/students'); } },
    msg: () => waSend({ kind: 'general', student_ids: [id] }),
    dues: () => waSend({ kind: 'dues', student_ids: [id] }),
    print: () => openReport('progress', { student_id: id }),
    statement: () => openReport('statement', { student_id: id }),
    rate: async () => {
      const units = await E.list('units');
      const r = await formModal({ title: t('تقييم موضوع / مهارة'), values: { date: todayStr(), subject_id: active[0]?.subject_id }, fields: [
        { name: 'subject_id', label: t('المادة'), type: 'select', req: true, options: R.subjectOpts() },
        { name: 'rating', label: t('التقييم'), type: 'select', req: true, options: ['excellent', 'very_good', 'good', 'weak', 'needs_practice'].map(k => [k, label(k)]) },
        { name: 'label', label: t('الموضوع أو المهارة'), req: true, full: true, hint: t('مثال: الوحدة الأولى، حل المسائل، فهم المفاهيم'), attrs: { list: 'unitList' } },
        { name: 'exam_id', label: t('مرتبط بامتحان (اختياري)'), type: 'select', options: p.results.map(x => [x.exam_id, x.exam_name]) }, { name: 'date', label: t('التاريخ'), type: 'date' },
        { name: 'note', label: t('ملاحظات'), type: 'textarea', full: true }],
        extra: html`<datalist id="unitList">${units.map(u => html`<option value="${u.name}">`)}<option value="${t('حل المسائل')}"><option value="${t('فهم المفاهيم')}"></datalist>`,
        onSubmit: d => E.create('skill_ratings', { ...d, student_id: id }) });
      if (r) { toast(t('تم الحفظ'), 'ok'); reload(); }
    },
    note: async ({ kind }) => {
      const r = await formModal({ title: t({ note: 'ملاحظة', recommendation: 'توصية لتحسين المستوى', followup: 'خطة متابعة' }[kind]), fields: [
        { name: 'subject_id', label: t('المادة'), type: 'select', options: R.subjectOpts() }, ...(kind === 'followup' ? [{ name: 'due_date', label: t('موعد المراجعة'), type: 'date' }] : []),
        { name: 'text', label: t('النص'), type: 'textarea', req: true, full: true }], onSubmit: d => E.create('student_notes', { ...d, kind, student_id: id }) });
      if (r) { toast(t('تم الحفظ'), 'ok'); reload(); }
    },
    delNote: async ({ id: nid }) => { if (await confirmDialog(t('حذف هذه الملاحظة؟'))) { await E.remove('student_notes', nid); reload(); } },
    delRating: async ({ id: rid }) => { if (await confirmDialog(t('حذف هذا التقييم؟'))) { await E.remove('skill_ratings', rid); reload(); } },
  });
}
const WA_LABEL = { exam: 'نتيجة امتحان', absence: 'غياب', late: 'تأخير', homework: 'واجب', weak: 'ضعف مستوى', excellent: 'تفوق', dues: 'اشتراك', general: 'عامة' };
const ratingItem = (r, del) => html`<div class="item" style="cursor:default"><div class="grow"><div class="main-t">${r.label}</div><div class="sub">${r.subject_name}${r.date ? ' · ' + fdate(r.date) : ''}${r.note ? ' · ' + r.note : ''}</div></div><span class="pill-rating r-${r.rating}">${label(r.rating)}</span>${del ? html`<button class="btn icon sm ghost" data-act="delRating" data-id="${r.id}">${ic('trash')}</button>` : ''}</div>`;
const avgOf = a => { const x = a.filter(v => v !== null && v !== undefined); return x.length ? x.reduce((p, c) => p + c, 0) / x.length : null; };
function setTitleSafe(s) { import('../app.js').then(m => m.setTitle(s)); }
