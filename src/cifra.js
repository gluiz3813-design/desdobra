// Cifra da arte compartilhada (AES-GCM 256, Web Crypto). A chave nasce no navegador de quem
// compartilha e vai só na parte do link depois do "#", que o navegador nunca envia a um
// servidor. O armazenamento guarda bytes cifrados: sem o link completo, ninguém vê a arte,
// nem a Vercel, nem a Dayall.
const AAD = new TextEncoder().encode('desdobra-arte-v1');
const IV = 12;

const b64u = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function unb64u(text) {
  const s = text.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(s + '='.repeat((4 - (s.length % 4)) % 4)), (c) => c.charCodeAt(0));
}

export const KEY_RE = /^[A-Za-z0-9_-]{43}$/; // 32 bytes em base64url

// Devolve { body: iv + cifrado, key: chave em base64url }.
export async function seal(bytes) {
  const raw = crypto.getRandomValues(new Uint8Array(32));
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(IV));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: AAD }, key, bytes));
  const body = new Uint8Array(IV + ct.length);
  body.set(iv);
  body.set(ct, IV);
  const text = b64u(raw);
  raw.fill(0); // a chave só fica no texto do link
  return { body, key: text };
}

// Abre o que seal() fechou. Lança erro se a chave não confere ou os bytes foram alterados.
export async function open(body, keyText) {
  if (!KEY_RE.test(keyText)) throw new Error('chave');
  const key = await crypto.subtle.importKey('raw', unb64u(keyText), 'AES-GCM', false, ['decrypt']);
  const data = new Uint8Array(body);
  if (data.length <= IV + 16) throw new Error('curto');
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.subarray(0, IV), additionalData: AAD }, key, data.subarray(IV));
}
