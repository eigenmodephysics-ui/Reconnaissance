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
