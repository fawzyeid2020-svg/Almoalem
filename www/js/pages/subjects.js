import { t } from '../i18n.js';
import { html, ic, formModal, confirmDialog, toast, bindActions, empty } from '../ui.js';
import { E } from '../api.js';
import { refs, invalidate } from '../store.js';
import { head } from './common.js';
import { reload, go } from '../app.js';

export async function render(root) {
  invalidate('subjects');
  const R = await refs();
  const units = await E.list('units');
  root.innerHTML = html`${head(t('المواد'), html`<button class="btn" data-act="add">${ic('plus')} ${t('مادة جديدة')}</button>`)}
    ${R.subjects.length ? html`<div class="grid g3 collapse">${R.subjects.map(s => {
      const gs = R.groups.filter(g => g.subject_id === s.id);
      const grades = [...new Set(gs.map(g => g.grade_id))];
      return html`<div class="card"><div class="row between"><div class="row"><span style="width:14px;height:14px;border-radius:5px;background:${s.color || '#1D4ED8'}"></span><h3 style="margin:0">${s.name}</h3></div>
        <div class="row"><button class="btn icon sm ghost" data-act="edit" data-id="${s.id}">${ic('edit')}</button><button class="btn icon sm ghost" data-act="del" data-id="${s.id}">${ic('trash')}</button></div></div>
        <div class="row small muted" style="margin-top:6px"><span>${gs.length} ${t('مجموعة')}</span>·<span>${units.filter(u => u.subject_id === s.id).length} ${t('وحدة')}</span></div>
        <div class="chips" style="margin-top:8px">${grades.map(g => html`<span class="badge gray">${R.gradeName(g)}</span>`)}</div>
        ${s.notes ? html`<p class="small muted">${s.notes}</p>` : ''}
        <div class="row" style="margin-top:10px"><a class="btn sm sec" href="#/curriculum?subject_id=${s.id}">${ic('curriculum')} ${t('المنهج')}</a><a class="btn sm sec" href="#/groups?subject_id=${s.id}">${ic('groups')} ${t('المجموعات')}</a></div></div>`;
    })}</div>` : html`<div class="card">${empty(t('لا توجد مواد بعد'), 'subjects')}</div>`}`;
  const form = (v = {}) => formModal({ title: v.id ? t('تعديل المادة') : t('مادة جديدة'), values: { color: '#1D4ED8', ...v }, fields: [
    { name: 'name', label: t('اسم المادة'), req: true }, { name: 'color', label: t('اللون'), type: 'color' }, { name: 'notes', label: t('ملاحظات'), type: 'textarea', full: true }],
    onSubmit: d => v.id ? E.update('subjects', v.id, { ...d, version: v.version }) : E.create('subjects', d) });
  const done = r => { if (r) { toast(t('تم الحفظ'), 'ok'); invalidate('subjects'); reload(); } };
  bindActions(root, {
    add: async () => done(await form()),
    edit: async ({ id }) => done(await form(R.S.get(id))),
    del: async ({ id }) => {
      if (R.groups.some(g => g.subject_id === id)) return toast(t('لا يمكن حذف مادة مرتبطة بمجموعات'), 'err');
      if (await confirmDialog(t('حذف هذه المادة؟'), { details: t('سيُنقل إلى الأرشيف ولن تُحذف أي بيانات مرتبطة به.') })) { await E.remove('subjects', id); done(true); }
    },
  });
}
