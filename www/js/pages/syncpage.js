import { t } from '../i18n.js';
import { html, ic, empty, fdt, toast, bindActions } from '../ui.js';
import { outbox, conflicts, sync, resolveConflict } from '../api.js';
import { head } from './common.js';
import { reload } from '../app.js';

export async function render(root) {
  const [p, c] = await Promise.all([outbox.all(), conflicts.all()]);
  root.innerHTML = html`${head(t('المزامنة'), html`<button class="btn" data-act="sync">${ic('sync')} ${t('مزامنة الآن')}</button>`)}
    <div class="card" style="margin-bottom:12px"><h3>${t('تعديلات بانتظار المزامنة')} (${p.length})</h3>${p.length ? html`<div class="list">${p.map(x => html`<div class="item" style="cursor:default"><div class="grow"><div class="main-t">${x.desc || x.url}</div><div class="sub">${fdt(x.at)} · ${x.method}</div></div></div>`)}</div>` : html`<p class="muted small">${t('كل التعديلات متزامنة')}</p>`}</div>
    <div class="card"><h3>${t('تعارضات تحتاج قرارك')} (${c.length})</h3><p class="small muted">${t('تحدث عندما يُعدَّل نفس السجل من جهاز آخر قبل مزامنة تعديلك.')}</p>
      ${c.length ? html`<div class="list">${c.map(x => html`<div class="item" style="cursor:default;align-items:flex-start"><div class="grow"><div class="main-t">${x.desc || x.url}</div><div class="sub">${fdt(x.at)} · ${x.error || ''}</div>
        <details class="small"><summary>${t('التفاصيل')}</summary><div class="grid g2"><div><b>${t('تعديلك')}</b><pre style="white-space:pre-wrap;font-size:11px">${JSON.stringify(x.body, null, 1)}</pre></div><div><b>${t('الموجود على الخادم')}</b><pre style="white-space:pre-wrap;font-size:11px">${JSON.stringify(x.server, null, 1)}</pre></div></div></details></div>
        <div class="end">${x.status === 409 && x.method === 'PUT' ? html`<button class="btn sm" data-act="mine" data-q="${x.qid}">${t('اعتماد تعديلي')}</button>` : ''}<button class="btn sm sec" data-act="server" data-q="${x.qid}">${t('الإبقاء على الخادم')}</button></div></div>`)}</div>` : html`<p class="muted small">${t('لا توجد تعارضات')}</p>`}</div>`;
  bindActions(root, {
    sync: async () => { await sync(); toast(t('تمت المزامنة'), 'ok'); reload(); },
    mine: async ({ q }) => { try { await resolveConflict(c.find(x => String(x.qid) === q), 'mine'); toast(t('تم اعتماد تعديلك'), 'ok'); } catch (e) { toast(e.message, 'err'); } reload(); },
    server: async ({ q }) => { await resolveConflict(c.find(x => String(x.qid) === q), 'server'); reload(); },
  });
}
