import { t } from '../i18n.js';
import { html, ic, num, money, pct, fdate, ftime, fdt, badge, empty, todayStr } from '../ui.js';
import { get } from '../api.js';
import { state } from '../store.js';
import { head, chart, cssVar, pctBadge } from './common.js';

const ACT = { create: 'إضافة', update: 'تعديل', archive: 'أرشفة', delete: 'حذف', restore: 'استعادة', payment: 'دفعة', discount: 'خصم', charge: 'مستحق', reverse: 'إلغاء قيد', attendance: 'تسجيل حضور', grades: 'رصد درجات', transfer: 'نقل طالب', login: 'تسجيل دخول', generate: 'توليد حصص', export: 'تصدير', import: 'استيراد', stop: 'إيقاف اشتراك', resume: 'استئناف اشتراك', fee_change: 'تغيير اشتراك', register: 'إنشاء الحساب', preset: 'إعداد الصفوف', password_changed: 'تغيير كلمة المرور' };
const ENT = { students: 'طالب', groups: 'مجموعة', enrollments: 'اشتراك', exams: 'امتحان', sessions: 'حصة', grades: 'صف', stages: 'مرحلة', subjects: 'مادة', homework: 'واجب', private_lessons: 'درس فردي', ledger: 'قيد مالي', units: 'وحدة', lessons: 'درس' };

export async function render(root) {
  const d = await get('/api/dashboard');
  const c = d.counts;
  const stat = (v, l, i, cls, href) => html`<a class="card stat" href="${href || '#/'}" style="color:inherit"><div class="ic ${cls}">${ic(i)}</div><div><div class="v">${v}</div><div class="l">${l}</div></div></a>`;
  const today = d.sessions.filter(s => s.date === d.today);
  const upcoming = d.sessions.filter(s => s.date !== d.today).slice(0, 6);
  const hour = new Date().getHours();
  root.innerHTML = html`
    ${head(t('الرئيسية'), html`<a class="btn sec" href="#/attendance">${ic('attendance')} ${t('سجّل الحضور')}</a><a class="btn" href="#/students?new=1">${ic('plus')} ${t('طالب جديد')}</a>`,
      `${hour < 12 ? t('صباح الخير') : t('مساء الخير')}، ${state.me.name} · ${fdate(d.today, { weekday: true })}`)}
    ${c.grades === 0 ? html`<div class="banner info" style="margin-bottom:12px">${ic('grades')} ${t('ابدأ بإعداد المراحل والصفوف والمواد ثم أنشئ مجموعاتك.')} <a class="btn sm" href="#/settings/setup">${t('ابدأ الإعداد')}</a></div>` : ''}
    <div class="grid g4">
      ${stat(num(c.students), t('إجمالي الطلاب'), 'students', 'c-blue', '#/students')}
      ${stat(num(c.active_students), t('الطلاب النشطون'), 'check', 'c-green', '#/students?status=active')}
      ${stat(num(c.groups), t('المجموعات'), 'groups', 'c-teal', '#/groups')}
      ${stat(`${num(c.grades)} / ${num(c.subjects)}`, t('الصفوف / المواد'), 'grades', 'c-purple', '#/grades')}
      ${stat(num(c.sessions_today), t('حصص اليوم'), 'calendar', 'c-blue', '#/schedule')}
      ${stat(num(c.absent_today), t('غياب اليوم'), 'alert', 'c-red', '#/attendance')}
      ${stat(money(d.finance.collected), t('تحصيل هذا الشهر'), 'money', 'c-green', '#/finance')}
      ${stat(money(d.finance.outstanding), `${t('مستحقات')} (${num(d.finance.dues_count)})`, 'money', 'c-amber', '#/finance')}
    </div>
    <div class="grid g2 collapse section">
      <div class="card"><div class="card-head"><h3>${t('حصص اليوم')}</h3><a class="small" href="#/schedule">${t('الجدول')}</a></div>
        ${today.length || d.private_lessons.some(p => p.date === d.today) ? html`<div class="list">${today.map(s => html`<a class="item" href="#/sessions/${s.id}" style="color:inherit">
          <div class="av">${ic('clock')}</div><div><div class="main-t">${s.group_name}</div><div class="sub">${s.subject_name} · ${s.grade_name} · ${ftime(s.start_time)}–${ftime(s.end_time)}${s.place ? ' · ' + s.place : ''}</div></div>
          <div class="end">${badge(s.status)}<span class="xs muted">${num(s.students)} ${t('طالب')}</span></div></a>`)}
          ${d.private_lessons.filter(p => p.date === d.today).map(p => html`<a class="item" href="#/private" style="color:inherit"><div class="av c-purple">${ic('private')}</div><div><div class="main-t">${p.student_name}</div><div class="sub">${t('درس فردي')} · ${p.subject_name} · ${ftime(p.start_time)}</div></div><div class="end">${badge(p.attendance === 'present' ? 'done' : 'scheduled')}</div></a>`)}</div>`
        : empty(t('لا توجد حصص اليوم'), 'calendar')}
      </div>
      <div class="card"><div class="card-head"><h3>${t('الحصص القادمة')}</h3></div>
        ${upcoming.length ? html`<div class="list">${upcoming.map(s => html`<a class="item" href="#/sessions/${s.id}" style="color:inherit"><div><div class="main-t">${s.group_name}</div><div class="sub">${fdate(s.date, { weekday: true, year: false })} · ${ftime(s.start_time)}</div></div><div class="end">${badge(s.status)}</div></a>`)}</div>` : empty(t('لا توجد حصص قادمة خلال أسبوع'), 'calendar')}
      </div>
    </div>
    <div class="grid g3 collapse section">
      <div class="card"><div class="card-head"><h3>${t('التحصيل الشهري')}</h3></div><div class="chart-box"><canvas id="ch1"></canvas></div></div>
      <div class="card"><div class="card-head"><h3>${t('نسبة الحضور الأسبوعية')}</h3></div><div class="chart-box"><canvas id="ch2"></canvas></div></div>
      <div class="card"><div class="card-head"><h3>${t('متوسط النتائج حسب المجموعة')}</h3><span class="badge">${pct(d.avg_pct)}</span></div><div class="chart-box">${d.charts.groups_avg.length ? html`<canvas id="ch3"></canvas>` : empty(t('لا توجد نتائج بعد'), 'exams')}</div></div>
    </div>
    <div class="grid g3 collapse section">
      <div class="card"><div class="card-head"><h3>${t('الامتحانات القادمة')}</h3><a class="small" href="#/exams">${t('الكل')}</a></div>
        ${d.upcoming_exams.length ? html`<div class="list">${d.upcoming_exams.map(e => html`<a class="item" href="#/exams/${e.id}" style="color:inherit"><div><div class="main-t">${e.name}</div><div class="sub">${e.subject_name}${e.group_name ? ' · ' + e.group_name : ''}</div></div><div class="end"><span class="small bold">${fdate(e.date, { year: false })}</span></div></a>`)}</div>` : empty(t('لا توجد امتحانات قادمة'), 'exams')}</div>
      <div class="card"><div class="card-head"><h3>${t('طلاب انخفض مستواهم')}</h3></div>
        ${d.declines.length ? html`<div class="list">${d.declines.slice(0, 8).map(x => html`<a class="item" href="#/students/${x.student_id}" style="color:inherit"><div class="av c-red">${ic('trendDown')}</div><div><div class="main-t">${x.name}</div><div class="sub">${x.subject} · ${t('آخر نتيجة')} ${pct(x.last_pct)} (${t('كان')} ${pct(x.prev_avg)})</div></div></a>`)}</div>` : empty(t('لا يوجد تراجع ملحوظ'), 'check')}</div>
      <div class="card"><div class="card-head"><h3>${t('طلاب يحتاجون متابعة')}</h3></div>
        ${d.followup.length ? html`<div class="list">${d.followup.slice(0, 8).map(s => html`<a class="item" href="#/students/${s.student_id}" style="color:inherit"><div class="av c-amber">${ic('alert')}</div><div><div class="main-t">${s.name}</div><div class="sub">${s.reasons.map(r => r.kind === 'absence' ? `${t('غياب')} ${pct(r.rate)}` : r.kind === 'decline' ? `${t('تراجع في')} ${r.subject}` : r.kind === 'fail' ? `${t('رسوب في')} ${r.exam}` : t('خطة متابعة مفتوحة')).join(' · ')}</div></div></a>`)}</div>` : empty(t('لا يوجد'), 'check')}</div>
    </div>
    <div class="card section"><div class="card-head"><h3>${t('آخر الأنشطة')}</h3></div>
      ${d.activity.length ? html`<div class="list">${d.activity.map(a => html`<div class="item" style="cursor:default"><div><div class="main-t small">${t(ACT[a.action] || a.action)} ${a.entity ? t(ENT[a.entity] || '') : ''} ${a.summary ? html`<span class="muted">· ${a.summary}</span>` : ''}</div><div class="sub">${fdt(a.at)}</div></div></div>`)}</div>` : empty(t('لا توجد أنشطة بعد'))}</div>`;

  const blue = cssVar('--primary'), teal = cssVar('--teal');
  chart(root.querySelector('#ch1'), { type: 'bar', data: { labels: d.charts.collection.map(x => x.period), datasets: [{ data: d.charts.collection.map(x => x.value), backgroundColor: blue, borderRadius: 8 }] } });
  chart(root.querySelector('#ch2'), { type: 'line', data: { labels: d.charts.attendance.map(x => fdate(x.to, { year: false })), datasets: [{ data: d.charts.attendance.map(x => x.rate), borderColor: teal, backgroundColor: teal + '33', fill: true, tension: .35, spanGaps: true }] }, options: { scales: { y: { min: 0, max: 100 } } } });
  if (d.charts.groups_avg.length) chart(root.querySelector('#ch3'), { type: 'bar', data: { labels: d.charts.groups_avg.map(x => x.name), datasets: [{ data: d.charts.groups_avg.map(x => x.avg), backgroundColor: teal, borderRadius: 8 }] }, options: { indexAxis: 'y', scales: { x: { min: 0, max: 100 } } } });
}
