/**
 * ShareSummaryController: quick sharing on phones, with a safe fallback at every step.
 *
 *   share(payload)            1. Web Share API (navigator.share)       → 'shared'
 *                                user closes the sheet (AbortError)     → 'cancelled' (silent)
 *                                share missing / throws anything else   → 2.
 *                             2. Clipboard API (clipboard.writeText)   → 'copied'
 *                             3. legacy execCommand('copy')            → 'copied'
 *                             4. nothing worked                        → 'failed' (the UI opens the manual-copy sheet)
 *   copy(payload)             2 → 3 → 4
 *   shareImage(payload, …)    renders the card PNG (timeout: never freezes the UI), then
 *                             files share (canShare) → 'shared' / 'cancelled';
 *                             phones / in-app browsers without file share → 'sheet' (long-press to save);
 *                             desktop → download + copy the text → 'downloaded';
 *                             no canvas / render failed / timed out → share(payload) (text)
 *
 * A second tap while a share sheet is still open returns 'busy' (navigator.share would throw
 * InvalidStateError). Everything is injectable (ShareEnv) so the logic is unit-tested without a browser.
 * Must be called inside a tap handler (user activation): pre-render images before the tap when possible.
 */
import type { SharePayload } from '../systems/LevelSummary';
import { ui } from '../i18n';
import type { UiStrings } from '../i18n/ui';

export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed' | 'busy' | 'sheet' | 'downloaded';

export interface ShareEnv {
  share?: ((d: ShareData) => Promise<void>) | null;
  canShare?: ((d: ShareData) => boolean) | null;
  writeText?: ((t: string) => Promise<void>) | null;
  /** old WebViews: hidden textarea + execCommand('copy') */
  legacyCopy?: ((t: string) => boolean) | null;
  /** phone or in-app browser: file downloads are unreliable → show the image in-page instead */
  mobile?: boolean;
  /** desktop download of a blob */
  download?: ((b: Blob, name: string) => void) | null;
  makeFile?: ((b: Blob, name: string) => File | null) | null;
}

function legacyCopy(text: string): boolean {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

const IN_APP = /FBAN|FBAV|FB_IAB|FBIOS|FB4A|Instagram|Zalo|Line\/|Messenger|TikTok|musical_ly|BytedanceWebview|MicroMessenger|Snapchat/i;

/** The real browser, every capability feature-checked (never throws). */
export function browserShareEnv(): ShareEnv {
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  let force: string | null = null;
  try {
    force = new URLSearchParams(location.search).get('share'); // dev: ?share=nocopy | sheet | noshare
  } catch {
    /* ignore */
  }
  const ua = nav?.userAgent ?? '';
  const ios = /iPad|iPhone|iPod/.test(ua) || (nav?.platform === 'MacIntel' && (nav?.maxTouchPoints ?? 0) > 1);
  return {
    share: nav && typeof nav.share === 'function' && force !== 'noshare' && force !== 'nocopy' ? (d) => nav.share(d) : null,
    canShare: nav && typeof nav.canShare === 'function' && force !== 'sheet' ? (d) => nav.canShare(d) : null,
    writeText: nav?.clipboard && typeof nav.clipboard.writeText === 'function' && force !== 'nocopy' ? (t) => nav.clipboard.writeText(t) : null,
    legacyCopy: force === 'nocopy' ? null : legacyCopy,
    mobile: force === 'sheet' || ios || IN_APP.test(ua) || /Android|Mobi/i.test(ua),
    download: (b, name) => {
      const url = URL.createObjectURL(b);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    },
    makeFile: (b, name) => {
      try {
        return new File([b], name, { type: 'image/png' });
      } catch {
        return null; // very old WebViews have no File constructor
      }
    },
  };
}

const isAbort = (e: unknown) => (e as { name?: string } | null)?.name === 'AbortError';

export class ShareSummaryController {
  private inFlight = false;

  constructor(
    private env: ShareEnv = browserShareEnv(),
    private opts: { imageTimeoutMs: number } = { imageTimeoutMs: 1500 },
  ) {}

  get busy() {
    return this.inFlight;
  }

  /** Native share → clipboard → legacy copy → 'failed'. */
  async share(p: SharePayload): Promise<ShareOutcome> {
    return this.guard(() => this.shareNow(p));
  }

  /** Clipboard → legacy copy → 'failed'. */
  async copy(p: SharePayload): Promise<ShareOutcome> {
    return this.guard(() => this.copyNow(p.text));
  }

  /**
   * The card as an image. `render` should already be running (pre-rendered on card open);
   * it is awaited at most opts.imageTimeoutMs, then the text share takes over.
   */
  async shareImage(p: SharePayload, render: () => Promise<Blob | null>, fileName: string): Promise<{ outcome: ShareOutcome; blob: Blob | null }> {
    let blob: Blob | null = null;
    const outcome = await this.guard(async () => {
      try {
        blob = await Promise.race([
          Promise.resolve().then(render).catch(() => null),
          new Promise<null>((r) => setTimeout(() => r(null), this.opts.imageTimeoutMs)),
        ]);
      } catch {
        blob = null;
      }
      const b = blob as Blob | null;
      if (!b) return this.shareNow(p);
      const file = this.env.makeFile?.(b, fileName) ?? null;
      let canFiles = false;
      try {
        canFiles = !!(file && this.env.share && this.env.canShare?.({ files: [file] }));
      } catch {
        canFiles = false;
      }
      if (canFiles) {
        try {
          await this.env.share!({ files: [file!], text: p.text, title: p.title });
          return 'shared';
        } catch (e) {
          if (isAbort(e)) return 'cancelled';
        }
      }
      if (this.env.mobile || !this.env.download) return 'sheet';
      try {
        this.env.download(b, fileName);
      } catch {
        return 'sheet';
      }
      await this.copyNow(p.text);
      return 'downloaded';
    });
    return { outcome, blob };
  }

  private async shareNow(p: SharePayload): Promise<ShareOutcome> {
    if (this.env.share) {
      try {
        await this.env.share({ title: p.title, text: p.text });
        return 'shared';
      } catch (e) {
        if (isAbort(e)) return 'cancelled';
        // NotAllowedError (activation lost), TypeError, a share target that failed: copy instead
      }
    }
    return this.copyNow(p.text);
  }

  /** The toast for an outcome ('' = say nothing: cancelled / busy / sheet / failed-with-sheet). */
  message(o: ShareOutcome, u: UiStrings = ui()): string {
    switch (o) {
      case 'shared':
        return u.shared;
      case 'copied':
        return u.copiedChallenge;
      case 'downloaded':
        return u.downloaded;
      default:
        return '';
    }
  }

  private async copyNow(text: string): Promise<ShareOutcome> {
    if (this.env.writeText) {
      try {
        await this.env.writeText(text);
        return 'copied';
      } catch {
        /* blocked (no focus / not https / permissions): legacy copy */
      }
    }
    try {
      if (this.env.legacyCopy?.(text)) return 'copied';
    } catch {
      /* ignore */
    }
    return 'failed';
  }

  private async guard(fn: () => Promise<ShareOutcome>): Promise<ShareOutcome> {
    if (this.inFlight) return 'busy';
    this.inFlight = true;
    try {
      return await fn();
    } catch {
      return 'failed';
    } finally {
      this.inFlight = false;
    }
  }
}
