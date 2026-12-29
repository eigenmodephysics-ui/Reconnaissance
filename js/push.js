// Notifications on this device. The sender is scripts/recon.py in the Perceverance repository.
import { config } from '../config.js';
import { t } from './i18n.js';
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const bytes = (b) => Uint8Array.from(atob((b + '='.repeat((4 - (b.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const idOf = async (endpoint) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint)))].slice(0, 10).map((b) => b.toString(16).padStart(2, '0')).join('');
const held = async () => { const r = await navigator.serviceWorker.getRegistration(); return r ? r.pushManager.getSubscription() : null; };
export const isOn = async () => Notification.permission === 'granted' && !!(await held());

export async function enablePush(back) {
  const p = await Notification.requestPermission();
  if (p !== 'granted') throw new Error(p === 'denied' ? t('Notifications are blocked. Allow them for this app in the system settings.') : t('Notifications were not allowed.'));
  const reg = await navigator.serviceWorker.ready;
  // Start fresh, so a subscription is never shared by two accounts.
  const old = await reg.pushManager.getSubscription();
  if (old) await old.unsubscribe().catch(() => {});
  const sub = (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(config.push.publicKey) })).toJSON();
  back.set('recon_devices', await idOf(sub.endpoint), { endpoint: sub.endpoint, keys: sub.keys, createdAt: Date.now() });
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}
export async function disablePush(back) {
  const sub = pushSupported() && await held();
  if (!sub) return;
  back.remove('recon_devices', await idOf(sub.endpoint));
  await sub.unsubscribe().catch(() => {});
}
export async function testHere() {
  const reg = await navigator.serviceWorker.ready;
  await reg.showNotification(config.appName, { body: t('Notifications work on this device.'), icon: 'icons/192.png', badge: 'icons/badge.png', tag: 'test' });
}
