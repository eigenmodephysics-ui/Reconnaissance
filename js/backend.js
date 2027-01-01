// Firebase: the Perceverance project and accounts, with this app's own collections under
// users/{uid}: recon (progress), recon_meta (settings, state), recon_devices (phones).
import {
  initializeApp, initializeAuth, indexedDBLocalPersistence, browserLocalPersistence,
  onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail,
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, memoryLocalCache,
  collection, doc, onSnapshot, setDoc, deleteDoc,
} from '../vendor/firebase.js';
import { t } from './i18n.js';

export function createBackend(cfg, { onUser, onData, onError }) {
  // A name of its own keeps the login and offline data apart from Perceverance, which
  // lives on the same github.io address.
  const app = initializeApp(cfg, 'reconnaissance');
  const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
  let db;
  try { db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
  catch (e) { db = initializeFirestore(app, { localCache: memoryLocalCache() }); }
  let user = null, stops = [];
  const at = (col, id) => doc(db, 'users', user.uid, col, id);
  onAuthStateChanged(auth, (u) => {
    stops.forEach((f) => f()); stops = []; user = u; onUser(u);
    if (!u) return;
    for (const name of ['recon_meta', 'recon']) {
      stops.push(onSnapshot(collection(db, 'users', u.uid, name), { includeMetadataChanges: true },
        (s) => onData(name, s.docs.map((d) => ({ id: d.id, ...d.data() })), s.metadata.fromCache), onError));
    }
  });
  return {
    email: () => (user && user.email) || '',
    signIn: (e, p) => signInWithEmailAndPassword(auth, e, p),
    resetPassword: (e) => sendPasswordResetEmail(auth, e),
    signOut: () => signOut(auth),
    set: (col, id, data, merge) => setDoc(at(col, id), data, { merge: !!merge }).catch(onError),
    remove: (col, id) => deleteDoc(at(col, id)).catch(onError),
  };
}

export function describeError(err) {
  const map = {
    'auth/invalid-credential': 'Wrong email or password.',
    'auth/wrong-password': 'Wrong email or password.',
    'auth/user-not-found': 'No account with this email.',
    'auth/invalid-email': 'This email address looks incomplete.',
    'auth/too-many-requests': 'Too many attempts. Wait a few minutes, or reset your password.',
    'auth/network-request-failed': 'No connection. Check your internet and try again.',
    'permission-denied': 'The database refused access for this account.',
    'unavailable': 'The database is unreachable. Your progress stays on this device and syncs later.',
  };
  return map[err && err.code] ? t(map[err.code]) : (err && err.message) || t('Something went wrong.');
}
