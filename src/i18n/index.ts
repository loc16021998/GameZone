import { UI_VI, UI_EN, type UiStrings } from './ui';

export type Lang = 'vi' | 'en';
export const LANGS: Lang[] = ['vi', 'en'];

let current: Lang = 'vi';

export const getLang = () => current;

export function setLang(l: Lang) {
  current = l;
  document.documentElement.lang = l;
  document.title = ui().gameTitle;
}

/** Shared UI strings for the current language. */
export function ui(): UiStrings {
  return current === 'vi' ? UI_VI : UI_EN;
}

/** Replace `{name}` placeholders. */
export function fmt(s: string, params: Record<string, string | number>): string {
  return s.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? `{${k}}`));
}
