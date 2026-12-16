// Confere a geometria de todos os modelos em várias medidas:
// - nenhum número inválido
// - toda ponta de linha encosta em outra linha ou arco (sem pontas soltas)
// - nenhuma linha duplicada ou sobreposta (corte dobrado)
import { ALL as MODELS, defaults, check, build } from '../src/models.js';
import { arcEnds, angleInSweep } from '../src/geo.js';

const TOL = 0.02;

function onItem(pt, it) {
  if (it.k === 'l') {
    const dx = it.x2 - it.x1, dy = it.y2 - it.y1, len2 = dx * dx + dy * dy;
    let u = ((pt[0] - it.x1) * dx + (pt[1] - it.y1) * dy) / len2;
    u = Math.max(0, Math.min(1, u));
    return Math.hypot(pt[0] - (it.x1 + u * dx), pt[1] - (it.y1 + u * dy)) < TOL;
  }
  const r = Math.hypot(pt[0] - it.cx, pt[1] - it.cy);
  if (Math.abs(r - it.r) > TOL) return false;
  return angleInSweep(Math.atan2(pt[1] - it.cy, pt[0] - it.cx), it.a0, it.da) ||
    arcEnds(it).some((e) => Math.hypot(e[0] - pt[0], e[1] - pt[1]) < TOL);
}

function ends(it) {
  if (it.k === 'l') return [[it.x1, it.y1], [it.x2, it.y2]];
  if (Math.abs(it.da) >= Math.PI * 2 - 1e-9) return [];
  return arcEnds(it);
}

function overlap(a, b) {
  if (a.k !== 'l' || b.k !== 'l') return false;
  const dx = a.x2 - a.x1, dy = a.y2 - a.y1, len = Math.hypot(dx, dy);
  const ux = dx / len, uy = dy / len;
  const dist = (x, y) => Math.abs((x - a.x1) * uy - (y - a.y1) * ux);
  if (dist(b.x1, b.y1) > TOL || dist(b.x2, b.y2) > TOL) return false;
  const s1 = (b.x1 - a.x1) * ux + (b.y1 - a.y1) * uy, s2 = (b.x2 - a.x1) * ux + (b.y2 - a.y1) * uy;
  const lo = Math.max(0, Math.min(s1, s2)), hi = Math.min(len, Math.max(s1, s2));
  return hi - lo > 0.05;
}

function validate(model, p) {
  const errs = [];
  const { d, w, h } = build(model, p);
  const items = d.items;
  if (!(w > 0 && h > 0)) errs.push('tamanho inválido');
  for (const it of items) {
    for (const v of Object.values(it)) if (typeof v === 'number' && !Number.isFinite(v)) errs.push('número inválido');
  }
  items.forEach((it, i) => {
    for (const e of ends(it)) {
      const ok = items.some((o, j) => j !== i && onItem(e, o));
      if (!ok) errs.push(`ponta solta (${it.layer}) em ${e[0].toFixed(2)}, ${e[1].toFixed(2)}`);
    }
    for (let j = i + 1; j < items.length; j++) {
      if (overlap(it, items[j])) errs.push(`sobreposição ${it.layer}/${items[j].layer} perto de ${it.x1.toFixed(2)}, ${it.y1.toFixed(2)}`);
    }
  });
  return { errs, w, h, n: items.length };
}

const variants = [
  (p) => p,
  (p) => ({ ...p, L: p.L * 2, P: p.P * 1.5, H: p.H * 1.7 }),
  (p) => ({ ...p, L: Math.max(p.L * 0.5, 70), P: Math.max(p.P * 0.5, 30), H: Math.max(p.H * 0.5, 30) }),
  (p) => ({ ...p, P: p.L * 1.2 }),
  (p) => ({ ...p, t: p.t * 2.5 }),
  (p) => ({ ...p, L: 333.3, P: 77.7, H: 91.9 }),
];

let fail = 0, total = 0;
for (const m of MODELS) {
  for (const [vi, v] of variants.entries()) {
    const p = v(defaults(m));
    if ('hf' in p) p.hf = Math.min(p.hf, p.H - 10);
    const bad = check(m, p);
    if (bad.length) { console.log(`- ${m.id} v${vi}: medidas recusadas (${bad[0]})`); continue; }
    total++;
    const r = validate(m, p);
    if (r.errs.length) {
      fail++;
      console.log(`X ${m.id} v${vi}: ${r.errs.length} problema(s)`);
      for (const e of [...new Set(r.errs)].slice(0, 6)) console.log('    ' + e);
    } else if (vi === 0) {
      console.log(`ok ${m.id}: ${r.w.toFixed(1)} x ${r.h.toFixed(1)} mm, ${r.n} elementos`);
    }
  }
}
console.log(`\n${total - fail}/${total} casos sem problemas`);
process.exit(fail ? 1 : 0);
