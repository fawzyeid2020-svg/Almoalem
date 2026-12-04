import { t, setLang } from '../i18n.js';
import { html, ic, formModal, confirmDialog, toast, bindActions, empty, fdt, $, fieldHTML, readForm, download, label } from '../ui.js';
import { E, get, post, put, del, api } from '../api.js';
import { state, invalidate } from '../store.js';
import { head } from './common.js';
import { reload, applyPrefs, logout, canInstall, install, go } from '../app.js';
import { askPermission, refreshReminders } from '../reminders.js';
import { LOCAL, NATIVE, saveFile } from '../platform.js';

const TABS_ALL = [['profile', 'الملف الشخصي'], ['setup', 'الإعداد السريع'], ['reminders', 'التنبيهات والتذكير'], ['prefs', 'اللغة والمظهر'], ['security', 'الأمان'], ['data', 'البيانات والنسخ الاحتياطي'], ['archive', 'الأرشيف'], ['about', 'حول التطبيق']];
const NK = [['sessions', 'الحصص والدروس القادمة'], ['exams', 'الامتحانات القادمة'], ['homework', 'الواجبات المتأخرة'], ['absence', 'الطلاب كثيرو الغياب'], ['dues', 'الاشتراكات المستحقة'], ['decline', 'الطلاب الذين تراجع مستواهم'], ['tasks', 'مهامي']];

export async function render(root, params) {
  const tab = params[0] || (LOCAL ? 'subscription' : 'profile');
  const TABS = LOCAL ? [['subscription', 'الاشتراك'], ...TABS_ALL] : TABS_ALL;
  const me = state.me = await get('/api/me');
  root.innerHTML = html`${head(t('الإعدادات'))}<div class="tabs">${TABS.map(([k, l]) => html`<a class="${k === tab ? 'on' : ''}" href="#/settings/${k}">${t(l)}</a>`)}</div><div id="tab"></div>`;
  const T = $('#tab', root);
  const saveMe = async patch => { state.me = await put('/api/me', patch, { queue: false }); applyPrefs(state.me); return state.me; };

  if (tab === 'subscription' && LOCAL) {
    const L = await get('/api/license');
    const st = { trial: ['فترة تجريبية', 'blue'], active: ['مفعّل', 'green'], expired: ['منتهي', 'red'], clock: ['تاريخ الهاتف غير صحيح', 'red'] }[L.state];
    const msg = `${t('السلام عليكم، أريد تفعيل اشتراك تطبيق المعلم')}\n${t('الاسم')}: ${me.name}\n${t('الهاتف')}: ${me.phone || ''}\n${t('رقم الجهاز')}: ${L.device}`;
    T.innerHTML = html`<div class="grid g2 collapse">
      <div class="card"><h3>${ic('shield')} ${t('حالة الاشتراك')}</h3>
        <div class="row" style="margin-bottom:10px"><span class="badge ${st[1]}" style="font-size:14px">${t(st[0])}</span></div>
        <dl class="kv">
          ${L.state === 'trial' ? html`<dt>${t('تنتهي التجربة')}</dt><dd>${L.trial_end} (${t('باقي {d} يوم', { d: L.days_left })})</dd>` : ''}
          ${L.state === 'active' ? html`<dt>${t('مفعّل حتى')}</dt><dd>${L.expires} (${t('باقي {d} يوم', { d: L.days_left })})</dd>` : ''}
          ${L.state === 'expired' ? html`<dt>${t('الحالة')}</dt><dd>${t('عرض البيانات وتصديرها فقط حتى التجديد')}</dd>` : ''}
          <dt>${t('رقم الجهاز')}</dt><dd><span class="ltr" style="font-size:18px;letter-spacing:1px" id="dev">${L.device}</span></dd></dl>
        <div class="row section"><button class="btn sec" data-act="copyDev">${ic('copy')} ${t('نسخ رقم الجهاز')}</button>
          <button class="btn wa" data-act="ask">${ic('wa')} ${t('طلب التفعيل عبر واتساب')}</button></div>
        <p class="xs muted">${t('أرسل رقم الجهاز لصاحب التطبيق ليرسل لك كود التفعيل. الكود يعمل على هذا الجهاز فقط.')}</p></div>
      <div class="card"><h3>${ic('check')} ${t('إدخال كود التفعيل')}</h3>
        <textarea class="input ltr" id="code" rows="4" placeholder="${t('الصق كود التفعيل هنا')}" style="font-size:13px"></textarea>
        <div class="row section"><button class="btn" data-act="activate">${ic('check')} ${t('تفعيل')}</button></div></div></div>
      <div class="credit" style="margin-top:16px">Designed by Fawzy Eid · <span class="ltr">0568823265</span></div>`;
    bindActions(T, {
      copyDev: () => navigator.clipboard?.writeText(L.device).then(() => toast(t('تم النسخ'), 'ok'), () => {}),
      ask: () => import('../platform.js').then(p => p.openExternal(`https://wa.me/${L.phone}?text=${encodeURIComponent(msg)}`)),
      activate: async () => {
        const code = $('#code', T).value.trim(); if (!code) return toast(t('الصق كود التفعيل أولًا'), 'err');
        try { const r = await post('/api/license/activate', { code }, { queue: false }); toast(`${t('تم تفعيل الاشتراك حتى')} ${r.expires}`, 'ok'); const a = await import('../app.js'); a.refreshLicense(); reload(); }
        catch (e) { toast(e.message, 'err'); }
      },
    });
  }

  if (tab === 'profile') {
    const F = [{ name: 'name', label: t('اسم المدرس'), req: true }, { name: 'email', label: t('البريد الإلكتروني'), type: 'email', req: true }, { name: 'phone', label: t('رقم الهاتف'), type: 'tel' },
      { name: 'specialty', label: t('التخصص') }, { name: 'center_name', label: t('اسم المركز (إن وجد)') }, { name: 'teaching_place', label: t('مكان التدريس') }];
    T.innerHTML = html`<div class="card"><div class="row" style="margin-bottom:14px"><div class="big-av" style="width:80px;height:80px;border-radius:20px;overflow:hidden;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,var(--primary),var(--teal));color:#fff;font-size:30px;font-weight:800">${me.photo ? html`<img src="${me.photo}" alt="" style="width:100%;height:100%;object-fit:cover">` : me.name[0]}</div>
      <label class="btn sec sm">${ic('upload')} ${t('تغيير الصورة الشخصية')}<input type="file" id="ph" accept="image/*" hidden></label>${me.photo ? html`<button class="btn ghost sm" data-act="rmPhoto">${t('إزالة')}</button>` : ''}</div>
      <form class="form-grid" id="pf">${F.map(f => fieldHTML(f, me[f.name]))}</form><div class="row section"><button class="btn" data-act="save">${ic('check')} ${t('حفظ')}</button></div></div>`;
    $('#ph', T).onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      const img = await createImageBitmap(f); const c = document.createElement('canvas'); const s = 256; const r = Math.max(s / img.width, s / img.height);
      c.width = c.height = s; c.getContext('2d').drawImage(img, (s - img.width * r) / 2, (s - img.height * r) / 2, img.width * r, img.height * r);
      await saveMe({ photo: c.toDataURL('image/jpeg', .85) }); reload();
    };
    bindActions(T, { save: async () => { const d = readForm($('#pf', T), F); if (!d.name || !d.email) return toast(t('الاسم والبريد مطلوبان'), 'err'); try { await saveMe(d); toast(t('تم الحفظ'), 'ok'); } catch (e) { toast(e.message, 'err'); } }, rmPhoto: async () => { await saveMe({ photo: null }); reload(); } });
  }

  if (tab === 'setup') {
    const [grades, subjects, groups] = await Promise.all([E.list('grades'), E.list('subjects'), E.list('groups')]);
    const step = (n, done, title, body) => html`<div class="card" style="margin-bottom:10px"><div class="row"><div class="av ${done ? 'c-green' : 'c-blue'}" style="width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800">${done ? ic('check') : n}</div><b class="grow">${title}</b></div><div style="margin-top:8px">${body}</div></div>`;
    T.innerHTML = html`<p class="muted">${t('ثلاث خطوات وتصبح جاهزًا لإدارة طلابك.')}</p>
      ${step(1, grades.length, t('المراحل والصفوف الدراسية'), html`<div class="row"><button class="btn sm" data-act="preset" data-p="egypt">${t('نظام مصر')}</button><button class="btn sm" data-act="preset" data-p="uae">${t('نظام الإمارات')}</button><a class="btn sm sec" href="#/grades">${t('إضافة يدوية')}</a>${grades.length ? html`<span class="badge green">${grades.length} ${t('صف')}</span>` : ''}</div>`)}
      ${step(2, subjects.length, t('المواد التي تدرّسها'), html`<div class="row"><input class="input" id="subs" placeholder="${t('مثال: المحاسبة، الرياضيات')}" style="max-width:360px"><button class="btn sm" data-act="subs">${t('إضافة')}</button>${subjects.map(s => html`<span class="badge">${s.name}</span>`)}</div>`)}
      ${step(3, groups.length, t('المجموعات'), html`<a class="btn sm" href="#/groups">${ic('groups')} ${t('إنشاء مجموعة')}</a> ${groups.length ? html`<span class="badge green">${groups.length} ${t('مجموعة')}</span>` : ''}`)}
      ${step(4, me.has_calendar, t('تذكير بمواعيد الحصص على هاتفك'), html`<a class="btn sm" href="#/settings/reminders">${ic('bell')} ${t('تفعيل التذكير')}</a>`)}`;
    bindActions(T, {
      preset: async ({ p }) => { if (grades.length && !(await confirmDialog(t('توجد صفوف بالفعل. إضافة صفوف النظام الجاهز أيضًا؟'), { danger: false }))) return; await post('/api/setup/preset', { preset: p }, { queue: false }); invalidate('stages', 'grades'); toast(t('تمت إضافة الصفوف'), 'ok'); reload(); },
      subs: async () => { const names = $('#subs', T).value.split(/[,،\n]/).map(s => s.trim()).filter(Boolean); for (const n of names) await E.create('subjects', { name: n }); invalidate('subjects'); reload(); },
    });
  }

  if (tab === 'reminders') {
    const ns = me.notif_settings || {};
    const perm = 'Notification' in window ? Notification.permission : 'unsupported';
    const tok = LOCAL ? null : (await get('/api/me/calendar-token')).token;
    const nperm = NATIVE ? (await window.Native.notifications.check()).display : null;
    const exact = NATIVE ? await window.Native.notifications.exact() : null;
    const pend = NATIVE ? ((await window.Native.notifications.pending()).notifications || []).length : 0;
    const url = tok ? `${location.origin}/cal/${tok}.ics` : '';
    T.innerHTML = html`<div class="grid g2 collapse">
      <div class="card"><h3>${ic('bell')} ${t('تذكير بمواعيد الحصص والدروس')}</h3>
        <label class="check"><input type="checkbox" id="remOn" ${ns.reminders !== false ? 'checked' : ''}> ${t('ذكّرني قبل كل حصة ودرس فردي')}</label>
        <label class="f section">${t('التذكير قبل الموعد بـ')}<select class="input" id="lead">${[5, 10, 15, 30, 45, 60, 120].map(m => html`<option value="${m}" ${Number(ns.remind_minutes ?? 30) === m ? 'selected' : ''}>${m} ${t('دقيقة')}</option>`)}</select></label>
        ${NATIVE ? html`<div class="section">${nperm === 'granted' ? html`<span class="badge green">${ic('check')} ${t('إشعارات الهاتف مفعّلة')} · ${pend} ${t('تذكير مجدول')}</span>` : html`<button class="btn" data-act="perm">${ic('bell')} ${t('السماح بإشعارات الهاتف')}</button>`}
          ${exact && exact !== 'granted' ? html`<div class="banner warn section">${t('لضبط التذكير في موعده بالضبط فعّل "المنبهات والتذكيرات" للتطبيق.')} <button class="btn sm" data-act="exact">${t('فتح الإعداد')}</button></div>` : ''}</div>
          <p class="xs muted">${t('التذكيرات تُجدول داخل الهاتف نفسه وتعمل والتطبيق مغلق، وتتحدث تلقائيًا عند أي تعديل في الجدول. ويصلك ملخص حصص اليوم الساعة 7 صباحًا.')}</p>` : html`<div class="section">${perm === 'granted' ? html`<span class="badge green">${ic('check')} ${t('إشعارات الهاتف مفعّلة على هذا الجهاز')}</span>` : perm === 'denied' ? html`<div class="banner err">${t('الإشعارات محظورة في إعدادات المتصفح لهذا الموقع. فعّلها من إعدادات المتصفح أو استخدم رابط التقويم.')}</div>` : html`<button class="btn" data-act="perm">${ic('bell')} ${t('السماح بإشعارات الهاتف')}</button>`}</div>
        <p class="xs muted">${LOCAL ? t('تعمل هذه التنبيهات والتطبيق مفتوح. لضمان التنبيه والتطبيق مغلق أضف مواعيدك إلى تقويم الهاتف من الزر المجاور.') : t('تعمل هذه التنبيهات والتطبيق مفتوح أو مثبّت ويعمل في الخلفية. لضمان التنبيه حتى والتطبيق مغلق، أضف رابط التقويم.')}</p>`}
        <button class="btn sm sec" data-act="test">${t('تجربة التنبيه')}</button></div>
      ${LOCAL ? html`<div class="card"><h3>${ic('calendar')} ${t('إضافة مواعيد الحصص إلى تقويم الهاتف')}</h3>
        <p class="small muted">${t('ينشئ ملف تقويم بكل حصصك ودروسك الفردية وامتحاناتك للأشهر الثلاثة القادمة مع تنبيه قبل كل موعد. افتحه واختر «إضافة الكل» ليُنبهك تقويم الهاتف حتى والتطبيق مغلق. كرر ذلك عند تغيير الجدول.')}</p>
        <button class="btn" data-act="ics">${ic('calendar')} ${t('إنشاء ملف التقويم')}</button></div>` : ''}
      ${LOCAL ? '' : html`<div class="card"><h3>${ic('calendar')} ${t('التذكير عبر تقويم الهاتف (يعمل والتطبيق مغلق)')}</h3>
        <p class="small muted">${t('اشترك مرة واحدة في تقويم حصصك من هاتفك، وسيُنبهك التقويم قبل كل حصة ودرس فردي وامتحان، ويتحدث تلقائيًا عند تعديل الجدول.')}</p>
        ${tok ? html`<input class="input ltr" readonly value="${url}" id="calUrl" style="width:100%;font-size:12px">
          <div class="row section"><a class="btn" href="${url.replace(/^https?:/, 'webcal:')}">${ic('calendar')} ${t('إضافة إلى تقويم الهاتف')}</a><button class="btn sec" data-act="copy">${ic('copy')} ${t('نسخ الرابط')}</button><a class="btn sec" href="https://calendar.google.com/calendar/r?cid=${encodeURIComponent(url.replace(/^https?:/, 'webcal:'))}" target="_blank" rel="noopener">Google Calendar</a></div>
          <div class="row section"><button class="btn sm ghost" data-act="rotate">${t('إنشاء رابط جديد (يُلغي القديم)')}</button><button class="btn sm ghost" data-act="revoke">${t('إيقاف الرابط')}</button></div>
          <p class="xs muted">${t('آيفون: اضغط "إضافة إلى تقويم الهاتف" ثم "اشتراك". أندرويد: افتح Google Calendar من الكمبيوتر ← إضافة تقويم ← من رابط، والصق الرابط. لا تشارك هذا الرابط مع أحد.')}</p>`
          : html`<button class="btn" data-act="rotate">${ic('link')} ${t('إنشاء رابط التقويم')}</button>`}</div>`}
      <div class="card"><h3>${t('أنواع إشعارات مركز الإشعارات')}</h3>${NK.map(([k, l]) => html`<label class="check" style="margin-bottom:6px"><input type="checkbox" data-nk="${k}" ${ns[k] !== false ? 'checked' : ''}> ${t(l)}</label>`)}
        <button class="btn section" data-act="saveNk">${ic('check')} ${t('حفظ')}</button></div></div>`;
    const saveNs = async patch => { await saveMe({ notif_settings: { ...(state.me.notif_settings || {}), ...patch } }); refreshReminders(); };
    $('#remOn', T).onchange = e => saveNs({ reminders: e.target.checked }).then(() => toast(t('تم الحفظ'), 'ok'));
    $('#lead', T).onchange = e => saveNs({ remind_minutes: Number(e.target.value) }).then(() => toast(t('تم الحفظ'), 'ok'));
    bindActions(T, {
      perm: async () => { await askPermission(); reload(); },
      exact: async () => { await window.Native.notifications.openExact(); },
      ics: async () => { try { const r = await fetch('/api/reminders/calendar.ics'); saveFile(new Blob([await r.text()], { type: 'text/calendar' }), 'almoalem-sessions.ics'); } catch (e) { toast(e.message, 'err'); } },
      test: async () => { if (NATIVE) { await window.Native.notifications.schedule([{ id: 999, channelId: 'sessions', title: t('المعلم'), body: t('هكذا سيظهر تذكير الحصة'), schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true } }]); toast(t('سيظهر التنبيه بعد 5 ثوانٍ'), 'ok'); return; } if ('Notification' in window && Notification.permission === 'granted') { const reg = await navigator.serviceWorker?.getRegistration(); const o = { body: t('هكذا سيظهر تذكير الحصة'), icon: 'icons/icon-192.png' }; reg ? reg.showNotification(t('المعلم'), o) : new Notification(t('المعلم'), o); } else toast(t('هكذا سيظهر تذكير الحصة'), 'warn'); },
      rotate: async () => { await post('/api/me/calendar-token', {}, { queue: false }); reload(); },
      revoke: async () => { if (await confirmDialog(t('إيقاف رابط التقويم؟ ستتوقف تذكيرات التقويم.'))) { await del('/api/me/calendar-token', { queue: false }); reload(); } },
      copy: () => { navigator.clipboard?.writeText(url).then(() => toast(t('تم النسخ'), 'ok'), () => { $('#calUrl', T).select(); }); },
      saveNk: async () => { const p = {}; T.querySelectorAll('[data-nk]').forEach(c => { p[c.dataset.nk] = c.checked; }); await saveNs(p); toast(t('تم الحفظ'), 'ok'); },
    });
  }

  if (tab === 'prefs') {
    T.innerHTML = html`<div class="card"><div class="form-grid">
      ${fieldHTML({ name: 'lang', label: t('اللغة'), type: 'select', placeholder: false, options: [['ar', 'العربية'], ['en', 'English']] }, me.lang)}
      ${fieldHTML({ name: 'theme', label: t('المظهر'), type: 'select', placeholder: false, options: [['light', t('فاتح')], ['dark', t('ليلي')]] }, me.theme)}
      ${fieldHTML({ name: 'country_code', label: t('مفتاح الدولة الافتراضي لأرقام واتساب'), hint: t('يُستخدم مع الأرقام المحلية التي تبدأ بصفر') }, me.country_code)}
      ${fieldHTML({ name: 'currency', label: t('رمز العملة') }, me.currency)}</div>
      <div class="row section"><button class="btn" data-act="save">${ic('check')} ${t('حفظ')}</button>${canInstall() ? html`<button class="btn sec" data-act="install">${ic('download')} ${t('تثبيت التطبيق على الجهاز')}</button>` : ''}</div>
      ${LOCAL ? '' : html`<p class="xs muted">${t('للتثبيت على آيفون: افتح الموقع في Safari ← مشاركة ← "إضافة إلى الشاشة الرئيسية". على أندرويد: قائمة Chrome ← "تثبيت التطبيق".')}</p>`}</div>`;
    bindActions(T, {
      save: async () => { const g = n => T.querySelector(`[name=${n}]`).value; await saveMe({ lang: g('lang'), theme: g('theme'), country_code: g('country_code').replace(/\D/g, ''), currency: g('currency') }); setLang(g('lang')); location.reload(); },
      install: () => install(),
    });
  }

  if (tab === 'security') {
    T.innerHTML = html`<div class="grid g2 collapse"><div class="card"><h3>${t('تغيير كلمة المرور')}</h3><form class="stack" id="pw">
      <label class="f">${t('كلمة المرور الحالية')}<input class="input" type="password" name="current" required></label><label class="f">${t('كلمة المرور الجديدة')}<input class="input" type="password" name="password" minlength="8" required></label>
      <button class="btn">${t('تغيير')}</button></form></div>
      <div class="card"><h3>${t('الجلسات')}</h3><div class="stack"><button class="btn sec" data-act="logout">${ic('logout')} ${t('تسجيل الخروج')}</button><button class="btn danger" data-act="all">${t('تسجيل الخروج من كل الأجهزة')}</button></div></div></div>`;
    $('#pw', T).onsubmit = async e => { e.preventDefault(); try { await post('/api/me/password', { current: e.target.current.value, password: e.target.password.value }, { queue: false }); toast(t('تم تغيير كلمة المرور'), 'ok'); e.target.reset(); } catch (err) { toast(err.message, 'err'); } };
    bindActions(T, { logout, all: async () => { if (await confirmDialog(t('تسجيل الخروج من كل الأجهزة؟'))) { await post('/api/me/logout-all', {}, { queue: false }); location.reload(); } } });
  }

  if (tab === 'data') {
    const audit = await get('/api/audit');
    T.innerHTML = html`<div class="grid g2 collapse"><div class="card"><h3>${t('تصدير بياناتي')}</h3><p class="small muted">${t('نسخة كاملة من بياناتك يمكنك الاحتفاظ بها أو استعادتها لاحقًا.')}</p>
        <div class="row"><button class="btn" data-act="json">${ic('download')} ${t('نسخة احتياطية (JSON)')}</button><button class="btn sec" data-act="xlsx">${ic('excel')} ${t('تصدير Excel')}</button></div></div>
      <div class="card"><h3>${t('استعادة نسخة احتياطية')}</h3><p class="small muted">${t('تُدمج النسخة مع بيانات حسابك فقط، وتُستعاد السجلات المحذوفة أو المعدّلة كما كانت وقت النسخ. السجلات المالية لا تُكرر.')}</p>
        <label class="btn sec">${ic('upload')} ${t('اختيار ملف النسخة')}<input type="file" id="imp" accept=".json,application/json" hidden></label></div></div>
      ${LOCAL ? html`<div class="card section"><h3>${ic('shield')} ${t('بيانات هذا الجهاز')}</h3>
        <p class="small muted">${t('كل بياناتك محفوظة على هذا الهاتف فقط. احفظ نسخة احتياطية بانتظام خارج الهاتف (Google Drive أو واتساب أو البريد) حتى لا تضيع البيانات لو ضاع الهاتف أو حُذف التطبيق.')}</p>
        <div class="row"><button class="btn" data-act="dbsave">${ic('download')} ${t('حفظ نسخة كاملة من قاعدة البيانات')}</button><label class="btn sec">${ic('upload')} ${t('استعادة ملف قاعدة بيانات')}<input type="file" id="dbimp" hidden></label></div>
        <h3 class="section">${t('نسخ تلقائية يومية على الجهاز')}</h3><div class="list" id="snaps"></div></div>` : ''}
      <div class="card section"><h3>${t('سجل العمليات المهمة')}</h3><div class="tbl-wrap" style="max-height:50vh;overflow:auto"><table class="tbl"><tbody>${audit.map(a => html`<tr><td class="small nowrap">${fdt(a.at)}</td><td class="small">${a.action}</td><td class="small muted">${a.entity || ''}</td><td class="small">${a.summary || ''}</td></tr>`)}</tbody></table></div></div>`;
    const dl = async (u, n) => { const r = await fetch(u, { credentials: 'same-origin' }); if (!r.ok) return toast(t('تعذر التصدير'), 'err'); download(await r.blob(), n); };
    const L = window.AlmoalemLocal;
    if (LOCAL && L) {
      const snaps = await L.snapshots();
      $('#snaps', T).innerHTML = snaps.length ? snaps.map(k => html`<div class="item" style="cursor:default"><div class="grow">${k}</div><button class="btn sm sec" data-act="snap" data-k="${k}">${t('استعادة')}</button></div>`).join('') : String(html`<p class="muted small">${t('لا توجد نسخ بعد')}</p>`);
      $('#dbimp', T).onchange = async e => {
        const f = e.target.files[0]; if (!f) return;
        if (!(await confirmDialog(t('استبدال كل بيانات التطبيق بمحتوى هذا الملف؟'), { details: t('ستُحفظ نسخة من بياناتك الحالية قبل الاستبدال.') }))) return;
        try { await L.restoreBytes(new Uint8Array(await f.arrayBuffer())); toast(t('تمت الاستعادة'), 'ok'); setTimeout(() => location.reload(), 600); } catch (err) { toast(t('ملف غير صالح'), 'err'); }
      };
    }
    bindActions(T, {
      json: () => dl('/api/export/json', `almoalem-backup-${new Date().toISOString().slice(0, 10)}.json`), xlsx: () => dl('/api/export/xlsx', `almoalem-data-${new Date().toISOString().slice(0, 10)}.xlsx`),
      dbsave: async () => saveFile(new Blob([await L.exportDb()], { type: 'application/x-sqlite3' }), `almoalem-${new Date().toISOString().slice(0, 10)}.db`),
      snap: async ({ k }) => { if (await confirmDialog(`${t('استعادة النسخة التلقائية بتاريخ')} ${k}؟`, { details: t('ستُحفظ نسخة من بياناتك الحالية قبل الاستبدال.') })) { await L.restoreSnapshot(k); toast(t('تمت الاستعادة'), 'ok'); setTimeout(() => location.reload(), 600); } },
    });
    $('#imp', T).onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      let data; try { data = JSON.parse(await f.text()); } catch { return toast(t('ملف غير صالح'), 'err'); }
      if (!(await confirmDialog(t('استعادة هذه النسخة إلى حسابك؟'), { danger: false, details: `${t('تاريخ النسخة')}: ${fdt(data.exported_at)}` }))) return;
      try { const r = await post('/api/import/json', data, { queue: false }); toast(t('تمت الاستعادة'), 'ok'); invalidate('stages', 'grades', 'subjects', 'groups'); } catch (err) { toast(err.message, 'err'); }
    };
  }

  if (tab === 'archive') {
    const ents = [['students', 'الطلاب', r => r.name], ['groups', 'المجموعات', r => r.name], ['exams', 'الامتحانات', r => r.name], ['grades', 'الصفوف', r => r.name], ['subjects', 'المواد', r => r.name], ['homework', 'الواجبات', r => r.title], ['units', 'الوحدات', r => r.name], ['lessons', 'الدروس', r => r.name], ['private_lessons', 'الدروس الفردية', r => r.date], ['sessions', 'الحصص', r => r.date]];
    const lists = await Promise.all(ents.map(([e]) => E.list(e, { archived: 'only' })));
    T.innerHTML = html`<p class="muted small">${t('العناصر المؤرشفة لا تُحذف نهائيًا. يمكنك استعادتها في أي وقت. الحذف النهائي إجراء إداري على الخادم فقط.')}</p>
      ${lists.some(l => l.length) ? ents.map(([e, l, nm], i) => lists[i].length ? html`<div class="card" style="margin-bottom:10px"><h3>${t(l)} (${lists[i].length})</h3><div class="list">${lists[i].map(r => html`<div class="item" style="cursor:default"><div class="grow">${nm(r)}</div><button class="btn sm sec" data-act="restore" data-e="${e}" data-id="${r.id}">${t('استعادة')}</button></div>`)}</div></div>` : '') : html`<div class="card">${empty(t('الأرشيف فارغ'))}</div>`}`;
    bindActions(T, { restore: async ({ e, id }) => { await E.restore(e, id); invalidate('stages', 'grades', 'subjects', 'groups'); toast(t('تمت الاستعادة'), 'ok'); reload(); } });
  }

  if (tab === 'about') T.innerHTML = html`<div class="card" style="text-align:center"><img src="icons/logo-full.png" alt="المعلم – Al Moallem" style="max-width:420px;width:100%">
    <p class="muted">${t('نظام متكامل لإدارة عمل المدرس: الطلاب والمجموعات والحصص والامتحانات والنتائج والتحصيل من مكان واحد.')}</p>
    <div class="credit" style="font-size:14px">Designed by Fawzy Eid · <span class="ltr">0568823265</span></div><p class="xs muted">v1.0</p></div>`;
}
