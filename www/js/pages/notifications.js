import { t } from '../i18n.js';
import { html, ic, formModal, toast, bindActions, empty, fdate, ftime, money, pct, todayStr, confirmDialog } from '../ui.js';
import { E, get, post } from '../api.js';
import { head } from './common.js';
import { refreshBadges, reload, go } from '../app.js';

const KIND = { sessions: ['حصة قادمة', 'calendar', 'c-blue'], private: ['درس فردي قادم', 'private', 'c-purple'], exams: ['امتحان قادم', 'exams', 'c-purple'], homework: ['واجبات متأخرة', 'homework', 'c-amber'],
  absence: ['كثير الغياب', 'alert', 'c-red'], decline: ['تراجع المستوى', 'trendDown', 'c-red'], dues: ['اشتراك مستحق', 'money', 'c-amber'], tasks: ['مهمة', 'task', 'c-teal'] };

export async function render(root) {
  const [list, tasks, upcoming] = await Promise.all([get('/api/notifications'), E.list('tasks'), get('/api/reminders/upcoming')]);
  const detail = n => {
    switch (n.kind) {
      case 'sessions': case 'private': return `${fdate(n.date, { weekday: true, year: false })} · ${ftime(n.time)}`;
      case 'exams': return fdate(n.date, { weekday: true });
      case 'homework': return `${n.count} ${t('طالب لم يسلّم')} · ${t('كان موعده')} ${fdate(n.date, { year: false })}`;
      case 'absence': return `${t('نسبة الغياب')} ${pct(n.rate)} ${t('خلال 30 يومًا')}`;
      case 'decline': return `${n.subject} · ${t('تراجع')} ${pct(n.drop)}`;
      case 'dues': return `${t('متأخر في السداد')} · ${money(n.amount)}`;
      case 'tasks': return fdate(n.date);
      default: return '';
    }
  };
  const unread = list.filter(n => !n.read);
  root.innerHTML = html`${head(t('الإشعارات'), html`${unread.length ? html`<button class="btn sec" data-act="readAll">${ic('check')} ${t('تعليم الكل كمقروء')}</button>` : ''}<a class="btn sec" href="#/settings/reminders">${ic('settings')} ${t('إعدادات التنبيهات')}</a>`)}
    <div class="grid g2 collapse">
      <div class="card pad0"><div class="card-head" style="padding:14px 14px 0"><h3>${t('مركز الإشعارات')}</h3></div>
        ${list.length ? html`<div class="list">${list.map(n => { const k = KIND[n.kind] || ['', 'bell', 'c-blue']; return html`<a class="item" href="${n.link}" data-key="${n.key}" style="color:inherit;${n.read ? 'opacity:.6' : ''}">
          <div class="av ${k[2]}">${ic(k[1])}</div><div class="grow"><div class="main-t">${n.title}</div><div class="sub">${t(k[0])} · ${detail(n)}</div></div>${n.read ? '' : html`<span class="badge red">${t('جديد')}</span>`}</a>`; })}</div>` : empty(t('لا توجد إشعارات'), 'bell')}</div>
      <div class="stack">
        <div class="card"><div class="card-head"><h3>${ic('clock')} ${t('تذكير بمواعيد الحصص والدروس')}</h3></div>
          ${upcoming.filter(e => e.start).length ? html`<div class="list">${upcoming.filter(e => e.start).slice(0, 8).map(e => html`<a class="item" href="${e.link}" style="color:inherit"><div class="av ${e.kind === 'private' ? 'c-purple' : 'c-blue'}">${ic(e.kind === 'private' ? 'private' : 'calendar')}</div><div class="grow"><div class="main-t">${e.title}</div><div class="sub">${e.date === todayStr() ? t('اليوم') : fdate(e.date, { weekday: true, year: false })} · ${ftime(e.start)}${e.place ? ' · ' + e.place : ''}</div></div></a>`)}</div>` : html`<p class="muted small">${t('لا توجد حصص خلال اليومين القادمين')}</p>`}
          <a class="btn sm sec" href="#/settings/reminders" style="margin-top:8px">${ic('bell')} ${t('تفعيل التنبيه على الهاتف')}</a></div>
        <div class="card"><div class="card-head"><h3>${t('مهامي')}</h3><button class="btn sm" data-act="addTask">${ic('plus')} ${t('مهمة')}</button></div>
          ${tasks.length ? html`<div class="list">${tasks.map(x => html`<div class="item" style="cursor:default"><input type="checkbox" data-task="${x.id}" ${x.done ? 'checked' : ''} style="width:20px;height:20px">
            <div class="grow" style="${x.done ? 'text-decoration:line-through;opacity:.6' : ''}"><div class="main-t">${x.title}</div>${x.due_date ? html`<div class="sub" style="color:${!x.done && x.due_date < todayStr() ? 'var(--red)' : ''}">${fdate(x.due_date)}</div>` : ''}</div>
            <button class="btn icon sm ghost" data-act="delTask" data-id="${x.id}">${ic('trash')}</button></div>`)}</div>` : html`<p class="muted small">${t('أضف مهامك الشخصية لتظهر في الإشعارات عند موعدها')}</p>`}</div></div></div>`;
  root.addEventListener('click', e => { const a = e.target.closest('[data-key]'); if (a) post('/api/notifications/read', { keys: [a.dataset.key] }).then(refreshBadges).catch(() => {}); });
  root.addEventListener('change', async e => { const c = e.target.closest('[data-task]'); if (c) { await E.update('tasks', c.dataset.task, { done: c.checked }); reload(); } });
  bindActions(root, {
    readAll: async () => { await post('/api/notifications/read', { keys: unread.map(n => n.key) }); refreshBadges(); reload(); },
    addTask: async () => { if (await formModal({ title: t('مهمة جديدة'), fields: [{ name: 'title', label: t('المهمة'), req: true, full: true }, { name: 'due_date', label: t('الموعد'), type: 'date' }, { name: 'notes', label: t('ملاحظات'), type: 'textarea', full: true }], onSubmit: d => E.create('tasks', d) })) reload(); },
    delTask: async ({ id }) => { if (await confirmDialog(t('حذف المهمة؟'))) { await E.remove('tasks', id); reload(); } },
  });
}
