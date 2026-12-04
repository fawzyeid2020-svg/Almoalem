// Session reminders for the teacher:
// 1) While the app is open (or installed and running), a phone/browser notification appears N minutes before
//    every group session or private lesson, plus a daily summary of today's lessons.
// 2) For reminders when the app is closed, the teacher subscribes to the calendar feed (Settings → Reminders);
//    the phone calendar then raises the alarm itself.
import { t } from './i18n.js';
import { get } from './api.js';
import { toast, ftime } from './ui.js';
import { state } from './store.js';
import { NATIVE, LOCAL } from './platform.js';

let timer = null, cache = null, cacheAt = 0;
const shown = () => { try { return JSON.parse(localStorage.getItem('rem_shown') || '{}'); } catch { return {}; } };
const mark = k => { const s = shown(); s[k] = Date.now(); for (const [x, v] of Object.entries(s)) if (Date.now() - v > 3 * 864e5) delete s[x]; try { localStorage.setItem('rem_shown', JSON.stringify(s)); } catch {} };

export const lead = () => Number(state.me?.notif_settings?.remind_minutes ?? 30);
export const enabled = () => state.me?.notif_settings?.reminders !== false;

async function notify(title, body, url, tag) {
  toast(`🔔 ${title} – ${body}`, 'warn');
  if (NATIVE) return; // the phone's scheduled notifications already alert outside the app
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    const opts = { body, tag, icon: 'icons/icon-192.png', badge: 'icons/favicon-64.png', dir: document.documentElement.dir, lang: document.documentElement.lang, data: { url }, requireInteraction: true };
    if (reg) await reg.showNotification(title, opts); else new Notification(title, opts);
  } catch {}
}

async function tick() {
  if (!state.me || !enabled()) return;
  try {
    if (!cache || Date.now() - cacheAt > 5 * 60e3) { cache = await get('/api/reminders/upcoming'); cacheAt = Date.now(); }
  } catch { if (!cache) return; }
  const now = Date.now(), L = lead() * 60e3;
  const today = new Date(); const td = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  // daily summary, once per day
  const todays = cache.filter(e => e.date === td && e.start);
  if (todays.length && !shown()['day:' + td]) {
    mark('day:' + td);
    notify(t('حصصك اليوم'), todays.map(e => `${ftime(e.start)} ${e.title}`).join(' · '), '#/schedule', 'day-' + td);
  }
  for (const e of cache) {
    if (!e.start) continue;
    const at = new Date(`${e.date}T${e.start}:00`).getTime();
    const key = `${e.kind}:${e.id}:${e.date}:${e.start}`;
    if (at - now <= L && at - now > -5 * 60e3 && !shown()[key]) {
      mark(key);
      const mins = Math.max(0, Math.round((at - now) / 60e3));
      notify(e.title, `${mins ? t('تبدأ بعد {m} دقيقة', { m: mins }) : t('تبدأ الآن')} · ${ftime(e.start)}${e.place ? ' · ' + e.place : ''}${e.detail ? ' · ' + e.detail : ''}`, e.link, key);
    }
  }
}

// ---------- Android app: notifications scheduled in the phone itself (work while the app is closed) ----------
const nid = k => { let h = 0; for (const c of k) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) % 2000000000 + 1; };
let schedTimer = null;
export async function scheduleNative() {
  if (!NATIVE || !state.me) return;
  const N = window.Native.notifications;
  try {
    const old = (await N.pending()).notifications || [];
    await N.cancel(old.map(n => n.id));
    if (!enabled() || (await N.check()).display !== 'granted') return;
    const ev = await get('/api/reminders/upcoming', { days: 21 });
    const now = Date.now(), L = lead() * 60e3, list = [];
    const byDay = {};
    for (const e of ev) {
      if (!e.start) continue;
      const at = new Date(`${e.date}T${e.start}:00`).getTime();
      (byDay[e.date] = byDay[e.date] || []).push(e);
      if (at - L > now + 5000) list.push({ id: nid(`${e.kind}:${e.id}:${e.date}:${e.start}`), channelId: 'sessions', title: `🔔 ${e.title}`,
        body: `${t('تبدأ بعد {m} دقيقة', { m: lead() })} · ${ftime(e.start)}${e.place ? ' · ' + e.place : ''}${e.detail ? ' · ' + e.detail : ''}`,
        schedule: { at: new Date(at - L), allowWhileIdle: true }, extra: { link: e.link }});
    }
    for (const [d, items] of Object.entries(byDay)) {
      const at = new Date(`${d}T07:00:00`);
      if (at.getTime() > now) list.push({ id: nid('day:' + d), channelId: 'sessions', title: t('حصصك اليوم'), body: items.map(e => `${ftime(e.start)} ${e.title}`).join(' · '),
        schedule: { at, allowWhileIdle: true }, extra: { link: '#/schedule' }});
    }
    list.sort((a, b) => a.schedule.at - b.schedule.at);
    if (list.length) await N.schedule(list.slice(0, 120));
  } catch (e) { console.warn('schedule failed', e); }
}
const rescheduleSoon = () => { clearTimeout(schedTimer); schedTimer = setTimeout(scheduleNative, 1500); };

let nativeInit = false;
export function startReminders() {
  if (NATIVE && !nativeInit) {
    nativeInit = true;
    const N = window.Native.notifications;
    N.createChannel();
    if (!localStorage.getItem('notif_asked')) { try { localStorage.setItem('notif_asked', '1'); } catch {} N.request().then(rescheduleSoon).catch(() => {}); }
    N.onTap(x => { if (x && x.link) location.hash = x.link; });
    window.Native.onResume(rescheduleSoon);
    if (window.AlmoalemLocal) window.AlmoalemLocal.onWrite(p => { if (/\/(sessions|private_lessons|exams|me|groups|reminders)|\/api\/sessions\/generate|\/api\/me/.test(p)) rescheduleSoon(); });
    rescheduleSoon();
  } else if (NATIVE) rescheduleSoon();
  if (timer) clearInterval(timer);
  cache = null;
  setTimeout(tick, 3000);
  timer = setInterval(tick, 30e3);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
}
export const refreshReminders = () => { cache = null; tick(); rescheduleSoon(); };

export async function askPermission() {
  if (NATIVE) { const r = await window.Native.notifications.request(); if (r.display === 'granted') { toast(t('تم تفعيل تنبيهات الحصص'), 'ok'); rescheduleSoon(); return true; } toast(t('لم يتم السماح بالإشعارات من إعدادات الهاتف'), 'err'); return false; }
  if (!('Notification' in window)) { toast(t('هذا المتصفح لا يدعم الإشعارات. ثبّت التطبيق على الشاشة الرئيسية أو استخدم رابط التقويم.'), 'err'); return false; }
  const p = await Notification.requestPermission();
  if (p === 'granted') { toast(t('تم تفعيل تنبيهات الحصص'), 'ok'); return true; }
  toast(t('لم يتم السماح بالإشعارات من إعدادات المتصفح'), 'err'); return false;
}
