import { t } from '../i18n.js';
import { html, ic, formModal, confirmDialog, toast, bindActions, empty } from '../ui.js';
import { E, post } from '../api.js';
import { refs, invalidate } from '../store.js';
import { head } from './common.js';
import { reload } from '../app.js';

export async function render(root) {
  invalidate('stages', 'grades');
  const R = await refs();
  root.innerHTML = html`${head(t('الصفوف الدراسية'), html`<button class="btn sec" data-act="preset">${ic('grades')} ${t('إعداد جاهز')}</button><button class="btn" data-act="addStage">${ic('plus')} ${t('مرحلة جديدة')}</button>`,
    t('أضف المراحل والصفوف حسب النظام التعليمي الذي تعمل به – يمكنك تعديل الأسماء في أي وقت.'))}
    ${R.stages.length ? html`<div class="grid g2 collapse">${R.stages.map(st => {
      const gs = R.grades.filter(g => g.stage_id === st.id);
      return html`<div class="card"><div class="card-head"><h3>${st.name}</h3><div class="row">
        <button class="btn sm sec" data-act="addGrade" data-id="${st.id}">${ic('plus')} ${t('صف')}</button>
        <button class="btn icon sm sec" data-act="editStage" data-id="${st.id}" title="${t('تعديل')}">${ic('edit')}</button>
        <button class="btn icon sm sec" data-act="delStage" data-id="${st.id}" title="${t('حذف')}">${ic('trash')}</button></div></div>
        ${gs.length ? html`<div class="list">${gs.map(g => html`<div class="item" style="cursor:default"><div class="av">${ic('grades')}</div><div class="grow"><div class="main-t">${g.name}</div>
          <div class="sub">${R.groups.filter(x => x.grade_id === g.id).length} ${t('مجموعة')}</div></div>
          <button class="btn icon sm ghost" data-act="editGrade" data-id="${g.id}">${ic('edit')}</button><button class="btn icon sm ghost" data-act="delGrade" data-id="${g.id}">${ic('trash')}</button></div>`)}</div>` : html`<p class="muted small">${t('لا توجد صفوف في هذه المرحلة')}</p>`}
      </div>`;
    })}</div>` : html`<div class="card">${empty(t('لم تُضف أي مراحل بعد. استخدم "إعداد جاهز" أو أضف مرحلة.'), 'grades')}</div>`}`;

  const stageForm = (v = {}) => formModal({ title: v.id ? t('تعديل المرحلة') : t('مرحلة جديدة'), values: v, fields: [{ name: 'name', label: t('اسم المرحلة'), req: true, full: true }, { name: 'sort', label: t('الترتيب'), type: 'number' }],
    onSubmit: d => v.id ? E.update('stages', v.id, { ...d, version: v.version }) : E.create('stages', d) });
  const gradeForm = (v = {}) => formModal({ title: v.id ? t('تعديل الصف') : t('صف جديد'), values: v, fields: [
    { name: 'stage_id', label: t('المرحلة'), type: 'select', req: true, options: R.stages.map(s => [s.id, s.name]) }, { name: 'name', label: t('اسم الصف'), req: true }, { name: 'sort', label: t('الترتيب'), type: 'number' }],
    onSubmit: d => v.id ? E.update('grades', v.id, { ...d, version: v.version }) : E.create('grades', d) });
  const done = r => { if (r) { toast(t('تم الحفظ'), 'ok'); invalidate('stages', 'grades'); reload(); } };

  bindActions(root, {
    addStage: async () => done(await stageForm()),
    editStage: async ({ id }) => done(await stageForm(R.ST.get(id))),
    addGrade: async ({ id }) => done(await gradeForm({ stage_id: id, sort: R.grades.filter(g => g.stage_id === id).length })),
    editGrade: async ({ id }) => done(await gradeForm(R.G.get(id))),
    delStage: async ({ id }) => {
      if (R.grades.some(g => g.stage_id === id)) return toast(t('احذف صفوف المرحلة أولًا'), 'err');
      if (await confirmDialog(t('حذف هذه المرحلة؟'))) { await E.remove('stages', id); done(true); }
    },
    delGrade: async ({ id }) => {
      if (R.groups.some(g => g.grade_id === id)) return toast(t('لا يمكن حذف صف مرتبط بمجموعات'), 'err');
      if (await confirmDialog(t('حذف هذا الصف؟'), { details: t('سيُنقل إلى الأرشيف ولن تُحذف أي بيانات مرتبطة به.') })) { await E.remove('grades', id); done(true); }
    },
    preset: async () => {
      const r = await formModal({ title: t('إعداد جاهز للمراحل والصفوف'), submitText: t('إضافة'), fields: [{ name: 'preset', label: t('النظام التعليمي'), type: 'select', req: true, full: true, options: [['egypt', t('مصر (ابتدائي – إعدادي – ثانوي)')], ['uae', t('الإمارات (الحلقات 1–3)')]] }],
        onSubmit: d => post('/api/setup/preset', d, { queue: false }) });
      done(r);
    },
  });
}
