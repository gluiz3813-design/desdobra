// Referência da geometria exportada: tamanho aberto e comprimento total de corte, vinco e
// serrilha de todos os modelos em várias medidas. "node scripts/faca-ref.mjs --gravar" guarda
// a referência atual; sem argumento, só compara (usado pelos testes de exportação).
import fs from 'node:fs';
import { ALL as MODELS, defaults, check, build } from '../src/models.js';
import { CUT, CREASE, PERF } from '../src/geo.js';

const FILE = new URL('./faca-ref.json', import.meta.url);
const VARIANTS = [
  (p) => p,
  (p) => ({ ...p, L: p.L * 2, P: p.P * 1.5, H: p.H * 1.7 }),
  (p) => ({ ...p, t: p.t * 2.5 }),
];
export const segLen = (it) => (it.k === 'l' ? Math.hypot(it.x2 - it.x1, it.y2 - it.y1) : Math.abs(it.da) * it.r);

export function cases() {
  const out = [];
  for (const m of MODELS) for (const [vi, v] of VARIANTS.entries()) {
    const p = v(defaults(m));
    if ('hf' in p) p.hf = Math.min(p.hf, p.H - 10);
    if (check(m, p).length) continue;
    out.push({ key: `${m.id}#${vi}`, model: m, params: p });
  }
  return out;
}

export function stats(built) {
  const len = { [CUT]: 0, [CREASE]: 0, [PERF]: 0 };
  for (const it of built.d.items) if (it.layer in len) len[it.layer] += segLen(it);
  const r = (n) => Math.round(n * 1000) / 1000;
  return { w: r(built.w), h: r(built.h), corte: r(len[CUT]), vinco: r(len[CREASE]), serrilha: r(len[PERF]) };
}

export const reference = () => JSON.parse(fs.readFileSync(FILE, 'utf8'));

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())) {
  const now = Object.fromEntries(cases().map((c) => [c.key, stats(build(c.model, c.params))]));
  if (process.argv.includes('--gravar')) {
    fs.writeFileSync(FILE, JSON.stringify(now, null, 1) + '\n');
    console.log(`referência gravada: ${Object.keys(now).length} casos`);
  }
}
