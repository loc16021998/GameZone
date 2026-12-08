/**
 * Vietnamese spelling of every string in the game (src/**): every accented word is a valid Vietnamese syllable
 * (onset + rhyme + one tone, c/k g/gh ng/ngh rules, stop finals only with sắc / nặng), one tone-placement style
 * (the modern "khóa / hòa / hủy / khỏe", not "khoá / hoà / huỷ / khoẻ"), composed Unicode (NFC), no stray spacing.
 * A typo, a mixed style or a decomposed accent added later fails here.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const files: string[] = [];
const walk = (d: string) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (p.endsWith('.ts')) files.push(p);
  }
};
walk('src');

const VN = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;
const STR = /'((?:\\.|[^'\\\n])*)'|"((?:\\.|[^"\\\n])*)"|`((?:\\.|[^`\\])*)`/g;
/** every Vietnamese string literal of src, with where it is */
const strings: { at: string; s: string }[] = [];
for (const f of files) {
  const src = readFileSync(f, 'utf8');
  for (const m of src.matchAll(STR)) {
    const s = m[1] ?? m[2] ?? m[3];
    if (VN.test(s)) strings.push({ at: `${relative('.', f).replace(/\\/g, '/')}:${src.slice(0, m.index).split('\n').length}`, s });
  }
}

const TONES: Record<string, number> = { '\u0300': 1, '\u0301': 2, '\u0309': 3, '\u0303': 4, '\u0323': 5 };
const ONSETS = ['ngh', 'ng', 'nh', 'ch', 'gh', 'gi', 'kh', 'ph', 'th', 'tr', 'qu', 'b', 'c', 'd', 'đ', 'g', 'h', 'k', 'l', 'm', 'n', 'p', 'r', 's', 't', 'v', 'x'];
const RHYMES = new Set(
  `a ac ach ai am an ang anh ao ap at au ay ăc ăm ăn ăng ăp ăt âc âm ân âng âp ât âu ây e ec em en eng eo ep et ê êch êm ên ênh êp êt êu i ia ich iêc iêm iên iêng iêp iêt iêu im in inh ip it iu o oa oac oach oai oam oan oang oanh oao oap oat oay oăc oăm oăn oăng oăt oc oe oen oeo oet oi om on ong op ot oong ooc ô ôc ôi ôm ôn ông ôp ôt ơ ơi ơm ơn ơp ơt u ua uân uâng uât uây uc uê uêch uênh uêt uêu ui um un ung uôc uôi uôm uôn uông uôt up ut uy uya uych uyên uyêt uyn uynh uyp uyt uyu ư ưa ưc ưi ưng ưt ưu ươc ươi ươm ươn ương ươp ươt ươu ưm ưn y yêm yên yêng yêt yêu`.split(/\s+/),
);
/** interjections / symbols that are not dictionary syllables on purpose */
const WORD_OK = new Set(['đ', 'vàoooo']);

/** null when `word` is a valid Vietnamese syllable, else why not */
export function syllableProblem(word: string): string | null {
  const w = word.toLowerCase();
  if (WORD_OK.has(w)) return null;
  let tone = 0;
  let bare = '';
  for (const ch of w) {
    let base = '';
    for (const c of ch.normalize('NFD')) {
      if (TONES[c]) {
        if (tone) return 'two tones';
        tone = TONES[c];
      } else base += c;
    }
    bare += base.normalize('NFC');
  }
  let onset = ONSETS.find((o) => bare.startsWith(o)) ?? '';
  let rhyme = bare.slice(onset.length);
  if (onset === 'gi' && !/^[aăâeêioôơuưy]/.test(rhyme)) {
    onset = 'g';
    rhyme = bare.slice(1);
  }
  if (onset === 'qu' && !rhyme) return 'qu without a vowel';
  if (!RHYMES.has(rhyme)) return `rhyme "${rhyme}"`;
  if (/(p|t|c|ch)$/.test(rhyme) && tone && tone !== 2 && tone !== 5) return 'stop final with a wrong tone';
  if (onset === 'k' && !/^[ieêy]/.test(rhyme)) return 'k before ' + rhyme[0];
  if (onset === 'c' && /^[ieêy]/.test(rhyme)) return 'c before ' + rhyme[0];
  if ((onset === 'g' || onset === 'ng') && /^[eê]/.test(rhyme)) return `${onset} before ${rhyme[0]} (gh / ngh)`;
  if ((onset === 'gh' || onset === 'ngh') && !/^[ieê]/.test(rhyme)) return `${onset} before ${rhyme[0]}`;
  return null;
}

describe('the syllable checker itself', () => {
  it('accepts real words, rejects typos', () => {
    for (const w of ['Bình', 'Tĩnh', 'Nào', 'Cậu', 'Bé', 'nghỉ', 'khuya', 'giường', 'gì', 'quỹ', 'khóa', 'thuyền', 'oáp']) expect(syllableProblem(w), w).toBeNull();
    for (const w of ['ngé', 'kà', 'cí', 'ghà', 'bìnhh', 'thuơng', 'khoaá', 'mất̀', 'lạp̀']) expect(syllableProblem(w), w).not.toBeNull();
  });
});

describe('Vietnamese spelling across the game', () => {
  it(`found the game's Vietnamese strings (${strings.length})`, () => {
    expect(strings.length).toBeGreaterThan(1500);
  });
  it('every accented word is a valid Vietnamese syllable', () => {
    const bad: string[] = [];
    for (const { at, s } of strings)
      for (const w of s.replace(/\$\{[^}]*\}/g, ' ').match(/[A-Za-zÀ-ỹĐđ]+/g) ?? []) {
        if (!VN.test(w)) continue;
        const why = syllableProblem(w);
        if (why) bad.push(`${at} "${w}": ${why}`);
      }
    expect(bad).toEqual([]);
  });
  it('one tone-placement style: the modern khóa / hòa / hủy / khỏe (quý / quỹ and the "OÁ OÁ" interjection aside)', () => {
    const OLD = /(?<![qQ])(o[àáảãạ]|o[èéẻẽẹ]|u[ỳýỷỹỵ])(?![A-Za-zÀ-ỹĐđ])/i;
    const bad = strings.filter(({ s }) => OLD.test(s) && !/OÁ OÁ OÁ/.test(s)).map(({ at, s }) => `${at}: ${s.slice(0, 60)}`);
    expect(bad).toEqual([]);
  });
  it('composed Unicode (NFC): no decomposed accents that some phone fonts draw apart', () => {
    expect(strings.filter(({ s }) => s !== s.normalize('NFC')).map(({ at }) => at)).toEqual([]);
  });
  it('no space before , . ! ? and a space after , ; (outside numbers, times and links)', () => {
    const bad = strings
      .map(({ at, s }) => ({ at, s: s.replace(/\$\{[^}]*\}/g, 'X') }))
      .filter(({ s }) => / [,!?;](?!\S*\/)/.test(s) || (/[,;](?=[A-Za-zÀ-ỹ])/.test(s) && !/https?:|\d:\d/.test(s)))
      .map(({ at, s }) => `${at}: ${s.slice(0, 60)}`);
    expect(bad).toEqual([]);
  });
});
