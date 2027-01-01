// Draws the three slides of a concept (1080 x 1350, JPEG) and writes its caption.
// Same design as the Figma template. Everything comes from the app's own data: js/concepts.js and js/fr.js.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { spawn } from 'node:child_process'; import { pathToFileURL, fileURLToPath } from 'node:url';
import { CONCEPTS } from '../js/concepts.js';
import * as FR from '../js/fr.js';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const font = f => pathToFileURL(path.join(ROOT, f)).href;

// topic: name, background, text colour, two hashtags
const TOPICS = {
  phil: ['Philosophy', '#d62f21', '#fff', '#philosophy #thinking'], psy: ['Psychology', '#f9a9c5', '#1a1a3e', '#psychology #mind'],
  eco: ['Economics', '#ffc72c', '#1a1a3e', '#economics #money'], sci: ['History of science', '#1f5fd0', '#fff', '#science #historyofscience'],
  art: ['Art', '#ff8b2b', '#1a1a3e', '#art #arthistory'], life: ['Nature', '#1c7c54', '#fff', '#nature #biology'],
  math: ['Mathematics', '#5138a8', '#fff', '#maths #mathematics'], lang: ['Language', '#8fd5ea', '#1a1a3e', '#language #linguistics'],
  geo: ['Earth and space', '#0f6673', '#fff', '#space #earth'], bod: ['The human body', '#ffb59e', '#1a1a3e', '#humanbody #biology'],
  inv: ['Inventions', '#c8da4f', '#1a1a3e', '#inventions #design'], hist: ['History', '#84472a', '#fff', '#history #todayilearned'],
  mus: ['Music', '#9a3aa8', '#fff', '#music #musictheory'],
};
const WORDS = {
  en: { call: 'A, B or C? The answer is in the caption.', sign: 'Reconnaissance: one illustrated idea a day, free. Link in bio.',
    read: 'Read it, pick A, B or C, then check here.', answer: 'Answer: ', app: 'One illustrated idea a day, in three minutes, free and with no account: link in bio.', tags: '#learnsomethingnew' },
  fr: { call: 'A, B ou C\u00a0? La réponse est en légende.', sign: 'Reconnaissance\u00a0: une idée illustrée par jour, gratuite. Lien en bio.',
    read: 'Lisez, choisissez A, B ou C, puis vérifiez ici.', answer: 'Réponse\u00a0: ', app: 'Une idée illustrée par jour, en trois minutes, gratuite et sans compte\u00a0: lien en bio.', tags: '#culturegenerale' },
};
export const ids = CONCEPTS.map(c => c.id);
// The answers in the order the app shows them; the right one is the first in the data.
const order = id => { const h = [...id].reduce((a, x) => a + x.charCodeAt(0), 0) % 3; return [h, (h + 1) % 3, (h + 2) % 3]; };
export function post(id, lang = 'en') {
  const c = CONCEPTS.find(x => x.id === id); if (!c) throw new Error(`There is no concept called "${id}".`);
  const f = lang === 'fr' && FR.concepts[id], [name, bg, on, tags] = TOPICS[c.t], w = WORDS[lang];
  const [n, h, body, , , q, a, why] = f || [c.n, c.h, c.body, 0, 0, c.q, c.a, c.w];
  const o = order(id), right = 'ABC'[o.indexOf(0)];
  const dot = s => /[.?!]$/.test(s) ? s : s + '.';
  return { id, lang, title: n, hook: h, body, question: q, answers: o.map(k => a[k]), topic: lang === 'fr' ? FR.ui[name] : name, bg, on, art: c.art, artBg: c.bg, words: w,
    caption: [n, h, '', w.read, '', `${w.answer}${right}. ${dot(a[0])} ${why}`, '', w.app, '', `${lang === 'fr' ? '' : tags + ' '}${w.tags}`].join('\n') };
}

const CSS = `
@font-face{font-family:"Dela Gothic One";src:url("${font('fonts/dela-latin-ext.woff2')}");unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113}
@font-face{font-family:"Dela Gothic One";src:url("${font('fonts/dela-latin.woff2')}");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+2000-201F,U+2021-206F,U+20AC,U+2122}
@font-face{font-family:"Instrument Sans";font-weight:400 700;src:url("${font('fonts/instrument-sans-normal-latin-ext.woff2')}");unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113}
@font-face{font-family:"Instrument Sans";font-weight:400 700;src:url("${font('fonts/instrument-sans-normal-latin.woff2')}");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+2000-201F,U+2021-206F,U+20AC,U+2122}
@font-face{font-family:"Extra";src:url("${font('instagram/extra.woff2')}")}
:root{--i:#1a1a3e;--r:#d62f21;--y:#ffc72c;--b:#1f5fd0;--p:#f9a9c5;--w:#fff;--gr:#1c7c54}
*{box-sizing:border-box;margin:0}body{width:3240px;height:1350px;display:flex;font-family:"Instrument Sans","Extra",sans-serif;color:var(--i)}
section{width:1080px;height:1350px;flex:none;display:flex;flex-direction:column;overflow:hidden;position:relative}
h1,h2,b{font-family:"Dela Gothic One","Extra",sans-serif;font-weight:400}
.window{flex:1 1 0;min-height:0;display:flex;align-items:center;overflow:hidden}
.art{display:block;width:1008px;height:945px;flex:none}
.art .i{fill:var(--i)}.art .r{fill:var(--r)}.art .y{fill:var(--y)}.art .b{fill:var(--b)}.art .p{fill:var(--p)}.art .w{fill:var(--w)}.art .g{fill:var(--gr)}
.art .s,.art .sw{fill:none;stroke:var(--i);stroke-width:7}.art .sw{stroke:#fff}
.cover{padding:36px 36px 40px;gap:30px}.cover .cap{flex:none;min-height:299px;display:flex;gap:24px;align-items:center}
.cover .text{flex:1}.cover h1{font-size:70px;line-height:75px;text-wrap:balance}.cover p{font-size:38px;line-height:48px;font-weight:500;margin-top:14px;text-wrap:pretty}
.cap svg{width:66px;height:156px;flex:none}
.idea{background:#fff;padding:54px 36px 36px;gap:34px}.idea .body{flex:none;padding:0 24px;display:flex;flex-direction:column;gap:24px}
.chip{align-self:flex-start;padding:8px 22px 10px;font-size:32px;line-height:40px;font-weight:600}
.idea p{font-size:37px;line-height:51px;text-wrap:pretty}.idea p.first{font-size:44px;line-height:57px;font-weight:500}
.ask{background:var(--i);color:#fff;padding:84px 60px 64px;justify-content:space-between}.ask h2{font-size:66px;line-height:74px;margin-bottom:58px;text-wrap:balance}
.opt{border:4px solid #fff;min-height:160px;padding:30px 32px 32px;display:flex;gap:30px;align-items:center;font-size:42px;line-height:52px;font-weight:500}.opt+.opt{margin-top:22px}
.opt b{font-size:48px;line-height:52px;color:var(--y);width:46px;flex:none}.opt span{text-wrap:pretty}
.foot{display:flex;gap:30px;align-items:center;font-size:32px;line-height:42px}.foot svg{width:66px;height:156px;flex:none}.foot strong{display:block;font-size:38px;line-height:48px;font-weight:600;color:var(--y);margin-bottom:8px}`;
const match = lit => `<svg viewBox="-1 -6 14 40"><path d="M4 11h4v22h-4z" fill="#fff" stroke="#1a1a3e"/>${lit ? '<path d="M6-5Q14.5 4 11 10q-5 5-10 0Q-1.5 4 6-5Z" fill="#ffc72c" stroke="#1a1a3e" stroke-width="1.2"/><path d="M6 3q4 4 2 7-2 2-4 0-2-3 2-7Z" fill="#d62f21"/>' : '<ellipse cx="6" cy="6.5" rx="4.5" ry="5" fill="#d62f21" stroke="#fff" stroke-width="1.3"/>'}</svg>`;
export function html(p) {
  const art = `<div class="window"><svg class="art" viewBox="0 0 320 300"><rect class="${p.artBg}" width="320" height="300"/>${p.art}</svg></div>`;
  return `<!doctype html><html lang="${p.lang}"><meta charset="utf-8"><style>${CSS}</style><body>
<section class="cover" style="background:${p.bg};color:${p.on}">${art}<div class="cap"><div class="text"><h1>${p.title}</h1><p>${p.hook}</p></div>${match(false)}</div></section>
<section class="idea"><div class="body"><div class="chip" style="background:${p.bg};color:${p.on}">${p.topic}</div>${p.body.map((t, i) => `<p${i ? '' : ' class="first"'}>${t}</p>`).join('')}</div>${art}</section>
<section class="ask"><div><h2>${p.question}</h2>${p.answers.map((t, i) => `<div class="opt"><b>${'ABC'[i]}</b><span>${t}</span></div>`).join('')}</div><div class="foot">${match(true)}<div><strong>${p.words.call}</strong>${p.words.sign}</div></div></section></body></html>`;
}

// Chrome is already on GitHub's machines. It is driven directly, so there is nothing to install.
export async function openChrome() {
  const bin = [process.env.CHROME_BIN, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(x => x && fs.existsSync(x));
  if (!bin) throw new Error('Chrome was not found on this machine.');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'slides-'));
  const proc = spawn(bin, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', '--remote-debugging-port=0', `--user-data-dir=${dir}/profile`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const address = await new Promise((ok, no) => { let s = ''; const t = setTimeout(() => no(new Error('Chrome did not start.')), 60e3);
    proc.stderr.on('data', d => { s += d; const m = /ws:\/\/\S+/.exec(s); if (m) { clearTimeout(t); ok(m[0]); } }); proc.on('exit', () => { clearTimeout(t); no(new Error('Chrome stopped at the start. ' + s.slice(-300))); }); });
  const ws = new WebSocket(address); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('Chrome does not answer.')); });
  let n = 0; const wait = new Map(), events = [];
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const [ok, no] = wait.get(m.id); wait.delete(m.id); m.error ? no(new Error(m.error.message)) : ok(m.result); } else for (const x of [...events]) if (x.name === m.method) { events.splice(events.indexOf(x), 1); x.ok(); } };
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { wait.set(++n, [ok, no]); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' }), { sessionId: s } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Page.enable', {}, s); await send('Emulation.setDeviceMetricsOverride', { width: 3240, height: 1350, deviceScaleFactor: 1, mobile: false }, s);
  const run = async x => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }, s); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'page error'); return r.result.value; };
  return {
    async draw(p) {
      const f = path.join(dir, 'page.html'); fs.writeFileSync(f, html(p));
      const loaded = new Promise(ok => events.push({ name: 'Page.loadEventFired', ok })); await send('Page.navigate', { url: pathToFileURL(f).href }, s); await loaded;
      // Nothing may be cut: every text inside its slide, and a strip of the drawing always visible.
      const bad = await run(`document.fonts.ready.then(()=>{const o=[];if(![...document.fonts].some(f=>f.family.includes('Dela')&&f.status==='loaded'))o.push('the title font did not load');
        document.querySelectorAll('section').forEach((s,i)=>{const b=s.getBoundingClientRect();if(s.scrollHeight>1351||s.scrollWidth>1081)o.push('slide '+(i+1)+' is too full');s.querySelectorAll('h1,h2,p,span,.chip,.foot').forEach(e=>{const r=e.getBoundingClientRect();if(r.right>b.right-20||r.bottom>b.bottom-20||e.scrollWidth>e.clientWidth+1&&e.clientWidth)o.push('slide '+(i+1)+': '+e.textContent.slice(0,40))})});
        document.querySelectorAll('.window').forEach((w,i)=>{if(w.clientHeight<(i?60:760))o.push('the drawing of slide '+(i+1)+' has only '+w.clientHeight+' px')});return o})`);
      if (bad.length) throw new Error(`"${p.title}" does not fit the template: ${bad.join('; ')}`);
      const out = []; for (let i = 0; i < 3; i++) out.push(Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 92, clip: { x: i * 1080, y: 0, width: 1080, height: 1350, scale: 1 } }, s)).data, 'base64'));
      return out;
    },
    async close() { try { await Promise.race([send('Browser.close'), new Promise(r => setTimeout(r, 3000))]); } catch {} proc.kill(); await new Promise(r => setTimeout(r, 300)); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); },
  };
}
