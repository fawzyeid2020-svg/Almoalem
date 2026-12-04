import { t } from '../i18n.js';
import { html, ic, formModal, confirmDialog, toast, bindActions, empty, badge, label, fdate, todayStr, $, $$, num, pct, modal } from '../ui.js';
import { E, get, post } from '../api.js';
import { refs } from '../store.js';
import { head, openReport, waSend, pctBadge, chart, cssVar } from './common.js';
import { go, reload } from '../app.js';

const TYPES = ['weekly', 'monthly', 'quiz', 'comprehensive'];

async function examForm(R, v = {}) {
  const [units, lessons] = await Promise.all([E.list('units'), E.list('lessons')]);
  return formModal({ title: v.id ? t('تعديل الامتحان') : t('امتحان جديد'), wide: true, values: { date: todayStr(), max_score: 100, pass_score: 50, type: 'monthly', ...v },
    fields: [
      { name: 'name', label: t('اسم الامتحان'), req: true, full: true },
      { name: 'group_id', label: t('المجموعة'), type: 'select', options: R.groupOpts(), hint: t('اختر المجموعة لملء المادة والصف تلقائيًا، أو اتركها فارغة لامتحان لكل طلاب الصف') },
      { name: 'type', label: t('نوع الامتحان'), type: 'select', placeholder: false, options: TYPES.map(x => [x, label(x)]) },
      { name: 'subject_id', label: t('المادة'), type: 'select', req: true, options: R.subjectOpts() }, { name: 'grade_id', label: t('الصف'), type: 'select', req: true, options: R.gradeOpts() },
      { name: 'unit_id', label: t('الوحدة'), type: 'select', options: units.map(u => [u.id, u.name]) }, { name: 'lesson_id', label: t('الدرس'), type: 'select', options: lessons.map(l => [l.id, l.name]) },
      { name: 'date', label: t('تاريخ الامتحان'), type: 'date', req: true }, { name: 'max_score', label: t('الدرجة النهائية'), type: 'number', req: true }, { name: 'pass_score', label: t('درجة النجاح'), type: 'number', req: true },
      { name: 'notes', label: t('ملاحظات'), type: 'textarea', full: true }],
    onMount: m => {
      const fill = () => {
        const g = R.GR.get(m.$('[name=group_id]').value); if (g) { m.$('[name=subject_id]').value = g.subject_id; m.$('[name=grade_id]').value = g.grade_id; }
        const s = m.$('[name=subject_id]').value, gr = m.$('[name=grade_id]').value;
        const us = units.filter(u => (!s || u.subject_id === s) && (!gr || u.grade_id === gr));
        const cur = m.$('[name=unit_id]').value;
        m.$('[name=unit_id]').innerHTML = `<option value="">${t('— اختر —')}</option>` + us.map(u => `<option value="${u.id}" ${u.id === cur ? 'selected' : ''}>${u.name.replace(/</g, '&lt;')}</option>`).join('');
      };
      const fillLessons = () => { const u = m.$('[name=unit_id]').value; const cur = m.$('[name=lesson_id]').value; m.$('[name=lesson_id]').innerHTML = `<option value="">${t('— اختر —')}</option>` + lessons.filter(l => !u || l.unit_id === u).map(l => `<option value="${l.id}" ${l.id === cur ? 'selected' : ''}>${l.name.replace(/</g, '&lt;')}</option>`).join(''); };
      ['group_id', 'subject_id', 'grade_id'].forEach(n => m.$(`[name=${n}]`).addEventListener('change', () => { fill(); fillLessons(); }));
      m.$('[name=unit_id]').addEventListener('change', fillLessons);
      if (v.group_id && !v.id) fill();
    },
    onSubmit: d => {
      if (d.pass_score > d.max_score) { toast(t('درجة النجاح أكبر من الدرجة النهائية'), 'err'); return false; }
      return v.id ? E.update('exams', v.id, { ...d, version: v.version }) : E.create('exams', d);
    } });
}

export async function render(root, params, q) {
  if (params[0]) return detail(root, params[0]);
  const R = await refs();
  const exams = await E.list('exams');
  const f = { q: '', subject_id: '', group_id: q.get('group_id') || '', type: '' };
  root.innerHTML = html`${head(t('الامتحانات والتقييمات'), html`<button class="btn sec" data-act="compare">${ic('reports')} ${t('مقارنة امتحانات')}</button><button class="btn" data-act="add">${ic('plus')} ${t('امتحان جديد')}</button>`)}
    <div class="filters"><div class="search">${ic('search')}<input class="input" id="q" placeholder="${t('بحث باسم الامتحان')}"></div>
      <select class="input" id="fs"><option value="">${t('كل المواد')}</option>${R.subjectOpts().map(([v, l]) => html`<option value="${v}">${l}</option>`)}</select>
      <select class="input" id="fg"><option value="">${t('كل المجموعات')}</option>${R.groupOpts().map(([v, l]) => html`<option value="${v}" ${v === f.group_id ? 'selected' : ''}>${l}</option>`)}</select>
      <select class="input" id="ft"><option value="">${t('كل الأنواع')}</option>${TYPES.map(x => html`<option value="${x}">${label(x)}</option>`)}</select></div><div id="list"></div>`;
  const draw = () => {
    const rows = exams.filter(e => (!f.subject_id || e.subject_id === f.subject_id) && (!f.group_id || e.group_id === f.group_id) && (!f.type || e.type === f.type) && (!f.q || e.name.includes(f.q)));
    $('#list', root).innerHTML = rows.length ? html`<div class="card pad0 list">${rows.map(e => html`<a class="item" href="#/exams/${e.id}" style="color:inherit"><div class="av c-purple">${ic('exams')}</div>
      <div class="grow"><div class="main-t">${e.name}</div><div class="sub">${R.subjectName(e.subject_id)} · ${e.group_id ? R.groupName(e.group_id) : R.gradeName(e.grade_id)} · ${t('من')} ${num(e.max_score)}</div></div>
      <div class="end"><span class="small bold">${fdate(e.date)}</span>${badge(e.type)}${e.date >= todayStr() ? html`<span class="badge amber">${t('قادم')}</span>` : ''}</div></a>`)}</div>` : html`<div class="card">${empty(t('لا توجد امتحانات'), 'exams')}</div>`;
  };
  draw();
  $('#q', root).oninput = e => { f.q = e.target.value; draw(); };
  $('#fs', root).onchange = e => { f.subject_id = e.target.value; draw(); };
  $('#fg', root).onchange = e => { f.group_id = e.target.value; draw(); };
  $('#ft', root).onchange = e => { f.type = e.target.value; draw(); };
  const add = async () => { const g = R.GR.get(q.get('group_id')); const e = await examForm(R, g ? { group_id: g.id } : {}); if (e) { toast(t('تم إنشاء الامتحان'), 'ok'); go(e._queued ? '#/exams' : `#/exams/${e.id}`); } };
  bindActions(root, {
    add,
    compare: () => {
      const m = modal({ title: t('مقارنة نتائج الامتحانات'), wide: true, body: html`<p class="small muted">${t('اختر امتحانين أو أكثر')}</p><div class="card pad0 list" style="max-height:40vh;overflow:auto">${exams.map(e => html`<label class="item"><input type="checkbox" value="${e.id}" style="width:20px;height:20px"><div><div class="main-t">${e.name}</div><div class="sub">${fdate(e.date)} · ${e.group_id ? R.groupName(e.group_id) : R.gradeName(e.grade_id)}</div></div></label>`)}</div><div id="cmp" class="section"></div>`,
        foot: html`<button class="btn sec" data-close>${t('إغلاق')}</button><button class="btn" data-go>${t('قارن')}</button>` });
      m.$('[data-go]').onclick = async () => {
        const ids = m.$$('input:checked').map(x => x.value); if (ids.length < 2) return toast(t('اختر امتحانين أو أكثر'), 'err');
        const c = await get('/api/exams/compare', { ids: ids.join(',') });
        m.$('#cmp').innerHTML = html`<div class="chart-box"><canvas id="cc"></canvas></div><div class="tbl-wrap section"><table class="tbl"><thead><tr><th>${t('الطالب')}</th>${c.exams.map(e => html`<th>${e.name}</th>`)}</tr></thead>
          <tbody><tr class="bold"><td>${t('متوسط المجموعة')}</td>${c.exams.map(e => html`<td>${pct(e.avg_pct)}</td>`)}</tr>${c.students.map(s => html`<tr><td>${s.name}</td>${s.pcts.map(p => html`<td>${pctBadge(p)}</td>`)}</tr>`)}</tbody></table></div>`;
        chart(m.$('#cc'), { type: 'bar', data: { labels: c.exams.map(e => e.name), datasets: [{ label: t('المتوسط'), data: c.exams.map(e => e.avg_pct), backgroundColor: cssVar('--primary'), borderRadius: 8 }, { label: t('نسبة النجاح'), data: c.exams.map(e => e.pass_rate), backgroundColor: cssVar('--teal'), borderRadius: 8 }] }, options: { plugins: { legend: { display: true } }, scales: { y: { min: 0, max: 100 } } } });
      };
    },
  });
  if (q.get('new')) add();
}

async function detail(root, id) {
  const R = await refs();
  const d = await get(`/api/exams/${id}/results`);
  const ex = d.exam;
  let showRank = sessionStorage.getItem('showRank') === '1';
  root.innerHTML = html`${head(ex.name, html`<button class="btn sec" data-act="edit">${ic('edit')}</button><button class="btn sec" data-act="print">${ic('print')} ${t('تقرير')}</button><button class="btn wa" data-act="wa">${ic('wa')} ${t('إرسال النتائج')}</button>`,
    `${R.subjectName(ex.subject_id)} · ${ex.group_id ? R.groupName(ex.group_id) : R.gradeName(ex.grade_id)} · ${fdate(ex.date)} · ${label(ex.type)}`)}
    <div class="grid g4" id="stats"></div>
    <div class="card pad0 section"><div class="row between" style="padding:12px 14px;border-bottom:1px solid var(--line)"><b>${t('رصد الدرجات')} <span class="muted small">(${t('من')} ${num(ex.max_score)} · ${t('النجاح')} ${num(ex.pass_score)})</span></b>
      <label class="check small"><input type="checkbox" id="rk" ${showRank ? 'checked' : ''}> ${t('إظهار الترتيب')}</label></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th class="rkc">#</th><th>${t('الطالب')}</th><th style="width:120px">${t('الدرجة')}</th><th>${t('غائب')}</th><th>${t('النسبة')}</th><th>${t('ملاحظة')}</th></tr></thead>
      <tbody>${d.students.map(s => html`<tr data-id="${s.student_id}"><td class="rkc muted">${s.rank || ''}</td><td><a href="#/students/${s.student_id}/analysis" class="bold">${s.name}</a><div class="xs muted">${s.code}</div></td>
        <td><input class="input sc" type="number" inputmode="decimal" min="0" max="${ex.max_score}" step="any" value="${s.absent ? '' : s.score ?? ''}" ${s.absent ? 'disabled' : ''} style="min-height:40px"></td>
        <td><input type="checkbox" class="ab" ${s.absent ? 'checked' : ''} style="width:20px;height:20px"></td><td class="pc">${pctBadge(s.pct)}</td>
        <td><input class="input nt" value="${s.note || ''}" style="min-height:40px;min-width:140px"></td></tr>`)}</tbody></table></div>
      ${d.students.length ? '' : empty(t('لا يوجد طلاب مرتبطون بهذا الامتحان'))}
      <div class="row" style="padding:12px 14px;border-top:1px solid var(--line);justify-content:flex-end"><button class="btn" data-act="save">${ic('check')} ${t('حفظ الدرجات')}</button></div></div>
    <div class="row section"><button class="btn sec" data-act="waWeak">${ic('wa')} ${t('إشعار ضعف المستوى للراسبين')}</button><button class="btn sec" data-act="waTop">${ic('star')} ${t('تهنئة المتفوقين (85%+)')}</button><button class="btn ghost" data-act="del">${ic('trash')} ${t('أرشفة الامتحان')}</button></div>`;
  const drawStats = st => {
    $('#stats', root).innerHTML = html`<div class="card stat"><div class="ic c-green">${ic('star')}</div><div><div class="v">${st.max ?? '—'}</div><div class="l">${t('أعلى درجة')}</div></div></div>
      <div class="card stat"><div class="ic c-red">${ic('trendDown')}</div><div><div class="v">${st.min ?? '—'}</div><div class="l">${t('أقل درجة')}</div></div></div>
      <div class="card stat"><div class="ic c-blue">${ic('reports')}</div><div><div class="v">${num(st.avg, 1)}</div><div class="l">${t('متوسط المجموعة')} (${pct(st.avg_pct)})</div></div></div>
      <div class="card stat"><div class="ic c-teal">${ic('check')}</div><div><div class="v">${pct(st.pass_rate)}</div><div class="l">${t('نسبة النجاح')} · ${t('غياب')} ${st.absent}</div></div></div>`;
  };
  drawStats(d);
  const toggleRank = () => $$('.rkc', root).forEach(x => x.classList.toggle('hidden', !showRank));
  toggleRank();
  $('#rk', root).onchange = e => { showRank = e.target.checked; sessionStorage.setItem('showRank', showRank ? '1' : '0'); toggleRank(); };
  root.addEventListener('input', e => {
    const tr = e.target.closest('tr[data-id]'); if (!tr) return;
    if (e.target.classList.contains('sc')) { const v = e.target.value; const p = v === '' ? null : Number(v) / ex.max_score * 100; tr.querySelector('.pc').innerHTML = String(pctBadge(p)); e.target.style.borderColor = v !== '' && (Number(v) > ex.max_score || Number(v) < 0) ? 'var(--red)' : ''; }
  });
  root.addEventListener('change', e => { if (e.target.classList.contains('ab')) { const sc = e.target.closest('tr').querySelector('.sc'); sc.disabled = e.target.checked; if (e.target.checked) sc.value = ''; } });
  root.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList.contains('sc')) { e.preventDefault(); const all = $$('.sc:not([disabled])', root); const i = all.indexOf(e.target); all[i + 1]?.focus(); } });
  const save = async () => {
    const items = $$('tr[data-id]', root).map(tr => ({ student_id: tr.dataset.id, score: tr.querySelector('.sc').value, absent: tr.querySelector('.ab').checked, note: tr.querySelector('.nt').value }))
      .filter(i => i.absent || i.score !== '');
    const bad = items.find(i => !i.absent && (Number(i.score) < 0 || Number(i.score) > ex.max_score));
    if (bad) return toast(`${t('الدرجة يجب أن تكون بين 0 و')} ${ex.max_score}`, 'err');
    const r = await post(`/api/exams/${id}/results`, { items }, { desc: `${t('درجات')} ${ex.name}` });
    if (r._queued) return toast(t('تم الحفظ على الجهاز – سيُزامن عند عودة الاتصال'), 'warn');
    drawStats(r); toast(t('تم حفظ الدرجات'), 'ok');
    const ranks = new Map(r.results.map(x => [x.student_id, x.rank])); $$('tr[data-id]', root).forEach(tr => { tr.querySelector('.rkc').textContent = ranks.get(tr.dataset.id) || ''; });
  };
  bindActions(root, {
    save,
    edit: async () => { if (await examForm(R, ex)) reload(); },
    print: () => openReport('exam', { exam_id: id }),
    wa: async () => { await save(); waSend({ kind: 'exam', exam_id: id, student_ids: $$('tr[data-id]', root).filter(tr => tr.querySelector('.ab').checked || tr.querySelector('.sc').value !== '').map(tr => tr.dataset.id) }); },
    waWeak: async () => { const ids = $$('tr[data-id]', root).filter(tr => tr.querySelector('.sc').value !== '' && Number(tr.querySelector('.sc').value) < ex.pass_score).map(tr => tr.dataset.id); if (!ids.length) return toast(t('لا يوجد راسبون'), 'ok'); waSend({ kind: 'weak', exam_id: id, student_ids: ids }); },
    waTop: async () => { const ids = $$('tr[data-id]', root).filter(tr => tr.querySelector('.sc').value !== '' && Number(tr.querySelector('.sc').value) / ex.max_score >= 0.85).map(tr => tr.dataset.id); if (!ids.length) return toast(t('لا يوجد'), 'warn'); waSend({ kind: 'excellent', exam_id: id, student_ids: ids }); },
    del: async () => { if (await confirmDialog(t('أرشفة هذا الامتحان؟'), { details: t('ستُخفى نتائجه من التحليلات ويمكن استعادته لاحقًا.') })) { await E.remove('exams', id); go('#/exams'); } },
  });
}
