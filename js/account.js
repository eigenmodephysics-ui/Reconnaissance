// The account, with a copy of its progress on this device. The app opens from the copy at once, and
// Firebase joins behind it: it is large, and it checks the login over the network at every start.
// What is written before it is ready waits in the copy, then goes up.
import { t } from './i18n.js';
const KEY = 'recon.account';
const rows = (docs) => Object.entries(docs || {}).map(([id, d]) => ({ id, ...d }));

export function createAccount(cfg, { onUser, onData, onError }) {
  let copy = null, fire = null, ready = false, loading = null, explain = (e) => e.message;
  try { copy = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* no copy: wait for Firebase */ }
  const save = () => {
    try { if (copy) localStorage.setItem(KEY, JSON.stringify(copy)); else localStorage.removeItem(KEY); }
    catch (e) { /* the account itself still holds everything */ }
  };
  function user(u) {
    ready = !!u;
    if (!u || (copy && copy.uid !== u.uid)) { copy = null; save(); onUser(null); }
    if (!u) return;
    copy ??= { uid: u.uid, email: u.email, wait: {} };
    // Before the first answer of the server, so that it never hides what was just written.
    for (const [k, w] of Object.entries(copy.wait)) { const [col, id] = k.split('/'); if (w) fire.set(col, id, ...w); else fire.remove(col, id); }
    copy.wait = {}; save();
    onUser(u);
  }
  function data(name, docs, fromCache) {
    if (!copy) return;   // signed out meanwhile
    // An empty offline cache says nothing about the server: wait for it, unless there is no network.
    if (fromCache && !docs.length) { if (!copy[name] && !navigator.onLine) onData(name, [], true); return; }
    const got = Object.fromEntries(docs.map(({ id, ...d }) => [id, d]));
    copy[name] = fromCache ? { ...copy[name], ...got } : got; save();
    onData(name, rows(copy[name]), fromCache);
  }
  const connect = () => loading ??= import('./backend.js').then((m) => {
    explain = m.describeError;
    fire = m.createBackend(cfg, { onUser: user, onData: data, onError: (e) => onError(new Error(explain(e))) });
  }).catch(() => { loading = null; throw new Error(t('No connection. Check your internet and try again.')); });
  const ask = async (what, ...a) => { await connect(); try { return await fire[what](...a); } catch (e) { throw new Error(explain(e)); } };

  return {
    connect,
    async open() {
      if (!copy?.recon || !copy.recon_meta) return connect();
      onUser({ uid: copy.uid, email: copy.email });
      onData('recon_meta', rows(copy.recon_meta), true);
      onData('recon', rows(copy.recon), true);
      const join = () => { if (!document.hidden) connect().catch(() => { /* again when the network or the person is back */ }); };
      (window.requestIdleCallback || ((f) => setTimeout(f, 200)))(join, { timeout: 1000 });
      addEventListener('online', join); document.addEventListener('visibilitychange', join);
    },
    // With merge, only the fields given change: another device may have written the others.
    set(col, id, v, merge = false) {
      const k = `${col}/${id}`;
      if (copy?.[col]) copy[col][id] = merge ? { ...copy[col][id], ...v } : v;
      if (ready) fire.set(col, id, v, merge); else if (copy) copy.wait[k] = [merge ? { ...copy.wait[k]?.[0], ...v } : v, merge];
      save();
    },
    remove(col, id) { if (ready) fire.remove(col, id); else if (copy) { copy.wait[`${col}/${id}`] = null; save(); } },
    email: () => (fire && fire.email()) || copy?.email || '',
    signIn: (e, p) => ask('signIn', e, p),
    resetPassword: (e) => ask('resetPassword', e),
    signOut: () => ask('signOut'),
  };
}
