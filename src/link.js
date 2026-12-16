// Endereços que levam um modelo, as medidas e a arte de exemplo de uma página para outra:
//   /gerador?modelo=cartucho&L=80&P=40&H=120&cor=preta&arte=marca
//   /3d?modelo=sacola&L=200&P=80&H=260&cor=vermelha&arte=marca
// Aceita também l/p/a e largura/profundidade/altura. A arte enviada pela pessoa só vai junto
// quando ela toca em Compartilhar: fica guardada 3 dias e o endereço leva só o código dela (img=…).
import { byId, defaults } from './models.js';
import { DEMO_STYLES } from './skins.js';

const ALIAS = { L: ['l', 'largura'], P: ['p', 'profundidade'], H: ['a', 'h', 'altura'] };

// base(model) dá as medidas de partida, que o endereço sobrescreve. Sem modelo válido, devolve null.
export function readLink(search, base = defaults) {
  const q = new URLSearchParams(search);
  const low = new Map([...q].map(([k, v]) => [k.toLowerCase(), v]));
  const model = byId(q.get('modelo') || low.get('modelo') || '');
  if (!model) return null;
  const params = base(model);
  for (const p of model.params) {
    const key = [p.k, p.k.toLowerCase(), ...(ALIAS[p.k] || [])].find((k) => q.has(k) || low.has(k));
    if (!key) continue;
    const v = Number(q.get(key) ?? low.get(key));
    if (Number.isFinite(v)) params[p.k] = v;
  }
  let style = -1;
  if (low.has('cor') && low.get('arte') !== 'lisa') {
    const art = low.get('arte') === 'padrao' ? 'padrao' : 'marca';
    style = DEMO_STYLES.findIndex((d) => d.paper.id === low.get('cor') && d.art === art);
    if (style < 0) style = DEMO_STYLES.findIndex((d) => d.paper.id === low.get('cor'));
  }
  const img = /^[A-Za-z0-9_-]{22}$/.test(q.get('img') || '') ? q.get('img') : null;
  return { model, params, style, img };
}

// Monta o endereço (relativo) de uma página com o modelo, as medidas e a arte de exemplo.
export function linkFor(path, model, params, style = -1, img = null) {
  const q = new URLSearchParams({ modelo: model.id });
  for (const p of model.params) q.set(p.k, String(params[p.k]));
  const s = DEMO_STYLES[style];
  if (s) { q.set('cor', s.paper.id); q.set('arte', s.art); }
  if (img) q.set('img', img);
  return `${path}?${q}`;
}
