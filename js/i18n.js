// English is in the code and in concepts.js. Any other language is one file, loaded only when used.
import { CONCEPTS } from './concepts.js';
export const LANGS = { en: 'English', fr: 'Français' };
export let lang = 'en';
let ui = {};
const KEYS = ['n', 'h', 'body', 'ex', 'no', 'q', 'a', 'w', 'src'];
const english = new Map(CONCEPTS.map((c) => [c.id, Object.fromEntries(KEYS.map((k) => [k, c[k]]))]));

export function t(text, values = {}) {
  let s = ui[text] ?? text;
  for (const k in values) s = s.replace(`{${k}}`, () => values[k]);
  return s;
}
export async function loadLang(l) {
  const m = l === 'fr' ? await import('./fr.js') : { ui: {}, concepts: {} };
  ui = m.ui;
  for (const c of CONCEPTS) {
    const en = english.get(c.id), x = m.concepts[c.id];
    // A concept without a translation yet stays in English.
    Object.assign(c, en, x && { ...Object.fromEntries(x.map((v, i) => [KEYS[i], v])), src: [`${en.src[0]} (en anglais)`, en.src[1]] });
  }
  lang = l;
  document.documentElement.lang = l;
}
