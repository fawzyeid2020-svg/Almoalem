import { t } from '../i18n.js';
import { html, ic, formModal, confirmDialog, toast, bindActions, empty, badge, label, $, $$, num } from '../ui.js';
import { E, api } from '../api.js';
import { refs } from '../store.js';
import { head } from './common.js';
import { reload, go } from '../app.js';

const STATUSES = ['not_started', 'in_progress', 'done', 'review'];

export async function render(root, params, q) {
  if (params[0] === 'lesson' && params[1]) return lessonPage(root, params[1]);
  const R = await refs();
  let subject = q.get('subject_id') || sessionStorage.getItem('cur_subject') || R.subjects[0]?.id || '';
  let grade = q.get('grade_id') || sessionStorage.getItem('cur_grade') || '';
  const pairs = [...new Set(R.groups.filter(g => g.subject_id === subject).map(g => g.grade_id))];
  if (!grade || (pairs.length && !R.G.has(grade))) grade = pairs[0] || R.grades[0]?.id || '';
  root.innerHTML = html`${head(t('المنهج والدروس'), html`<button class="btn" data-act="addUnit">${ic('plus')} ${t('وحدة جديدة')}</button>`, t('المرحلة ← الصف ← المادة ← الوحدة ← الدرس ← الموضوع'))}
    <div class="filters"><select class="input" id="fs">${R.subjectOpts().map(([v, l]) => html`<option value="${v}" ${v === subject ? 'selected' : ''}>${l}</option>`)}</select>
      <select class="input" id="fg">${R.gradeOpts().map(([v, l]) => html`<option value="${v}" ${v === grade ? 'selected' : ''}>${l}</option>`)}</select></div><div id="tree"></div>`;
  if (!R.subjects.length || !R.grades.length) { $('#tree', root).innerHTML = html`<div class="card">${empty(t('أضف الصفوف والمواد أولًا'), 'subjects')}</div>`; return; }
  const draw = async () => {
    sessionStorage.setItem('cur_subject', subject); sessionStorage.setItem('cur_grade', grade);
    const units = await E.list('units', { subject_id: subject, grade_id: grade });
    const lessons = units.length ? await E.list('lessons', { unit_id: units.map(u => u.id).join(',') }) : [];
    const total = lessons.length, done = lessons.filter(l => l.status === 'done').length;
    $('#tree', root).innerHTML = html`${total ? html`<div class="card" style="margin-bottom:12px"><div class="row between"><b>${t('نسبة إنجاز المنهج')}</b><span class="bold">${num(done)} / ${num(total)}</span></div><div class="bar" style="margin-top:8px"><i style="width:${total ? done / total * 100 : 0}%;background:var(--green)"></i></div></div>` : ''}
      ${units.length ? units.map(u => {
        const ls = lessons.filter(l => l.unit_id === u.id);
        return html`<div class="card" style="margin-bottom:12px"><div class="card-head"><h3>${u.name}</h3><div class="row"><button class="btn sm sec" data-act="addLesson" data-id="${u.id}">${ic('plus')} ${t('درس')}</button>
          <button class="btn icon sm ghost" data-act="editUnit" data-id="${u.id}">${ic('edit')}</button><button class="btn icon sm ghost" data-act="delUnit" data-id="${u.id}">${ic('trash')}</button></div></div>
          ${ls.length ? html`<div class="list">${ls.map(l => html`<a class="item" href="#/curriculum/lesson/${l.id}" style="color:inherit"><div class="av">${ic('file')}</div><div class="grow"><div class="main-t">${l.name}</div>${l.objectives ? html`<div class="sub">${l.objectives.slice(0, 90)}</div>` : ''}</div><div class="end">${badge(l.status)}</div></a>`)}</div>` : html`<p class="muted small">${t('لا توجد دروس في هذه الوحدة')}</p>`}</div>`;
      }) : html`<div class="card">${empty(t('لا توجد وحدات لهذه المادة والصف بعد'), 'curriculum')}</div>`}`;
  };
  await draw();
  $('#fs', root).onchange = e => { subject = e.target.value; draw(); };
  $('#fg', root).onchange = e => { grade = e.target.value; draw(); };
  const unitForm = (v = {}) => formModal({ title: v.id ? t('تعديل الوحدة') : t('وحدة جديدة'), values: { subject_id: subject, grade_id: grade, ...v }, fields: [
    { name: 'name', label: t('اسم الوحدة'), req: true, full: true }, { name: 'subject_id', label: t('المادة'), type: 'select', req: true, options: R.subjectOpts() },
    { name: 'grade_id', label: t('الصف'), type: 'select', req: true, options: R.gradeOpts() }, { name: 'sort', label: t('الترتيب'), type: 'number' }],
    onSubmit: d => v.id ? E.update('units', v.id, { ...d, version: v.version }) : E.create('units', d) });
  bindActions(root, {
    addUnit: async () => { if (await unitForm()) draw(); },
    editUnit: async ({ id }) => { if (await unitForm(await E.get('units', id))) draw(); },
    delUnit: async ({ id }) => { if (await confirmDialog(t('أرشفة الوحدة؟'), { details: t('ستُخفى الوحدة ودروسها، ويمكن استعادتها لاحقًا.') })) { await E.remove('units', id); draw(); } },
    addLesson: async ({ id }) => { const l = await lessonForm({ unit_id: id }); if (l) go(`#/curriculum/lesson/${l.id}`); },
  });
}

function lessonForm(v = {}) {
  return formModal({ title: v.id ? t('تعديل الدرس') : t('درس جديد'), wide: true, values: { status: 'not_started', ...v }, fields: [
    { name: 'name', label: t('اسم الدرس'), req: true }, { name: 'status', label: t('حالة الدرس'), type: 'select', placeholder: false, options: STATUSES.map(s => [s, label(s)]) },
    { name: 'objectives', label: t('أهداف الدرس'), type: 'textarea', full: true }, { name: 'summary', label: t('شرح مختصر'), type: 'textarea', full: true },
    { name: 'exercises', label: t('تدريبات'), type: 'textarea' }, { name: 'homework', label: t('واجب مقترح'), type: 'textarea' }, { name: 'sort', label: t('الترتيب'), type: 'number' }],
    onSubmit: d => v.id ? E.update('lessons', v.id, { ...d, version: v.version }) : E.create('lessons', { ...d, unit_id: v.unit_id }) });
}

async function lessonPage(root, id) {
  const l = await E.get('lessons', id);
  const [unit, topics, files] = await Promise.all([E.get('units', l.unit_id), E.list('topics', { lesson_id: id }), E.list('attachments', { lesson_id: id })]);
  const R = await refs();
  root.innerHTML = html`${head(l.name, html`<button class="btn sec" data-act="edit">${ic('edit')} ${t('تعديل')}</button>`, `${R.subjectName(unit.subject_id)} · ${R.gradeName(unit.grade_id)} · ${unit.name}`)}
    <div class="card" style="margin-bottom:12px"><div class="row"><b>${t('حالة الدرس')}:</b>${STATUSES.map(s => html`<button class="chip ${l.status === s ? 'on' : ''}" data-act="status" data-v="${s}">${label(s)}</button>`)}</div></div>
    <div class="grid g2 collapse">
      <div class="card"><h3>${t('أهداف الدرس')}</h3><p style="white-space:pre-wrap;margin:0">${l.objectives || '—'}</p><h3 class="section">${t('شرح مختصر')}</h3><p style="white-space:pre-wrap;margin:0">${l.summary || '—'}</p></div>
      <div class="card"><h3>${t('تدريبات')}</h3><p style="white-space:pre-wrap;margin:0">${l.exercises || '—'}</p><h3 class="section">${t('واجب مقترح')}</h3><p style="white-space:pre-wrap;margin:0">${l.homework || '—'}</p></div>
      <div class="card"><div class="card-head"><h3>${t('الموضوعات')}</h3><button class="btn sm sec" data-act="addTopic">${ic('plus')} ${t('موضوع')}</button></div>
        ${topics.length ? html`<div class="list">${topics.map(tp => html`<div class="item" style="cursor:default"><div class="grow">${tp.name}</div><button class="btn icon sm ghost" data-act="delTopic" data-id="${tp.id}">${ic('trash')}</button></div>`)}</div>` : html`<p class="muted small">${t('لا توجد موضوعات')}</p>`}</div>
      <div class="card"><div class="card-head"><h3>${t('ملفات ومرفقات وروابط')}</h3><div class="row"><label class="btn sm sec">${ic('upload')} ${t('رفع ملف')}<input type="file" id="up" hidden accept=".pdf,image/*,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt"></label><button class="btn sm sec" data-act="addLink">${ic('link')} ${t('رابط')}</button></div></div>
        <div class="list">${files.map(f => html`<div class="item" style="cursor:default"><div class="av">${ic('file')}</div><a class="grow" href="/api/attachments/${f.id}/file" target="_blank" rel="noopener">${f.name}<div class="sub">${num((f.size || 0) / 1024, 0)} KB</div></a><button class="btn icon sm ghost" data-act="delFile" data-id="${f.id}">${ic('trash')}</button></div>`)}
          ${(l.links || []).map((k, i) => html`<div class="item" style="cursor:default"><div class="av c-teal">${ic('link')}</div><a class="grow" href="${/^https?:\/\//.test(k.url) ? k.url : '#'}" target="_blank" rel="noopener">${k.title || k.url}</a><button class="btn icon sm ghost" data-act="delLink" data-i="${i}">${ic('trash')}</button></div>`)}</div>
        ${!files.length && !(l.links || []).length ? html`<p class="muted small">${t('لا توجد مرفقات')}</p>` : ''}</div></div>`;
  $('#up', root).onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    if (f.size > 15 * 1024 * 1024) return toast(t('الحد الأقصى لحجم الملف 15 ميجابايت'), 'err');
    try { await api('POST', `/api/lessons/${id}/attachments`, f, { headers: { 'Content-Type': f.type || 'application/octet-stream', 'X-Filename': encodeURIComponent(f.name) }, queue: false }); toast(t('تم رفع الملف'), 'ok'); reload(); }
    catch (err) { toast(err.message, 'err'); }
  };
  bindActions(root, {
    edit: async () => { if (await lessonForm(l)) reload(); },
    status: async ({ v }) => { await E.update('lessons', id, { status: v }); reload(); },
    addTopic: async () => { if (await formModal({ title: t('موضوع جديد'), fields: [{ name: 'name', label: t('الموضوع'), req: true, full: true }], onSubmit: d => E.create('topics', { ...d, lesson_id: id, sort: topics.length }) })) reload(); },
    delTopic: async ({ id: tid }) => { await E.remove('topics', tid); reload(); },
    delFile: async ({ id: fid }) => { if (await confirmDialog(t('حذف الملف؟'))) { await E.remove('attachments', fid); reload(); } },
    addLink: async () => { const r = await formModal({ title: t('رابط تعليمي'), fields: [{ name: 'title', label: t('العنوان') }, { name: 'url', label: t('الرابط'), req: true, attrs: { dir: 'ltr', placeholder: 'https://' } }] });
      if (r) { if (!/^https?:\/\//.test(r.url)) r.url = 'https://' + r.url; await E.update('lessons', id, { links: [...(l.links || []), r] }); reload(); } },
    delLink: async ({ i }) => { const links = [...(l.links || [])]; links.splice(Number(i), 1); await E.update('lessons', id, { links }); reload(); },
  });
}
