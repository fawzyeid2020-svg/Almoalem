// Arabic is the source language: t('النص') returns the Arabic text, or its English translation when English is active.
import { EN } from './en.js';

let current = localStorage.getItem('lang') || 'ar';
export const lang = () => current;
export function setLang(l) {
  current = l === 'en' ? 'en' : 'ar';
  try { localStorage.setItem('lang', current); } catch {}
  document.documentElement.lang = current;
  document.documentElement.dir = current === 'ar' ? 'rtl' : 'ltr';
}
// Server error messages are English; shown in Arabic when the interface is Arabic.
const SERVER_AR = {
  'invalid email or password': 'البريد الإلكتروني أو كلمة المرور غير صحيحة', 'email already registered': 'هذا البريد مسجل بالفعل', 'invalid email': 'البريد الإلكتروني غير صالح',
  'password must be at least 8 characters': 'كلمة المرور يجب ألا تقل عن 8 أحرف', 'name is required': 'الاسم مطلوب', 'current password is wrong': 'كلمة المرور الحالية غير صحيحة',
  'invalid or expired link': 'الرابط غير صالح أو انتهت صلاحيته', 'too many attempts, try later': 'محاولات كثيرة، حاول لاحقًا', 'not found': 'غير موجود (ربما حُذف)',
  'invalid reference': 'اختيار غير صالح – تأكد من البيانات المرتبطة', 'duplicate': 'هذا السجل موجود بالفعل', 'conflict': 'عُدّل هذا السجل من جهاز آخر. أعد فتح الصفحة.',
  'id conflict': 'تعارض في المعرف', 'invalid value': 'قيمة غير صالحة', 'financial records cannot be changed': 'لا يمكن تعديل الحركات المالية',
  'amount must be greater than zero': 'المبلغ يجب أن يكون أكبر من صفر', 'already reversed': 'هذه الحركة أُلغيت من قبل', 'cannot reverse a reversal': 'لا يمكن إلغاء قيد إلغاء',
  'enrollment is not active': 'الاشتراك غير نشط', 'same group': 'الطالب في هذه المجموعة بالفعل', 'student already in this group': 'الطالب مسجل في هذه المجموعة بالفعل',
  'invalid fee': 'قيمة اشتراك غير صالحة', 'invalid range': 'فترة غير صالحة', 'choose students or a group': 'اختر طلابًا أو مجموعة', 'student_ids is required': 'اختر طالبًا واحدًا على الأقل',
  'body is required': 'نص الرسالة مطلوب', 'too many students': 'عدد الطلاب كبير جدًا', 'file type not allowed': 'نوع الملف غير مسموح', 'empty file': 'الملف فارغ',
  'file too large': 'الملف كبير جدًا', 'invalid backup file': 'ملف النسخة الاحتياطية غير صالح', 'invalid photo': 'صورة غير صالحة', 'invalid JSON': 'بيانات غير صالحة',
  'server error': 'حدث خطأ في الخادم',
  'subscription expired': 'انتهى الاشتراك – يمكنك عرض بياناتك فقط. فعّل الاشتراك من الإعدادات ← الاشتراك',
  'invalid activation code': 'كود التفعيل غير صحيح', 'this code is for another device': 'هذا الكود لجهاز آخر', 'this code has expired': 'هذا الكود منتهي',
  'current subscription is longer than this code': 'اشتراكك الحالي أطول من مدة هذا الكود', 'email and phone do not match': 'البريد ورقم الهاتف غير مطابقين للحساب',
  'password must be at least 4 characters': 'كلمة المرور يجب ألا تقل عن 4 أحرف', 'forbidden': 'غير مسموح', 'unauthorized': 'سجّل الدخول أولًا', 'invalid date': 'تاريخ غير صالح', 'offline': 'لا يوجد اتصال بالإنترنت',
};
function serverAr(s) {
  if (SERVER_AR[s]) return SERVER_AR[s];
  let m;
  if ((m = s.match(/^score must be between 0 and ([\d.]+)$/))) return `الدرجة يجب أن تكون بين 0 و ${m[1]}`;
  if (/ is required$/.test(s)) return 'يوجد حقل مطلوب لم يُملأ';
  if (/^invalid (date |time )?/.test(s)) return 'قيمة غير صالحة في أحد الحقول';
  return null;
}
export function t(s, vars) {
  let out = current === 'en' ? (EN[s] ?? s) : (EN[s] !== undefined || /[\u0600-\u06FF]/.test(s) ? s : (serverAr(s) ?? s));
  if (vars) out = out.replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m);
  return out;
}
setLang(current);
