// Posts one concept a day on Instagram, as a carousel. Started by .github/workflows/instagram.yml.
// Its memory (what was posted, daily posting on or off) and the images live in the branch "instagram", away from the app.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { execFileSync } from 'node:child_process';
import { ids, post, openChrome } from './slides.mjs';
const E = process.env, LANG_ = E.INSTAGRAM_LANGUAGE === 'fr' ? 'fr' : 'en', ZONE = E.INSTAGRAM_TIMEZONE || 'Europe/Madrid';
const TOKEN = (E.INSTAGRAM_TOKEN || '').trim(), ACCOUNT = (E.INSTAGRAM_ACCOUNT || '').trim().replace(/^@/, '').toLowerCase();
const REPO = E.GITHUB_REPOSITORY, BRANCH = 'instagram', ACTION = (E.ROBOT_ACTION || 'daily').toLowerCase();
const sleep = ms => new Promise(r => setTimeout(r, ms)), PAUSE = +(E.ROBOT_PAUSE_MS || 10e3);
const lines = [], note = s => { console.log(s); lines.push(s); };
const day = d => new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(d));
const firstLine = s => (s || '').split('\n')[0].trim();
class Stop extends Error {}   // a problem explained in plain words

// ---- memory: the branch "instagram"
const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'memory-')), BRANCH);
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(), inMemory = (...a) => git('-C', dir, ...a);
let state;
function openMemory() {
  const there = git('ls-remote', '--heads', 'origin', BRANCH);
  if (there) { git('fetch', '--depth=1', 'origin', `+refs/heads/${BRANCH}:refs/remotes/origin/${BRANCH}`); git('worktree', 'add', '-f', '-B', BRANCH, dir, `origin/${BRANCH}`); }
  else { git('worktree', 'add', '-f', '--orphan', '-b', BRANCH, dir); fs.writeFileSync(path.join(dir, 'README.md'), 'Memory of the Instagram robot: what was posted, and the images. Please do not edit by hand.\n'); }
  inMemory('config', 'user.name', 'Reconnaissance robot'); inMemory('config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com');
  const f = path.join(dir, 'state.json'); state = { daily: false, posts: [], ...(fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}) };
}
function saveMemory(message) {
  fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify(state, null, 1) + '\n'); inMemory('add', '-A');
  if (inMemory('status', '--porcelain')) inMemory('commit', '-q', '-m', message);
  for (let i = 0; ; i++) try { git('push', '-q', 'origin', `refs/heads/${BRANCH}:refs/heads/${BRANCH}`); break; } catch (x) { if (i === 4) throw new Stop('The robot could not save its memory on GitHub. ' + (x.stderr || '').slice(0, 200)); execFileSync('sleep', [String(2 * (i + 1))]); }
  return inMemory('rev-parse', 'HEAD');
}
const nextId = () => { const done = new Set(state.posts.map(x => x.id)); return ids.find(x => !done.has(x)); };

// ---- Instagram. New Meta apps give a key starting with EAA (it does not expire by default); older ones a key starting with IG (60 days).
const old = TOKEN.startsWith('IG'), HOST = (E.INSTAGRAM_HOST || (old ? 'https://graph.instagram.com' : 'https://graph.facebook.com')) + '/v26.0';
async function api(method, where, data = {}) {
  const u = new URL(`${HOST}/${where}`), o = { method, headers: { authorization: `Bearer ${TOKEN}` }, signal: AbortSignal.timeout(90e3) };
  if (method === 'GET') for (const k in data) u.searchParams.set(k, data[k]); else { o.headers['content-type'] = 'application/json'; o.body = JSON.stringify(data); }
  let r, j = {}; try { r = await fetch(u, o); j = await r.json(); } catch (x) { throw Object.assign(new Error('Instagram did not answer.'), { silent: true }); }
  if (!r.ok || j.error) {
    const e = j.error || {}, text = [e.error_user_title, e.error_user_msg || e.message].filter(Boolean).join(': ') || `answer ${r.status}`;
    if (e.code === 190) throw new Stop(`Instagram refuses the key: it expired, was cancelled or was copied incompletely. Make a new one and replace the secret INSTAGRAM_TOKEN. (${text})`);
    if (e.code === 10 || (e.code >= 200 && e.code < 300)) throw new Stop(`The key works but a permission is missing. In the Meta app, the configuration needs instagram_basic and instagram_content_publish. (${text})`);
    throw Object.assign(new Error(`Instagram says: ${text}`), { code: e.code, sub: e.error_subcode });
  }
  return j;
}
async function connect() {
  if (!TOKEN) return null;
  let all;
  if (old) { const j = await api('GET', 'me', { fields: 'user_id,username' }), m = j.data?.[0] || j; all = [{ id: m.user_id || m.id, username: m.username }]; }
  else if (/^\d+$/.test(ACCOUNT)) { const m = await api('GET', ACCOUNT, { fields: 'id,username' }); all = [{ id: m.id, username: m.username }]; }
  else { all = []; for (let after, i = 0; i < 20; i++) { const j = await api('GET', 'me/assigned_instagram_accounts', { fields: 'id,username', limit: 50, ...(after ? { after } : {}) }); all.push(...(j.data || [])); const n = j.paging?.cursors?.after; if (!j.data?.length || !n || n === after) break; after = n; } }
  if (!all.length) throw new Stop('The key works, but it gives access to no Instagram account. In Meta, add the account to the business portfolio, then generate the key again and tick the account.');
  const mine = ACCOUNT && !/^\d+$/.test(ACCOUNT) ? all.filter(a => a.username?.toLowerCase() === ACCOUNT) : all;
  if (mine.length !== 1) throw new Stop(`This key gives access to ${all.map(a => '@' + a.username).join(', ')}. To say which one to use, add a repository variable INSTAGRAM_ACCOUNT with its name.`);
  return mine[0];
}
const recent = async me => (await api('GET', `${me.id}/media`, { fields: 'id,caption,permalink,timestamp', limit: 30 })).data || [];
async function ready(id) {
  for (let i = 0; i < 30; i++) {
    const { status_code: s, status } = await api('GET', id, { fields: 'status_code,status' });
    if (s === 'FINISHED') return; if (s === 'ERROR' || s === 'EXPIRED') throw new Error(`Instagram could not prepare the image (${status || s}).`);
    await sleep(PAUSE);
  }
  throw new Error('Instagram took more than 5 minutes to prepare the images.');
}
async function reachable(url) { for (let i = 0; i < 12; i++) { try { const r = await fetch(url, { signal: AbortSignal.timeout(20e3) }); if (r.ok && /^image\/jpeg/.test(r.headers.get('content-type') || '')) return true; } catch {} await sleep(PAUSE / 2); } return false; }

// ---- steps
async function draw(id) {
  const p = post(id, LANG_), chrome = await openChrome(); let images; try { images = await chrome.draw(p); } finally { await chrome.close(); }
  const to = path.join(dir, 'posts', id); fs.mkdirSync(to, { recursive: true }); images.forEach((b, i) => fs.writeFileSync(path.join(to, `${i + 1}.jpg`), b)); fs.writeFileSync(path.join(to, 'caption.txt'), p.caption + '\n');
  return { p, commit: saveMemory(`Draw: ${p.title}`) };
}
const record = (id, m, me) => { state.posts.push({ id, at: m.timestamp || new Date().toISOString(), media: m.id, link: m.permalink || '', account: me.username }); saveMemory(`Posted: ${post(id, LANG_).title}`); };
// What Instagram already shows is never posted again, even if the memory was lost in between.
async function catchUp(me) {
  const shown = await recent(me); for (let id; (id = nextId());) { const m = shown.find(x => firstLine(x.caption) === post(id, LANG_).title); if (!m) break; record(id, m, me); note(`"${post(id, LANG_).title}" was already on Instagram: noted, not posted again.`); }
}
async function publish(id, me) {
  const { p, commit } = await draw(id), title = p.title;
  const hosts = (E.ROBOT_IMAGE_HOSTS || `https://raw.githubusercontent.com/${REPO}/${commit}/ https://cdn.jsdelivr.net/gh/${REPO}@${commit}/`).split(' '); let made, why;
  for (const h of hosts) try {
    const urls = [1, 2, 3].map(i => `${h}posts/${id}/${i}.jpg`); if (!await reachable(urls[2])) throw new Error('The images are not online yet.');
    const children = []; for (const image_url of urls) children.push((await api('POST', `${me.id}/media`, { image_url, is_carousel_item: true })).id); for (const c of children) await ready(c);
    made = (await api('POST', `${me.id}/media`, { media_type: 'CAROUSEL', children: children.join(','), caption: p.caption })).id; await ready(made); break;
  } catch (x) { if (x instanceof Stop) throw x; why = x; made = null; console.log(`Could not send the images from ${new URL(h).host}: ${x.message}`); }
  if (!made) throw new Stop(`Nothing was posted. ${why.message}`);
  let m; try { m = { id: (await api('POST', `${me.id}/media_publish`, { creation_id: made })).id }; }
  catch (x) { await sleep(PAUSE); const s = (await recent(me)).find(x => firstLine(x.caption) === title); if (!s) throw x instanceof Stop ? x : new Stop(`Nothing was posted. ${x.message}`); m = s; }   // no answer, but it is there
  if (!m.permalink) try { m = { ...m, ...await api('GET', m.id, { fields: 'permalink,timestamp' }) }; } catch {}
  record(id, m, me); note(`✅ Posted on @${me.username}: **${title}** ${m.permalink || ''}`);
}
// GitHub switches scheduled robots off after 60 days without activity: this counts as switching it on again.
async function stayAwake() {
  if (!E.GITHUB_TOKEN || !REPO) return; try { const r = await fetch(`${E.GITHUB_API_URL || 'https://api.github.com'}/repos/${REPO}/actions/workflows/instagram.yml/enable`, { method: 'PUT', headers: { authorization: `Bearer ${E.GITHUB_TOKEN}`, accept: 'application/vnd.github+json' } }); if (!r.ok) console.log('Keeping the schedule awake: answer', r.status); } catch {}
}
const NOKEY = 'Instagram is not connected yet: the secret INSTAGRAM_TOKEN is missing. See instagram/README.md.';

async function main() {
  openMemory();
  if (ACTION.includes('stop')) { state.daily = false; saveMemory('Daily posting: off'); return note('⏸️ Daily posting is **off**. Nothing will be posted until you start it again.'); }
  const check = ACTION.includes('check'), now = ACTION.includes('now'), start = ACTION.includes('start');
  if (!check && !now && !start) {
    if (!state.daily) return note('Daily posting is off. Nothing to do.');
    if (state.posts.some(x => day(x.at) === day(Date.now()))) { await stayAwake(); return note('Today\'s concept is already posted. Nothing to do.'); }
  }
  if (!TOKEN && !check) throw new Stop(NOKEY);
  const me = await connect(); if (me) { await catchUp(me); note(`🔗 Connected to **@${me.username}**.`); } else note('🔌 ' + NOKEY);
  const id = nextId(), left = ids.length - state.posts.length;
  if (!id) { state.daily = false; saveMemory('All concepts posted'); return note(`🎉 All ${ids.length} concepts are on Instagram. Daily posting is now off.`); }
  if (start) { state.daily = true; saveMemory('Daily posting: on'); await stayAwake(); return note(`▶️ Daily posting is **on**: one concept a day, a little after 17:00 in Spain. ${left} left, next: **${post(id, LANG_).title}**.`); }
  if (check) {
    const { p, commit } = await draw(id); note(`👀 Next post, **not published**: **${p.title}**. ${left} left. Daily posting is ${state.daily ? 'on' : 'off'}.`);
    lines.push('', [1, 2, 3].map(i => `<img width="260" src="https://raw.githubusercontent.com/${REPO}/${commit}/posts/${id}/${i}.jpg">`).join(' '), '', '```', p.caption, '```'); return;
  }
  await publish(id, me); if (!now) await stayAwake();
}
const finish = () => { if (E.GITHUB_STEP_SUMMARY) fs.appendFileSync(E.GITHUB_STEP_SUMMARY, lines.join('\n\n') + '\n'); try { git('worktree', 'remove', '--force', dir); } catch {} };
try { await main(); } catch (x) { const s = x instanceof Stop || x.code ? x.message : `The robot stopped: ${x.message}`; note('❌ ' + s); console.log(`::error title=Instagram::${s.replace(/\r?\n/g, ' ')}`); process.exitCode = 1; }
finish();
