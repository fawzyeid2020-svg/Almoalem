// Where the app runs: web server (default), on-device ("local": data on this phone), and native Android shell.
export const LOCAL = !!window.ALMOALEM_LOCAL;
export const NATIVE = !!(window.Native && window.Native.isNative);
export const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const STANDALONE = window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
export const IOS_BROWSER = LOCAL && !NATIVE && IOS && !STANDALONE;

export function openExternal(url) {
  if (NATIVE) return window.Native.openUrl(url);
  window.open(url, '_blank', 'noopener');
}
export async function saveFile(blob, name) {
  if (NATIVE) return window.Native.saveAndShare(blob, name);
  // iPhone home-screen apps cannot "download": use the share sheet (save to Files, WhatsApp, Drive…).
  if (IOS && navigator.canShare) { const f = new File([blob], name, { type: blob.type || 'application/octet-stream' }); if (navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; } } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
// Prints the current screen (the report modal) – Android print dialog offers "Save as PDF".
export function printPage(name) {
  document.body.classList.add('print-modal');
  const done = () => document.body.classList.remove('print-modal');
  if (NATIVE) { window.Native.print(name).catch(() => {}).finally(() => setTimeout(done, 4000)); return; }
  window.print(); setTimeout(done, 500);
}
