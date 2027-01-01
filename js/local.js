// Progress kept in this browser, with the same shape as the account backend.
import { t } from './i18n.js';
const KEY = 'recon.data';
export function createLocal({ onUser, onData, onError }) {
  let d = {};
  try { d = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { /* start empty */ }
  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(d)); }
    catch (e) { onError(new Error(t('This browser does not allow saving. Your progress will be lost when you close it.'))); }
  };
  const list = (col) => Object.entries(d[col] || {}).map(([id, v]) => ({ id, ...v }));
  return {
    open() {
      onUser({ local: true });
      onData('recon_meta', list('recon_meta'), false);
      onData('recon', list('recon'), false);
    },
    set(col, id, v, merge) { (d[col] ??= {})[id] = merge ? { ...d[col][id], ...v } : v; save(); },
    remove(col, id) { if (d[col]) delete d[col][id]; save(); },
  };
}
export function wipeLocal() { try { localStorage.removeItem(KEY); } catch (e) { /* nothing saved */ } }

// A backup is a small text file the person keeps where they like. Restoring one adds to what is
// already on the device and never takes anything away.
const DAY = /^\d{4}-\d\d-\d\d$/;
export const backupText = (P, day) => JSON.stringify({ app: 'Reconnaissance', backup: 1, day, recon: P });
export function restoreLocal(text, ids) {
  let b = null, d = {};
  try { b = JSON.parse(text); } catch (e) { /* not a backup */ }
  if (b?.app !== 'Reconnaissance' || !b.recon || typeof b.recon !== 'object') throw new Error(t('This file is not a Reconnaissance backup.'));
  try { d = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { /* start empty */ }
  const all = d.recon ??= {};
  let n = 0;
  for (const id of ids) {
    const x = b.recon[id], o = all[id] || {}, r = { ...o };
    if (!x || typeof x !== 'object') continue;
    if (Number.isFinite(x.seen)) r.seen = Math.max(x.seen, o.seen || 0);
    if (x.saved === true) r.saved = true;
    if (DAY.test(x.first) && DAY.test(x.due) && [0, 1, 2, 3, 4].includes(x.box)) {
      n++;
      r.first = o.first && o.first < x.first ? o.first : x.first;
      if (!o.due || x.due > o.due) { r.due = x.due; r.box = x.box; }   // the later answer wins
    }
    all[id] = r;
  }
  try { localStorage.setItem(KEY, JSON.stringify(d)); }
  catch (e) { throw new Error(t('This browser does not allow saving. Your progress will be lost when you close it.')); }
  return n;
}
