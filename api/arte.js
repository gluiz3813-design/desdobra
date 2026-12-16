// Guarda por 3 dias a arte de um link de compartilhar e a entrega para a página /3d.
//   GET  /api/arte?desafio=1  →  { desafio }  desafio assinado (HMAC-SHA256), vale 5 minutos
//   POST /api/arte        corpo: a arte já cifrada no navegador (src/cifra.js)  →  { id, expira }
//                         cabeçalhos: x-desafio, x-resumo (SHA-256 do corpo) e x-prova
//   GET  /api/arte?id=…   devolve os bytes cifrados, ou 410 se o link passou de 3 dias
//
// Checagem criptografada do envio, em ordem:
//   1. o desafio foi assinado por este servidor (HMAC com ARTE_SEGREDO), tem menos de 5 minutos
//      e foi pedido do mesmo endereço de rede;
//   2. o SHA-256 do corpo recebido é o que o navegador declarou (nada mudou no caminho);
//   3. a prova de trabalho (src/prova.js) amarra desafio + resumo: refazer custa caro;
//   4. cada desafio vale um envio só (marca de uso no armazenamento, sem sobrescrever).
// Este servidor nunca vê a arte aberta nem a chave: só guarda e entrega bytes cifrados.
// O armazenamento é privado (só sai por aqui) e apaga sozinho cada arquivo em 3 dias.
import { put, get, del } from '@vercel/blob';
import { randomBytes, createHmac, createHash, timingSafeEqual } from 'node:crypto';

const DAYS = 3;
const LIFE = DAYS * 24 * 60 * 60 * 1000;
const MAX = 3 * 1024 * 1024;    // a arte de 2048 px em JPEG fica bem abaixo disso
const MIN = 12 + 16 + 100;      // iv + etiqueta da cifra + um JPEG mínimo
const ID = /^[A-Za-z0-9_-]{22}$/; // 16 bytes aleatórios em base64url
const path = (id) => `artes/${id}.bin`;
const BITS = 16;                 // mesma dificuldade de src/prova.js
const CHALLENGE_LIFE = 5 * 60 * 1000;
const B64 = /^[A-Za-z0-9_-]+$/;

// Só o próprio site envia artes. Navegadores mandam Origin num POST; scripts sem navegador
// também esbarram no limite por endereço abaixo.
const ORIGINS = new Set(['https://desdobra.dayall.com.br']);
if (process.env.VERCEL_ENV !== 'production') ORIGINS.add('http://localhost:5195').add('http://localhost:5183');

// Limite simples por endereço de rede, em cada instância da função (a Vercel reaproveita a
// instância entre pedidos). Freia rajadas; um limite global fica no Firewall da Vercel.
const LIMITS = { POST: [20, 10 * 60 * 1000], GET: [240, 60 * 1000], DESAFIO: [30, 10 * 60 * 1000] };
const hits = new Map();
const ipOf = (request) => (request.headers.get('x-real-ip') || request.headers.get('x-forwarded-for') || '?').split(',')[0].trim();
function limited(request, method) {
  const ip = ipOf(request);
  const [max, win] = LIMITS[method];
  const now = Date.now();
  const k = method + ip;
  const h = hits.get(k);
  if (!h || now - h.t > win) { hits.set(k, { t: now, n: 1 }); }
  else if (++h.n > max) return true;
  if (hits.size > 5000) for (const [key, v] of hits) if (now - v.t > 10 * 60 * 1000) hits.delete(key);
  return false;
}

const BASE = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'x-robots-tag': 'noindex, nofollow',
  'cross-origin-resource-policy': 'same-origin',
  'content-security-policy': "default-src 'none'; sandbox; frame-ancestors 'none'",
};
const json = (status, body, extra = {}) => new Response(JSON.stringify(body), {
  status, headers: { ...BASE, 'content-type': 'application/json; charset=utf-8', ...extra },
});

// ---------- assinatura dos desafios ----------
function secret() {
  const s = process.env.ARTE_SEGREDO;
  if (!s || s.length < 32) throw new Error('ARTE_SEGREDO ausente');
  return s;
}
const hmac = (label, text) => createHmac('sha256', secret()).update(label + '|' + text).digest();
const b64u = (buf) => Buffer.from(buf).toString('base64url');
const ipTag = (request) => b64u(hmac('ip', ipOf(request)).subarray(0, 9));
function sameBytes(a, b) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// desafio = tempo.aleatório.etiqueta-do-ip.assinatura
function issue(request) {
  const payload = `${Date.now().toString(36)}.${b64u(randomBytes(16))}.${ipTag(request)}`;
  return `${payload}.${b64u(hmac('desafio', payload))}`;
}

// Devolve { nonce } se o desafio é legítimo, ou uma mensagem de erro.
function checkChallenge(request, token) {
  const parts = token.split('.');
  if (token.length > 200 || parts.length !== 4 || !parts.every((p) => B64.test(p))) return 'Desafio inválido.';
  const [t, nonce, tag, sig] = parts;
  if (!sameBytes(sig, b64u(hmac('desafio', `${t}.${nonce}.${tag}`)))) return 'Desafio inválido.';
  const age = Date.now() - parseInt(t, 36);
  if (!(age >= -30000 && age <= CHALLENGE_LIFE)) return 'Desafio vencido. Toque em Compartilhar de novo.';
  if (!sameBytes(tag, ipTag(request))) return 'Desafio de outra conexão. Toque em Compartilhar de novo.';
  return { nonce };
}

function workOk(token, proof, digest) {
  if (!/^\d{1,9}$/.test(proof)) return false;
  const h = createHash('sha256').update(`${token}.${proof}.${digest}`).digest();
  return h.readUInt32BE(0) >>> (32 - BITS) === 0;
}

export async function POST(request) {
  try {
    const origin = request.headers.get('origin');
    if (!origin || !ORIGINS.has(origin)) return json(403, { erro: 'Envio não permitido.' });
    if (limited(request, 'POST')) return json(429, { erro: 'Muitos envios. Espere alguns minutos.' }, { 'retry-after': '600' });
    const type = (request.headers.get('content-type') || '').split(';')[0].trim();
    if (type !== 'application/octet-stream') return json(415, { erro: 'Formato de envio inválido.' });
    const declared = Number(request.headers.get('content-length') || 0);
    if (declared > MAX) return json(413, { erro: 'A arte passa de 3 MB.' });
    const bytes = await readCapped(request, MAX);
    if (!bytes) return json(413, { erro: 'A arte passa de 3 MB.' });
    if (bytes.length < MIN) return json(400, { erro: 'Envio incompleto.' });

    const token = request.headers.get('x-desafio') || '';
    const declaredDigest = request.headers.get('x-resumo') || '';
    const proof = request.headers.get('x-prova') || '';
    const ok = checkChallenge(request, token);
    if (typeof ok === 'string') return json(403, { erro: ok });
    const digest = createHash('sha256').update(bytes).digest('base64url');
    if (!sameBytes(digest, declaredDigest)) return json(400, { erro: 'A arte chegou diferente do que saiu. Tente de novo.' });
    if (!workOk(token, proof, digest)) return json(403, { erro: 'Prova de envio inválida.' });
    try { // uso único: a marca não pode ser sobrescrita
      await put(`usados/${ok.nonce}`, '1', { access: 'private', addRandomSuffix: false, allowOverwrite: false, ttlDays: 1 });
    } catch {
      return json(409, { erro: 'Este envio já foi feito. Toque em Compartilhar de novo.' });
    }

    const id = randomBytes(16).toString('base64url');
    await put(path(id), bytes, {
      access: 'private', contentType: 'application/octet-stream', addRandomSuffix: false, allowOverwrite: false, ttlDays: DAYS,
    });
    return json(201, { id, expira: new Date(Date.now() + LIFE).toISOString() });
  } catch (err) {
    console.error('arte POST', err && err.name);
    return json(500, { erro: 'Não foi possível guardar a arte agora.' });
  }
}

export async function GET(request) {
  try {
    const q = new URL(request.url).searchParams;
    if (q.has('desafio')) {
      const site = request.headers.get('sec-fetch-site');
      if (site && site !== 'same-origin') return json(403, { erro: 'Pedido não permitido.' });
      if (limited(request, 'DESAFIO')) return json(429, { erro: 'Muitos pedidos. Espere alguns minutos.' }, { 'retry-after': '600' });
      return json(200, { desafio: issue(request), bits: BITS });
    }
    if (limited(request, 'GET')) return json(429, { erro: 'Muitos pedidos. Espere um minuto.' }, { 'retry-after': '60' });
    const id = q.get('id') || '';
    if (!ID.test(id)) return json(400, { erro: 'Link de arte inválido.' });
    const found = await get(path(id), { access: 'private' }).catch(() => null);
    if (!found || found.statusCode !== 200) return json(404, { erro: 'Arte não encontrada.' });
    const age = Date.now() - new Date(found.blob.uploadedAt).getTime();
    if (age > LIFE) {
      await found.stream.cancel().catch(() => {});
      await del(path(id)).catch(() => {});
      return json(410, { erro: 'Este link passou de 3 dias.' });
    }
    return new Response(found.stream, {
      headers: {
        ...BASE,
        'content-type': 'application/octet-stream',
        'content-disposition': 'attachment; filename="arte.bin"',
        'cache-control': 'private, no-store',
      },
    });
  } catch (err) {
    console.error('arte GET', err && err.name);
    return json(500, { erro: 'Não foi possível ler a arte agora.' });
  }
}

// Lê o corpo parando assim que passa do limite (não confia no content-length).
async function readCapped(request, max) {
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) { await reader.cancel().catch(() => {}); return null; }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
