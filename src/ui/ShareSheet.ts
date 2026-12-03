/**
 * Last-resort share UI, shown in-page when the browser can't share or download by itself:
 *   - image mode: the PNG as an <img> → long-press → "Save image" (iOS Safari, Zalo/FB/TikTok WebViews)
 *   - text mode: the text in a selectable box → long-press → Copy (clipboard blocked)
 * Both always offer the text too, so the player can paste a caption / the challenge link.
 *
 * The `*Flow` helpers wrap share.ts and pick the right fallback + toast.
 */
import { ui } from '../i18n';
import { el, onTap, tree } from './dom';
import { toast } from './ReportCard';
import { browserEnv } from './share';
import type { SharePayload } from '../systems/LevelSummary';
import { ShareSummaryController, type ShareOutcome } from './ShareSummaryController';

let ctl: ShareSummaryController | null = null;
/** the one share controller of the app (lazy: reads the browser's capabilities on first use) */
export const shareController = () => (ctl ??= new ShareSummaryController());

let current: (() => void) | null = null;

export function closeShareSheet() {
  current?.();
  current = null;
}

export function openShareSheet(layer: HTMLElement, opts: { image?: Blob; text: string }) {
  closeShareSheet();
  const u = ui();
  const card = el('div', 'card share-sheet scrollable');
  const offs: (() => void)[] = [];
  let url = '';
  if (opts.image) {
    card.append(el('div', 'kicker', u.sheetSaveTitle));
    const img = el('img', 'allow-native');
    img.alt = u.reportTitle;
    // a data: URL survives long-press "Save image" inside WebViews where blob: URLs fail
    const reader = new FileReader();
    reader.onload = () => (img.src = String(reader.result));
    reader.onerror = () => {
      url = URL.createObjectURL(opts.image!);
      img.src = url;
    };
    reader.readAsDataURL(opts.image);
    card.append(img, el('p', 'ss-hint', u.sheetSaveHint));
    if (browserEnv().inApp) card.append(el('p', 'ss-hint inapp', u.sheetInApp));
  } else {
    card.append(el('div', 'kicker', u.sheetCopyTitle));
  }
  const ta = el('textarea', 'allow-native scrollable');
  ta.readOnly = true;
  ta.value = opts.text;
  ta.rows = opts.image ? 3 : 7;
  const copy = el('button', 'btn-share', u.sheetCopyBtn);
  card.append(ta, el('p', 'ss-hint', u.sheetCopyHint), copy);
  const close = el('button', 'btn-link', u.close);
  const root = tree(el('div', 'overlay modal share-overlay'), card, close);
  layer.appendChild(root);
  const selectAll = () => {
    ta.focus({ preventScroll: true });
    ta.setSelectionRange(0, ta.value.length);
  };
  ta.addEventListener('focus', selectAll);
  offs.push(
    () => ta.removeEventListener('focus', selectAll),
    onTap(copy, async () => {
      selectAll();
      const r = await shareController().copy({ title: u.gameTitle, text: opts.text });
      toast(layer, r === 'copied' ? u.copied : u.sheetCopyHint);
    }),
    onTap(close, () => closeShareSheet(), 150),
  );
  current = () => {
    offs.forEach((f) => f());
    if (url) URL.revokeObjectURL(url);
    root.remove();
  };
}

function say(layer: HTMLElement, r: ShareOutcome, dare: boolean) {
  const u = ui();
  const msg = r === 'copied' && !dare ? u.copied : shareController().message(r);
  if (msg) toast(layer, msg);
}

/** 📤 the level summary (or any dare text): native share → clipboard → manual-copy sheet. */
export async function summaryShareFlow(layer: HTMLElement, p: SharePayload, c: ShareSummaryController = shareController()): Promise<ShareOutcome> {
  const r = await c.share(p);
  if (r === 'failed') openShareSheet(layer, { text: p.text });
  else say(layer, r, true);
  return r;
}

/** 📸: share the PNG (with the text as caption) → in-page image sheet → download; no image → text. */
export async function shareImageFlow(layer: HTMLElement, blob: Blob | null, fileName: string, text: string) {
  const p = { title: ui().gameTitle, text };
  const { outcome, blob: b } = await shareController().shareImage(p, async () => blob, fileName);
  if (outcome === 'sheet' && b) openShareSheet(layer, { image: b, text });
  else if (outcome === 'failed') openShareSheet(layer, { text });
  else say(layer, outcome, false);
}

/** 📋: clipboard → manual-copy sheet. */
export async function copyFlow(layer: HTMLElement, text: string) {
  const r = await shareController().copy({ title: ui().gameTitle, text });
  if (r === 'failed') openShareSheet(layer, { text });
  else say(layer, r, false);
}

/** ⚔️: native text share → clipboard → manual-copy sheet. */
export async function shareTextFlow(layer: HTMLElement, text: string) {
  await summaryShareFlow(layer, { title: ui().gameTitle, text });
}
