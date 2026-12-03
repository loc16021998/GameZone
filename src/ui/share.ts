/**
 * Low-level helpers: browser sniffing for in-app WebViews and a clipboard copy with legacy fallback.
 * The share flows themselves (Web Share → clipboard → manual-copy sheet, image share with timeout)
 * live in ShareSummaryController.ts and ShareSheet.ts.
 * Dev: `?share=sheet` forces the image sheet, `?share=nocopy` makes the clipboard "fail".
 */
export type ShareResult = 'shared' | 'copied' | 'downloaded' | 'cancelled' | 'failed' | 'sheet';

const IN_APP = /FBAN|FBAV|FB_IAB|FBIOS|FB4A|Instagram|Zalo|Line\/|Messenger|TikTok|musical_ly|BytedanceWebview|MicroMessenger|Snapchat/i;

const force = (() => {
  try {
    return new URLSearchParams(location.search).get('share');
  } catch {
    return null;
  }
})();

export function browserEnv() {
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return { inApp: IN_APP.test(ua), ios, mobile: ios || /Android|Mobi/i.test(ua) };
}

export async function copyText(text: string): Promise<ShareResult> {
  if (force === 'nocopy') return 'failed';
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    // old WebViews: no async clipboard (or blocked outside https) → legacy copy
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
      return ok ? 'copied' : 'failed';
    } catch {
      return 'failed';
    }
  }
}
