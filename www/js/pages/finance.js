import { t } from '../i18n.js';
import { html, ic, formModal, confirmDialog, toast, bindActions, empty, badge, label, fdate, todayStr, $, money, num } from '../ui.js';
import { E, get, post } from '../api.js';
import { refs } from '../store.js';
import { head, openReport, waSend } from './common.js';
import { reload } from '../app.js';

export async function render(root, params, q) {
  const R = await refs();
  let period = q.get('period') || todayStr().slice(0, 7);
  const students = await E.list('students');
  const ens = await E.list('enrollments', { archived: 'all' });
  root.innerHTML = html`${head(t('الاشتراكات والتحصيل'), html`<button class="btn sec" data-act="entry" data-k="discount">${t('خصم')}</button><button class="btn sec" data-act="entry" data-k="charge">${t('مستحق إضافي')}</button><button class="btn" data-act="pay">${ic('plus')} ${t('تسجيل دفعة')}</button>`)}
    <div class="card" style="margin-bottom:12px"><div class="row between"><div class="row"><b>${t('الشهر')}</b><input type="month" class="input" id="per" value="${period}" style="width:auto"></div>
      <div class="row"><button class="btn sm sec" data-act="rep">${ic('print')} ${t('تقرير التحصيل الشهري')}</button><button class="btn sm sec" data-act="gen">${ic('sync')} ${t('احتساب اشتراكات الشهر')}</button></div></div></div>
    <div id="body"></div>`;
  let data;
  const draw = async () => {
    data = await get('/api/finance/overview', { period });
    const overdue = data.dues.filter(d => d.overdue);
    $('#body', root).innerHTML = html`<div class="grid g3">
      <div class="card stat"><div class="ic c-green">${ic('money')}</div><div><div class="v">${money(data.collected)}</div><div class="l">${t('المحصل في الشهر')}</div></div></div>
      <div class="card stat"><div class="ic c-blue">${ic('money')}</div><div><div class="v">${money(data.expected)}</div><div class="l">${t('صافي اشتراكات الشهر')}</div></div></div>
      <div class="card stat"><div class="ic c-red">${ic('alert')}</div><div><div class="v">${money(data.outstanding)}</div><div class="l">${t('إجمالي المتبقي على الطلاب')}</div></div></div></div>
      <div class="grid g2 collapse section">
        <div class="card pad0"><div class="card-head" style="padding:14px 14px 0"><h3>${t('الطلاب المستحق عليهم')} (${data.dues.length})</h3>${overdue.length ? html`<button class="btn sm wa" data-act="waAll">${ic('wa')} ${t('تذكير المتأخرين')} (${overdue.length})</button>` : ''}</div>
          ${data.dues.length ? html`<div class="list">${data.dues.map(d => html`<div class="item"><div class="grow"><a class="main-t" href="#/students/${d.student_id}/finance">${d.name}</a><div class="sub">${d.code}${d.overdue ? html` · <span style="color:var(--red)">${t('متأخر في السداد')}</span>` : ''}</div></div>
            <div class="end"><b style="color:var(--red)">${money(d.balance)}</b><div class="row"><button class="btn sm" data-act="pay" data-s="${d.student_id}">${t('دفع')}</button><button class="btn sm sec" data-act="wa1" data-s="${d.student_id}">${ic('wa')}</button></div></div></div>`)}</div>` : empty(t('لا توجد مستحقات متأخرة'), 'check')}</div>
        <div class="card pad0"><div class="card-head" style="padding:14px 14px 0"><h3>${t('سجل الحركات المالية')}</h3></div>
          ${data.recent.length ? html`<div class="list">${data.recent.map(e => html`<div class="item" style="cursor:default;${e.reversed || e.type === 'reversal' ? 'opacity:.6' : ''}"><div class="grow"><div class="main-t">${e.student_name} ${badge(e.type)}</div>
            <div class="sub">${fdate(e.date)}${e.method ? ' · ' + label(e.method) : ''}${e.description ? ' · ' + e.description : ''}${e.reversed ? ' · ' + t('ملغى') : ''}</div></div>
            <div class="end"><b style="color:${e.effect < 0 ? 'var(--green)' : 'var(--amber)'}">${e.effect < 0 ? '−' : '+'}${money(e.amount)}</b>${!e.reversed && e.type !== 'reversal' ? html`<button class="btn sm ghost" data-act="rev" data-id="${e.id}">${t('إلغاء بقيد عكسي')}</button>` : ''}</div></div>`)}</div>` : empty(t('لا توجد حركات بعد'))}</div></div>
      <p class="muted small section">${t('ملاحظة: الحركات المالية لا تُعدّل ولا تُحذف. لتصحيح خطأ استخدم "إلغاء بقيد عكسي" ثم سجّل الحركة الصحيحة. تغيير سعر الاشتراك لا يؤثر على الحركات السابقة.')}</p>`;
  };
  const entryForm = (kind, sid, plId) => {
    const title = { payment: t('تسجيل دفعة'), discount: t('تسجيل خصم'), charge: t('مستحق إضافي') }[kind];
    const enrOpts = s => ens.filter(e => e.student_id === s).map(e => [e.id, `${R.groupName(e.group_id)} (${label(e.status)})`]);
    return formModal({ title, values: { student_id: sid, date: todayStr(), method: 'cash', enrollment_id: ens.find(e => e.student_id === sid && e.status === 'active')?.id },
      fields: [
        { name: 'student_id', label: t('الطالب'), type: 'select', req: true, full: true, options: students.map(s => [s.id, `${s.name} (${s.code})`]) },
        { name: 'amount', label: t('المبلغ'), type: 'number', req: true }, { name: 'date', label: t('التاريخ'), type: 'date', req: true },
        ...(kind === 'payment' ? [{ name: 'method', label: t('طريقة الدفع'), type: 'select', placeholder: false, options: [['cash', t('نقدي')], ['transfer', t('تحويل')], ['other', t('أخرى')]] }] : []),
        { name: 'enrollment_id', label: t('عن اشتراك مجموعة'), type: 'select', options: sid ? enrOpts(sid) : [] },
        ...(kind !== 'payment' ? [{ name: 'period', label: t('عن شهر'), type: 'month' }] : []),
        { name: 'description', label: t('البيان'), full: true }],
      extra: html`<div class="full banner info" id="balBox" style="display:none"></div>`,
      onMount: m => {
        const s = m.$('[name=student_id]');
        const upd = async () => {
          m.$('[name=enrollment_id]').innerHTML = `<option value="">${t('— اختر —')}</option>` + enrOpts(s.value).map(([a, b]) => `<option value="${a}">${b.replace(/</g, '&lt;')}</option>`).join('');
          const a = ens.find(e => e.student_id === s.value && e.status === 'active'); if (a) m.$('[name=enrollment_id]').value = a.id;
          if (!s.value) return;
          const st = await get(`/api/finance/statement/${s.value}`).catch(() => null);
          if (st) { const b = m.$('#balBox'); b.style.display = 'flex'; b.textContent = `${t('الرصيد الحالي المستحق')}: ${money(st.totals.balance)}`; if (kind === 'payment' && st.totals.balance > 0 && !m.$('[name=amount]').value) m.$('[name=amount]').value = st.totals.balance; }
        };
        s.onchange = upd; if (sid) upd();
      },
      onSubmit: async d => {
        if (!(d.amount > 0)) { toast(t('المبلغ يجب أن يكون أكبر من صفر'), 'err'); return false; }
        const r = await post(`/api/finance/${{ payment: 'payments', discount: 'discounts', charge: 'charges' }[kind]}`, { ...d, private_lesson_id: plId || undefined }, { newId: true, desc: `${title} ${d.amount}` });
        toast(r._queued ? t('تم الحفظ على الجهاز – سيُزامن عند عودة الاتصال') : `${t('تم التسجيل')} · ${t('الرصيد')}: ${money(r.balance)}`, r._queued ? 'warn' : 'ok');
        return r;
      } });
  };
  await draw();
  $('#per', root).onchange = e => { period = e.target.value; draw(); };
  bindActions(root, {
    pay: async ({ s }) => { if (await entryForm('payment', s)) draw(); },
    entry: async ({ k }) => { if (await entryForm(k)) draw(); },
    rev: async ({ id }) => {
      const r = await formModal({ title: t('إلغاء الحركة بقيد عكسي'), submitText: t('إلغاء الحركة'), fields: [{ name: 'reason', label: t('سبب الإلغاء'), req: true, full: true }],
        onSubmit: d => post(`/api/finance/reverse/${id}`, d, { queue: false }) });
      if (r) { toast(t('تم الإلغاء'), 'ok'); draw(); }
    },
    gen: async () => { const r = await post('/api/finance/generate', { period }, { queue: false }); toast(`${t('تم احتساب')} ${r.created} ${t('اشتراك')}`, 'ok'); draw(); },
    rep: () => openReport('collection', { period }),
    wa1: ({ s }) => waSend({ kind: 'dues', student_ids: [s] }),
    waAll: () => waSend({ kind: 'dues', student_ids: data.dues.filter(d => d.overdue).map(d => d.student_id) }),
  });
  if (q.get('pay')) { const r = await entryForm('payment', q.get('pay'), q.get('pl')); history.replaceState(null, '', '#/finance'); if (r) draw(); }
}
