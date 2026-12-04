import { t } from '../i18n.js';
import { html, ic, formModal, bindActions, todayStr, addDays, weekStart } from '../ui.js';
import { E } from '../api.js';
import { refs } from '../store.js';
import { head, openReport } from './common.js';

export async function render(root) {
  const R = await refs();
  const [students, exams] = await Promise.all([E.list('students'), E.list('exams')]);
  const S = students.map(s => [s.id, `${s.name} (${s.code})`]);
  const td = todayStr();
  const REPS = [
    ['students', 'كشف بيانات الطلاب', 'students', [{ name: 'grade_id', label: t('الصف'), type: 'select', options: R.gradeOpts() }, { name: 'status', label: t('الحالة'), type: 'select', options: [['active', t('نشط')], ['stopped', t('متوقف')]] }]],
    ['group_students', 'كشف طلاب مجموعة', 'groups', [{ name: 'group_id', label: t('المجموعة'), type: 'select', req: true, full: true, options: R.groupOpts() }]],
    ['attendance', 'تقرير الحضور والغياب', 'attendance', [{ name: 'group_id', label: t('المجموعة'), type: 'select', options: R.groupOpts() }, { name: 'student_id', label: t('الطالب'), type: 'select', options: S }, { name: 'from', label: t('من'), type: 'date', req: true }, { name: 'to', label: t('إلى'), type: 'date', req: true }], { from: td.slice(0, 8) + '01', to: td }],
    ['exam', 'تقرير درجات امتحان', 'exams', [{ name: 'exam_id', label: t('الامتحان'), type: 'select', req: true, full: true, options: exams.map(e => [e.id, `${e.name} – ${e.date}`]) }]],
    ['progress', 'تقرير تطور الطالب', 'reports', [{ name: 'student_id', label: t('الطالب'), type: 'select', req: true, full: true, options: S }, { name: 'subject_id', label: t('المادة'), type: 'select', options: R.subjectOpts() }]],
    ['strengths', 'تقرير نقاط القوة والضعف', 'star', [{ name: 'student_id', label: t('الطالب'), type: 'select', req: true, full: true, options: S }]],
    ['homework', 'تقرير الواجبات', 'homework', [{ name: 'group_id', label: t('المجموعة'), type: 'select', options: R.groupOpts() }, { name: 'from', label: t('من'), type: 'date' }, { name: 'to', label: t('إلى'), type: 'date' }]],
    ['schedule', 'تقرير جدول الحصص', 'calendar', [{ name: 'from', label: t('من'), type: 'date', req: true }, { name: 'to', label: t('إلى'), type: 'date', req: true }], { from: weekStart(td), to: addDays(weekStart(td), 6) }],
    ['plan', 'تقرير الخطة الأسبوعية', 'plan', [{ name: 'week_start', label: t('أي يوم في الأسبوع'), type: 'date', req: true }], { week_start: td }],
    ['collection', 'تقرير التحصيل المالي', 'money', [{ name: 'period', label: t('الشهر'), type: 'month', req: true }], { period: td.slice(0, 7) }],
    ['statement', 'كشف حساب طالب', 'money', [{ name: 'student_id', label: t('الطالب'), type: 'select', req: true, full: true, options: S }]],
    ['group_perf', 'تقرير أداء المجموعة', 'reports', [{ name: 'group_id', label: t('المجموعة'), type: 'select', req: true, full: true, options: R.groupOpts() }]],
  ];
  root.innerHTML = html`${head(t('التقارير'), '', t('كل التقارير بالعربية وقابلة للطباعة والحفظ PDF والتصدير إلى Excel.'))}
    <div class="grid g3 collapse">${REPS.map(([k, l, i], idx) => html`<button class="card" style="text-align:start;cursor:pointer" data-act="open" data-i="${idx}"><div class="row"><div class="stat"><div class="ic c-blue">${ic(i)}</div></div><b>${t(l)}</b></div></button>`)}</div>`;
  bindActions(root, {
    open: async ({ i }) => {
      const [k, l, , fields, defaults] = REPS[Number(i)];
      const p = await formModal({ title: t(l), fields, values: defaults || {}, submitText: t('عرض التقرير') });
      if (!p) return;
      if (k === 'plan') p.week_start = weekStart(p.week_start);
      openReport(k, Object.fromEntries(Object.entries(p).filter(([, v]) => v !== null && v !== '')));
    },
  });
}
