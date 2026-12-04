import { t } from '../i18n.js';
import { html, ic, empty, fdate, ftime, money, $ } from '../ui.js';
import { get } from '../api.js';
import { head } from './common.js';

export async function render(root, params, q) {
  root.innerHTML = html`${head(t('بحث'))}<div class="search" style="margin-bottom:14px">${ic('search')}<input class="input" id="q" value="${q.get('q') || ''}" placeholder="${t('ابحث عن طالب، مجموعة، صف، مادة، امتحان، حصة أو دفعة…')}" autofocus></div><div id="res"></div>`;
  let tm;
  const run = async () => {
    const v = $('#q', root).value.trim();
    history.replaceState(null, '', `#/search?q=${encodeURIComponent(v)}`);
    if (!v) { $('#res', root).innerHTML = ''; return; }
    const r = await get('/api/search', { q: v });
    const sec = (title, items, row) => items?.length ? html`<div class="card pad0" style="margin-bottom:12px"><div class="card-head" style="padding:12px 14px 0"><h3>${title}</h3></div><div class="list">${items.map(row)}</div></div>` : '';
    const a = (href, main, sub) => html`<a class="item" href="${href}" style="color:inherit"><div class="grow"><div class="main-t">${main}</div>${sub ? html`<div class="sub">${sub}</div>` : ''}</div></a>`;
    const out = html`${sec(t('الطلاب'), r.students, s => a(`#/students/${s.id}`, s.name, `${s.code}${s.phone ? ' · ' + s.phone : ''}`))}
      ${sec(t('المجموعات'), r.groups, g => a(`#/groups/${g.id}`, g.name, g.code))}${sec(t('الصفوف'), r.grades, g => a(`#/groups?grade_id=${g.id}`, g.name))}
      ${sec(t('المواد'), r.subjects, s => a(`#/groups?subject_id=${s.id}`, s.name))}${sec(t('الامتحانات'), r.exams, e => a(`#/exams/${e.id}`, e.name, fdate(e.date)))}
      ${sec(t('الحصص'), r.sessions, s => a(`#/sessions/${s.id}`, s.group_name, `${fdate(s.date)} · ${ftime(s.start_time)}${s.title ? ' · ' + s.title : ''}`))}
      ${sec(t('المدفوعات'), r.payments, p => a(`#/students/${p.student_id}/finance`, `${p.student_name} – ${money(p.amount)}`, fdate(p.date)))}`;
    $('#res', root).innerHTML = String(out).trim() ? out : html`<div class="card">${empty(t('لا توجد نتائج'))}</div>`;
  };
  $('#q', root).oninput = () => { clearTimeout(tm); tm = setTimeout(run, 250); };
  if (q.get('q')) run();
}
