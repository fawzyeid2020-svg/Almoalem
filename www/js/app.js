import { t, setLang, lang } from './i18n.js';
import { html, raw, ic, $, toast, modal, setCurrency, bindActions, fdt, esc, empty, confirmDialog } from './ui.js';
import { get, post, sync, onSyncChange, conflicts, resolveConflict, setUnauthorizedHandler, outbox } from './api.js';
import { state, invalidate } from './store.js';
import { startReminders } from './reminders.js';
import { LOCAL, NATIVE, openExternal, saveFile, IOS_BROWSER } from './platform.js';

export const NAV = [
  ['', 'home', 'الرئيسية'], ['groups', 'groups', 'مجموعاتي'], ['students', 'students', 'الطلاب'], ['grades', 'grades', 'الصفوف الدراسية'],
  ['subjects', 'subjects', 'المواد'], ['curriculum', 'curriculum', 'المنهج والدروس'], ['plan', 'plan', 'خطتي الأسبوعية'], ['schedule', 'calendar', 'جدول الحصص'],
  ['attendance', 'attendance', 'الحضور والغياب'], ['exams', 'exams', 'الامتحانات والتقييمات'], ['homework', 'homework', 'الواجبات'], ['private', 'private', 'الدروس الفردية'],
  ['finance', 'money', 'الاشتراكات والتحصيل'], ['reports', 'reports', 'التقارير'], ['notifications', 'bell', 'الإشعارات'], ['whatsapp', 'wa', 'واتساب أولياء الأمور'], ['settings', 'settings', 'الإعدادات'],
];
const BOTTOM = [['', 'home', 'الرئيسية'], ['groups', 'groups', 'مجموعاتي'], ['attendance', 'attendance', 'الحضور'], ['students', 'students', 'الطلاب']];

const PAGES = {
  '': () => import('./pages/dashboard.js'), groups: () => import('./pages/groups.js'), students: () => import('./pages/students.js'),
  grades: () => import('./pages/grades.js'), subjects: () => import('./pages/subjects.js'), curriculum: () => import('./pages/curriculum.js'),
  plan: () => import('./pages/plan.js'), schedule: () => import('./pages/schedule.js'), sessions: () => import('./pages/schedule.js'),
  attendance: () => import('./pages/attendance.js'), exams: () => import('./pages/exams.js'), homework: () => import('./pages/homework.js'),
  private: () => import('./pages/private.js'), finance: () => import('./pages/finance.js'), reports: () => import('./pages/reports.js'),
  notifications: () => import('./pages/notifications.js'), whatsapp: () => import('./pages/whatsapp.js'), settings: () => import('./pages/settings.js'),
  search: () => import('./pages/search.js'), sync: () => import('./pages/syncpage.js'),
};

const root = document.getElementById('app');

function applyPrefs(me) {
  setLang(me?.lang || lang());
  document.documentElement.dataset.theme = me?.theme || localStorage.getItem('theme') || 'light';
  try { localStorage.setItem('theme', document.documentElement.dataset.theme); } catch {}
  setCurrency(me?.currency);
}

// ---------------- auth screens ----------------
const CREDIT = html`<div class="credit">Designed by Fawzy Eid · <span class="ltr">0568823265</span></div>`;
function authShell(inner) {
  root.innerHTML = html`<div class="auth"><div class="auth-card">
    <div class="auth-logo"><img src="icons/icon-192.png" alt=""><div class="bn">المعلم</div><div class="be">AL MOALLEM</div><div class="tag">Your Teaching, Organized &amp; Smarter</div></div>
    <div class="card">${inner}</div>
    <div class="row" style="justify-content:center;margin-top:10px"><button class="btn ghost sm" id="langBtn">${lang() === 'ar' ? 'English' : 'العربية'}</button></div>
    ${CREDIT}</div></div>`;
  $('#langBtn').onclick = () => { setLang(lang() === 'ar' ? 'en' : 'ar'); route(); };
}

function loginPage() {
  authShell(html`<form id="f" class="stack">
    <h2 style="font-size:20px;font-weight:800">${t('تسجيل الدخول')}</h2>
    ${IOS_BROWSER ? html`<div class="banner warn small">${ic('download')} ${t('للتثبيت على الآيفون: اضغط زر المشاركة في Safari ثم «إضافة إلى الشاشة الرئيسية»، وافتح التطبيق من أيقونته وأنشئ حسابك هناك. البيانات المحفوظة داخل Safari منفصلة عن التطبيق المثبّت.')}</div>` : ''}
    ${LOCAL ? html`<div class="banner info small">${t('أول مرة؟ أنشئ حسابك. كل بياناتك محفوظة على هذا الجهاز فقط.')} <a class="btn sm" href="#/register">${t('إنشاء حساب')}</a></div>` : ''}
    <label class="f">${t('البريد الإلكتروني')}<input class="input" name="email" type="email" dir="ltr" autocomplete="email" required></label>
    <label class="f">${t('كلمة المرور')}<input class="input" name="password" type="password" autocomplete="current-password" required></label>
    <button class="btn">${t('دخول')}</button>
    <div class="row between small"><a href="#/forgot">${t('نسيت كلمة المرور؟')}</a><a href="#/register">${t('إنشاء حساب جديد')}</a></div></form>`);
  $('#f').onsubmit = async e => {
    e.preventDefault(); const f = e.target;
    try { state.me = await post('/api/auth/login', { email: f.email.value, password: f.password.value }, { queue: false }); applyPrefs(state.me); location.hash = '#/'; boot(); }
    catch (err) { toast(err.message, 'err'); }
  };
}
function registerPage() {
  authShell(html`<form id="f" class="stack">
    <h2 style="font-size:20px;font-weight:800">${t('إنشاء حساب مدرس')}</h2>
    <label class="f">${t('اسم المدرس')} *<input class="input" name="name" required></label>
    <label class="f">${t('البريد الإلكتروني')} *<input class="input" name="email" type="email" dir="ltr" required></label>
    <label class="f">${t('رقم الهاتف')}${LOCAL ? ' *' : ''}<input class="input" name="phone" type="tel" dir="ltr" ${LOCAL ? raw('required') : ''}></label>
    <label class="f">${t('التخصص')}<input class="input" name="specialty"></label>
    <div class="grid g2"><label class="f">${t('الدولة (مفتاح واتساب)')}<select class="input" name="country_code">
      <option value="20">🇪🇬 مصر +20</option><option value="971">🇦🇪 الإمارات +971</option><option value="966">🇸🇦 السعودية +966</option><option value="965">🇰🇼 الكويت +965</option>
      <option value="974">🇶🇦 قطر +974</option><option value="968">🇴🇲 عُمان +968</option><option value="973">🇧🇭 البحرين +973</option><option value="962">🇯🇴 الأردن +962</option></select></label>
    <label class="f">${t('العملة')}<input class="input" name="currency" value="ج.م"></label></div>
    <label class="f">${t('كلمة المرور')} * <span class="muted xs">${LOCAL ? t('4 أحرف أو أرقام على الأقل') : t('8 أحرف على الأقل')}</span><input class="input" name="password" type="password" autocomplete="new-password" minlength="${LOCAL ? 4 : 8}" required></label>
    ${LOCAL ? html`<p class="xs muted" style="margin:0">${t('احفظ رقم الهاتف المسجل: ستحتاجه مع البريد لو نسيت كلمة المرور.')}</p>` : ''}
    <button class="btn">${t('إنشاء الحساب')}</button>
    <div class="small"><a href="#/login">${t('لديك حساب؟ سجّل الدخول')}</a></div></form>`);
  const f = $('#f');
  f.country_code.onchange = () => { f.currency.value = { 20: 'ج.م', 971: 'د.إ', 966: 'ر.س', 965: 'د.ك', 974: 'ر.ق', 968: 'ر.ع', 973: 'د.ب', 962: 'د.أ' }[f.country_code.value] || ''; };
  f.onsubmit = async e => {
    e.preventDefault();
    const b = Object.fromEntries(new FormData(f)); b.lang = lang();
    try { state.me = await post('/api/auth/register', b, { queue: false }); applyPrefs(state.me); location.hash = '#/settings/setup'; boot(); }
    catch (err) { toast(err.message, 'err'); }
  };
}
function forgotPage() {
  if (LOCAL) return localForgotPage();
  authShell(html`<form id="f" class="stack"><h2 style="font-size:20px;font-weight:800">${t('استعادة كلمة المرور')}</h2>
    <p class="muted small" style="margin:0">${t('أدخل بريدك وسنرسل لك رابطًا لإعادة تعيين كلمة المرور.')}</p>
    <label class="f">${t('البريد الإلكتروني')}<input class="input" name="email" type="email" dir="ltr" required></label>
    <button class="btn">${t('إرسال الرابط')}</button><a class="small" href="#/login">${t('العودة لتسجيل الدخول')}</a></form>`);
  $('#f').onsubmit = async e => { e.preventDefault(); try { await post('/api/auth/forgot', { email: e.target.email.value }, { queue: false }); toast(t('إذا كان البريد مسجلًا فستصلك رسالة خلال دقائق'), 'ok'); } catch (err) { toast(err.message, 'err'); } };
}
function localForgotPage() {
  authShell(html`<form id="f" class="stack"><h2 style="font-size:20px;font-weight:800">${t('استعادة كلمة المرور')}</h2>
    <p class="muted small" style="margin:0">${t('أدخل البريد ورقم الهاتف المسجلين في حسابك، ثم كلمة المرور الجديدة.')}</p>
    <label class="f">${t('البريد الإلكتروني')}<input class="input" name="email" type="email" dir="ltr" required></label>
    <label class="f">${t('رقم الهاتف')}<input class="input" name="phone" type="tel" dir="ltr" required></label>
    <label class="f">${t('كلمة المرور الجديدة')}<input class="input" name="password" type="password" minlength="4" required></label>
    <button class="btn">${t('حفظ')}</button><a class="small" href="#/login">${t('العودة لتسجيل الدخول')}</a></form>`);
  $('#f').onsubmit = async e => { e.preventDefault(); const f = e.target;
    try { await post('/api/auth/local-reset', { email: f.email.value, phone: f.phone.value, password: f.password.value }, { queue: false }); toast(t('تم تغيير كلمة المرور، سجّل الدخول'), 'ok'); location.hash = '#/login'; } catch (err) { toast(err.message, 'err'); } };
}
function resetPage(token) {
  authShell(html`<form id="f" class="stack"><h2 style="font-size:20px;font-weight:800">${t('تعيين كلمة مرور جديدة')}</h2>
    <label class="f">${t('كلمة المرور الجديدة')}<input class="input" name="password" type="password" minlength="8" required></label>
    <button class="btn">${t('حفظ')}</button></form>`);
  $('#f').onsubmit = async e => { e.preventDefault(); try { await post('/api/auth/reset', { token, password: e.target.password.value }, { queue: false }); toast(t('تم تغيير كلمة المرور، سجّل الدخول'), 'ok'); location.hash = '#/login'; } catch (err) { toast(err.message, 'err'); } };
}

// ---------------- shell ----------------
function shell() {
  const me = state.me;
  root.innerHTML = html`<div class="app">
    <aside class="sidebar" id="side">
      <div class="brand"><img src="icons/icon-192.png" alt=""><div><div class="bn">المعلم</div><div class="be">AL MOALLEM</div></div></div>
      <nav class="nav" id="nav">${NAV.map(([p, i, l]) => html`<a href="#/${p}" data-p="${p}">${ic(i)}<span>${t(l)}</span>${p === 'notifications' ? html`<span class="badge red hidden" id="navBadge"></span>` : ''}</a>`)}</nav>
      <div class="side-foot"><div class="bold" style="color:var(--text)">${me.name}</div><div class="ltr">${me.email}</div><div style="margin-top:6px">Designed by Fawzy Eid · <span class="ltr">0568823265</span></div></div>
    </aside>
    <div class="main">
      <header class="topbar">
        <button class="iconbtn" id="menuBtn" aria-label="${t('القائمة')}">${ic('menu')}</button>
        <img class="mlogo" src="icons/icon-192.png" alt="">
        <div class="title grow" id="pageTitle"></div>
        <span class="badge amber offline-pill">${ic('cloudOff')} ${t('بدون اتصال')}</span>
        <a class="iconbtn hidden" id="syncBtn" href="#/sync" title="${t('المزامنة')}">${ic('sync')}<span class="dot" id="syncDot"></span></a>
        <a class="iconbtn" href="#/search" aria-label="${t('بحث')}">${ic('search')}</a>
        <a class="iconbtn" href="#/notifications" aria-label="${t('الإشعارات')}">${ic('bell')}<span class="dot hidden" id="notifDot"></span></a>
      </header>
      <div id="licBanner"></div>
      <main class="content" id="view"></main>
    </div>
    <nav class="bottomnav">${BOTTOM.map(([p, i, l]) => html`<a href="#/${p}" data-p="${p}">${ic(i)}<span>${t(l)}</span></a>`)}<a href="#" id="moreBtn">${ic('more')}<span>${t('المزيد')}</span></a></nav>
  </div>`;
  const side = $('#side');
  const toggle = open => {
    side.classList.toggle('open', open);
    let s = $('.scrim'); if (open && !s) { s = document.createElement('div'); s.className = 'scrim'; s.onclick = () => toggle(false); document.body.append(s); }
    if (!open && s) s.remove();
  };
  $('#menuBtn').onclick = () => toggle(!side.classList.contains('open'));
  $('#moreBtn').onclick = e => { e.preventDefault(); toggle(true); };
  $('#nav').onclick = () => toggle(false);
  if (window.innerWidth > 900) $('#menuBtn').classList.add('hidden');
  refreshBadges();
  refreshLicense();
}

// Subscription banner (phone app): trial days left, or expired → view-only.
export async function refreshLicense() {
  if (!LOCAL) return;
  const box = $('#licBanner'); if (!box) return;
  let s; try { s = await get('/api/license'); } catch { return; }
  state.license = s;
  const link = html`<a class="btn sm" href="#/settings/subscription">${t('تفعيل الاشتراك')}</a>`;
  if (s.state === 'trial') box.innerHTML = html`<div class="banner info" style="margin:10px 18px 0">${ic('clock')} ${t('فترة تجريبية مجانية – باقي {d} يوم', { d: s.days_left })} ${link}</div>`;
  else if (s.state === 'active' && s.days_left <= 7) box.innerHTML = html`<div class="banner warn" style="margin:10px 18px 0">${ic('clock')} ${t('اشتراكك ينتهي خلال {d} يوم', { d: s.days_left })} ${link}</div>`;
  else if (s.state === 'expired') box.innerHTML = html`<div class="banner err" style="margin:10px 18px 0">${ic('alert')} ${t('انتهى الاشتراك. بياناتك محفوظة ويمكنك عرضها وتصديرها، لكن الإضافة والتعديل متوقفان حتى التجديد.')} ${link}</div>`;
  else if (s.state === 'clock') box.innerHTML = html`<div class="banner err" style="margin:10px 18px 0">${ic('alert')} ${t('تاريخ الهاتف غير صحيح. اضبط التاريخ والوقت تلقائيًا من إعدادات الهاتف.')}</div>`;
  else box.innerHTML = '';
}
window.addEventListener('license-blocked', () => refreshLicense());

export async function refreshBadges() {
  try {
    const n = await get('/api/notifications');
    const unread = n.filter(x => !x.read).length;
    const dot = $('#notifDot'), nb = $('#navBadge');
    if (dot) { dot.textContent = unread > 99 ? '99+' : unread; dot.classList.toggle('hidden', !unread); }
    if (nb) { nb.textContent = unread; nb.classList.toggle('hidden', !unread); }
  } catch {}
}

onSyncChange(({ pending, conflicts: c }) => {
  const b = $('#syncBtn'), d = $('#syncDot');
  if (!b) return;
  b.classList.toggle('hidden', !pending && !c);
  d.textContent = pending + c;
  d.style.background = c ? 'var(--red)' : 'var(--amber)';
});

let currentPage = null;
export function setTitle(s) { const el = $('#pageTitle'); if (el) el.textContent = s; document.title = `${s} · ${t('المعلم')}`; }

async function route() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, query] = h.split('?');
  const parts = path.split('/').filter(Boolean);
  const pub = { login: loginPage, register: registerPage, forgot: forgotPage };
  if (parts[0] === 'reset') return resetPage(parts[1]);
  if (!state.me) { (pub[parts[0]] || loginPage)(); return; }
  if (pub[parts[0]]) { location.hash = '#/'; return; }
  if (!$('#view')) shell();
  const key = parts[0] || '';
  document.querySelectorAll('[data-p]').forEach(a => a.classList.toggle('active', a.dataset.p === key));
  const loader = PAGES[key];
  const view = $('#view');
  if (!loader) { view.innerHTML = empty(t('الصفحة غير موجودة')); return; }
  const token = Symbol(); currentPage = token;
  view.innerHTML = html`<div class="empty">${t('جارٍ التحميل…')}</div>`;
  try {
    const mod = await loader();
    if (currentPage !== token) return;
    const fresh = document.createElement('div');
    view.replaceWith(fresh); fresh.id = 'view'; fresh.className = 'content';
    await mod.render(fresh, parts.slice(1), new URLSearchParams(query || ''), key);
    window.scrollTo(0, 0);
  } catch (err) {
    if (err.status === 401) return;
    console.error(err);
    if (currentPage === token && $('#view')) $('#view').innerHTML = html`<div class="card">${empty(err.status === 0 ? t('لا يوجد اتصال بالإنترنت، ولا توجد نسخة محفوظة من هذه الصفحة بعد.') : (err.message || t('حدث خطأ غير متوقع')), 'alert')}</div>`;
  }
}
export const go = h => { if (location.hash === h) route(); else location.hash = h; };
export const reload = () => route();

async function boot() {
  try { state.me = await get('/api/me'); applyPrefs(state.me); }
  catch (e) {
    if (e.status === 0) { // offline: use last known profile so the app keeps working
      try { state.me = JSON.parse(localStorage.getItem('me') || 'null'); } catch {}
    } else state.me = null;
  }
  if (state.me) { try { localStorage.setItem('me', JSON.stringify({ id: state.me.id, name: state.me.name, email: state.me.email, lang: state.me.lang, theme: state.me.theme, currency: state.me.currency, country_code: state.me.country_code })); } catch {} }
  root.innerHTML = '';
  route();
  sync();
  if (state.me) startReminders();
}
setUnauthorizedHandler(() => { if (state.me) { state.me = null; try { localStorage.removeItem('me'); } catch {} invalidate('stages', 'grades', 'subjects', 'groups'); location.hash = '#/login'; root.innerHTML = ''; route(); } });

export async function logout() {
  const pending = (await outbox.all()).length;
  if (pending && !(await confirmDialog(t('توجد تعديلات لم تُزامن بعد وستُفقد عند الخروج. هل تريد الخروج؟')))) return;
  await post('/api/auth/logout', {}, { queue: false }).catch(() => {});
  await outbox.clear().catch(() => {});
  state.me = null; try { localStorage.removeItem('me'); } catch {}
  invalidate('stages', 'grades', 'subjects', 'groups');
  if ('caches' in window) { const ks = await caches.keys(); await Promise.all(ks.filter(k => k.startsWith('almoalem-api')).map(k => caches.delete(k))); }
  location.hash = '#/login'; root.innerHTML = ''; route();
}
export { applyPrefs };

const setOnline = () => document.documentElement.classList.toggle('is-offline', !LOCAL && !navigator.onLine);
if (!LOCAL) {
  window.addEventListener('online', () => { setOnline(); toast(t('عاد الاتصال – تتم المزامنة'), 'ok'); });
  window.addEventListener('offline', () => { setOnline(); toast(t('أنت الآن بدون اتصال. ستُحفظ التعديلات وتُزامن لاحقًا.'), 'warn'); });
}
setOnline();
// Phone app: external links (WhatsApp, learning links) open in their own apps; attachments are opened/shared from the device store.
if (LOCAL) document.addEventListener('click', async e => {
  const a = e.target.closest('a[href]'); if (!a) return;
  const href = a.getAttribute('href');
  if (/^https?:\/\//.test(href) && !href.startsWith(location.origin)) { if (NATIVE) { e.preventDefault(); openExternal(href); } return; }
  if (href.startsWith('/api/attachments/')) {
    e.preventDefault();
    try { const r = await fetch(href); const blob = await r.blob(); const name = a.textContent.trim().split('\n')[0] || 'file';
      if (NATIVE) await saveFile(blob, name); else window.open(URL.createObjectURL(blob), '_blank'); } catch (err) { toast(err.message, 'err'); }
  }
}, true);
if (NATIVE) window.Native.onBack(() => {
  const m = document.querySelectorAll('.modal-bg'); if (m.length) { m[m.length - 1].querySelector('[data-close]')?.click(); return; }
  const sd = document.querySelector('.sidebar.open'); if (sd) { document.querySelector('.scrim')?.click(); return; }
  if (!location.hash || location.hash === '#/' || location.hash === '#/login') window.Native.exit(); else history.back();
});
window.addEventListener('hashchange', route);

let deferredInstall = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; });
export const canInstall = () => !!deferredInstall;
export async function install() { if (!deferredInstall) return false; deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; return true; }

if ('serviceWorker' in navigator && !NATIVE) window.addEventListener('load', () => navigator.serviceWorker.register(LOCAL ? 'sw.js' : '/sw.js').catch(() => {}));
// Phone web app (iPhone): ask the browser to keep the on-device data permanently.
if (LOCAL && !NATIVE && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
boot();
