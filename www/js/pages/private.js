import { t } from '../i18n.js';
import { html, ic, formModal, confirmDialog, toast, bindActions, empty, badge, label, fdate, ftime, todayStr, addDays, $, money, num } from '../ui.js';
import { E, get } from '../api.js';
import { refs } from '../store.js';
import { head } from './common.js';
import { go } from '../app.js';

const ATT = [['scheduled', 'مجدولة'], ['present', 'حضر'], ['absent', 'غاب'], ['cancelled', 'ملغاة']];

export async function render(root) {
  const R = await refs();
  const students = await E.list('students');
  const SN = new Map(students.map(s => [s.id, s]));
  let range = 'upcoming';
  root.innerHTML = html`${head(t('الدروس الفردية'), html`<button class="btn" data-act="add">${ic('plus')} ${t('درس فردي')}</button>`, t('تظهر في جدول الحصص العام ولا تختلط بالمجموعات. تُحتسب رسوم الدرس على الطالب عند تسجيل حضوره.'))}
    <div class="chips" style="margin-bottom:12px">${[['upcoming', 'القادمة'], ['past', 'السابقة'], ['all', 'الكل']].map(([k, l]) => html`<button class="chip" data-act="range" data-v="${k}">${t(l)}</button>`)}</div><div id="list"></div>`;
  const draw = async () => {
    root.querySelectorAll('[data-act=range]').forEach(b => b.classList.toggle('on', b.dataset.v === range));
    const td = todayStr();
    const q = range === 'upcoming' ? { from: td } : range === 'past' ? { to: addDays(td, -1) } : {};
    const rows = (await E.list('private_lessons', q)).sort((a, b) => range === 'upcoming' ? (a.date + a.start_time).localeCompare(b.date + b.start_time) : 0);
    const bal = new Map();
    for (const sid of new Set(rows.map(r => r.student_id))) bal.set(sid, (await get(`/api/finance/statement/${sid}`)).totals.balance);
    $('#list', root).innerHTML = rows.length ? html`<div class="card pad0 tbl-wrap"><table class="tbl"><thead><tr><th>${t('التاريخ')}</th><th>${t('الطالب')}</th><th>${t('المادة')}</th><th>${t('المدة')}</th><th>${t('السعر')}</th><th>${t('الحضور')}</th><th>${t('رصيد الطالب')}</th><th></th></tr></thead>
      <tbody>${rows.map(p => html`<tr><td class="nowrap">${fdate(p.date, { year: false, weekday: true })}<div class="xs muted">${ftime(p.start_time)}</div></td><td><a href="#/students/${p.student_id}">${SN.get(p.student_id)?.name || '—'}</a></td>
        <td>${R.subjectName(p.subject_id)}<div class="xs muted">${R.gradeName(p.grade_id)}</div></td><td>${num(p.duration_min)} ${t('دقيقة')}</td><td>${money(p.price)}</td>
        <td><select class="input att" data-id="${p.id}" data-v="${p.version}" style="min-height:36px;min-width:110px">${ATT.map(([k, l]) => html`<option value="${k}" ${p.attendance === k ? 'selected' : ''}>${t(l)}</option>`)}</select></td>
        <td style="color:${(bal.get(p.student_id) || 0) > 0 ? 'var(--red)' : 'var(--green)'}" class="bold">${money(bal.get(p.student_id) || 0)}</td>
        <td class="nowrap"><a class="btn sm sec" href="#/finance?pay=${p.student_id}&pl=${p.id}">${t('دفع')}</a> <button class="btn icon sm ghost" data-act="edit" data-id="${p.id}">${ic('edit')}</button><button class="btn icon sm ghost" data-act="del" data-id="${p.id}">${ic('trash')}</button></td></tr>
        ${p.notes ? html`<tr><td colspan="8" class="small muted" style="border-top:0;padding-top:0">${p.notes}</td></tr>` : ''}`)}</tbody></table></div>` : html`<div class="card">${empty(t('لا توجد دروس فردية'), 'private')}</div>`;
    root.querySelectorAll('.att').forEach(s => s.onchange = async () => { const r = await E.update('private_lessons', s.dataset.id, { attendance: s.value }); toast(r._queued ? t('تم الحفظ على الجهاز – سيُزامن عند عودة الاتصال') : t('تم الحفظ'), 'ok'); draw(); });
    root._rows = rows;
  };
  const form = (v = {}) => formModal({ title: v.id ? t('تعديل الدرس الفردي') : t('درس فردي جديد'), wide: true, values: { date: todayStr(), start_time: '18:00', duration_min: 60, attendance: 'scheduled', ...v },
    fields: [
      { name: 'student_id', label: t('الطالب'), type: 'select', req: true, full: true, options: students.filter(s => s.status === 'active' || s.id === v.student_id).map(s => [s.id, `${s.name} (${s.code})`]) },
      { name: 'subject_id', label: t('المادة'), type: 'select', req: true, options: R.subjectOpts() }, { name: 'grade_id', label: t('الصف'), type: 'select', options: R.gradeOpts() },
      { name: 'date', label: t('تاريخ الحصة'), type: 'date', req: true }, { name: 'start_time', label: t('وقت الحصة'), type: 'time', req: true },
      { name: 'duration_min', label: t('المدة بالدقائق'), type: 'number', req: true }, { name: 'price', label: t('السعر'), type: 'number', req: true },
      { name: 'place', label: t('المكان') }, { name: 'attendance', label: t('حالة الحضور'), type: 'select', placeholder: false, options: ATT.map(([k, l]) => [k, t(l)]) },
      { name: 'notes', label: t('ملاحظات'), type: 'textarea', full: true }],
    onMount: m => { const s = m.$('[name=student_id]'); s.onchange = () => { const st = SN.get(s.value); if (st?.grade_id) m.$('[name=grade_id]').value = st.grade_id; }; },
    onSubmit: async d => {
      const r = v.id ? await E.update('private_lessons', v.id, { ...d, version: v.version }) : await E.create('private_lessons', d);
      if (r._conflicts?.length) toast(t('تنبيه: يوجد تعارض مع حصة أخرى في نفس الوقت'), 'warn'); else toast(t('تم الحفظ'), 'ok');
      return r;
    } });
  await draw();
  bindActions(root, {
    range: ({ v }) => { range = v; draw(); },
    add: async () => { if (await form()) draw(); },
    edit: async ({ id }) => { if (await form(root._rows.find(r => r.id === id))) draw(); },
    del: async ({ id }) => { if (await confirmDialog(t('حذف الدرس الفردي؟'), { details: t('يُنقل إلى الأرشيف، وإن كانت له رسوم تُلغى بقيد عكسي.') })) { await E.remove('private_lessons', id); draw(); } },
  });
}
