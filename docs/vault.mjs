import { flows } from './guide.mjs';
export const STORE = 'zhiji:sealed:v1';
const encoder = new TextEncoder();
const pack = (b) => {
  let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return btoa(s);
};
const unpack = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const string = (s, n) => typeof s === 'string' && s.length > 0 && s.length <= n;
export function validEntries(rows) {
  return (
    Array.isArray(rows) &&
    rows.length <= 3000 &&
    rows.every(
      (e) =>
        e &&
        string(e.id, 64) &&
        /^[a-zA-Z0-9-]+$/.test(e.id) &&
        string(e.kind, 32) &&
        Object.hasOwn(flows, e.kind) &&
        Number.isSafeInteger(e.date) &&
        e.date > 0 &&
        e.date < 8640000000000000 &&
        string(e.title, 80) &&
        Array.isArray(e.notes) &&
        e.notes.length > 0 &&
        e.notes.length <= 50 &&
        e.notes.every((n) => Array.isArray(n) && n.length === 2 && string(n[0], 80) && string(n[1], 4000)),
    ) &&
    new Set(rows.map((e) => e.id)).size === rows.length
  );
}
async function keyFor(password, salt) {
  if (!string(password, 256) || password.trim().length < 10) throw Error('passphrase');
  const base = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}
// The unnamed notebook keeps the v1 format. A named backup needs its original account.
export async function accountKey(name) {
  if (!name) return STORE;
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(name));
  return STORE + ':' + pack(new Uint8Array(digest));
}
function parameters(iv, account) {
  return account === STORE
    ? { name: 'AES-GCM', iv }
    : { name: 'AES-GCM', iv, additionalData: encoder.encode(account) };
}
export async function seal(entries, password, account = STORE) {
  if (!validEntries(entries)) throw Error('format');
  const iv = crypto.getRandomValues(new Uint8Array(12)),
    salt = crypto.getRandomValues(new Uint8Array(16));
  const bytes = await crypto.subtle.encrypt(
    parameters(iv, account),
    await keyFor(password, salt),
    encoder.encode(JSON.stringify(entries)),
  );
  const raw = JSON.stringify({ v: 1, iv: pack(iv), salt: pack(salt), data: pack(new Uint8Array(bytes)) });
  if (raw.length > 5000000) throw Error('capacity');
  return raw;
}
export async function unseal(raw, password, account = STORE) {
  if (!string(raw, 5000000)) throw Error('size');
  const box = JSON.parse(raw);
  if (
    !box ||
    Object.keys(box).length !== 4 ||
    box.v !== 1 ||
    !string(box.iv, 16) ||
    !string(box.salt, 24) ||
    !string(box.data, 5000000)
  )
    throw Error('format');
  const iv = unpack(box.iv),
    salt = unpack(box.salt);
  if (iv.length !== 12 || salt.length !== 16) throw Error('format');
  const bytes = await crypto.subtle.decrypt(
    parameters(iv, account),
    await keyFor(password, salt),
    unpack(box.data),
  );
  const entries = JSON.parse(new TextDecoder().decode(bytes));
  if (!validEntries(entries)) throw Error('format');
  return entries;
}
