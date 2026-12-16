// Compara o modelo "maleta" com a faca de referência extraída do PDF do cliente.
// Uso: node scripts/comparar-ref.mjs scripts/ref/faca.json
import fs from 'node:fs';
import { maleta } from '../src/maleta.js';
import { GUIDE, angleInSweep, arcEnds } from '../src/geo.js';

const ref = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const [bx, by] = ref.bbox;
const OX = bx + 174.8, OY = by; // vinco esquerdo do corpo e topo da faca, na referência

// medidas que reproduzem a referência: painéis de 252,0 / 166,2 / 199,2 mm
const p = { L: 250, P: 164.2, H: 197.2, alca: 88.8, t: 2 };
const items = maleta.build(p).items.filter((it) => it.layer !== GUIDE);

const bez = (a, b, c, d, t) => {
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
};
// pontos ao longo de cada traçado da referência, no sistema do modelo
function samplesOf(path) {
  const pts = [];
  let cur = null, start = null;
  const add = (x, y) => pts.push([x - OX, y - OY]);
  for (const s of path.segs) {
    if (s[0] === 'M') { cur = [s[1], s[2]]; start = cur; add(...cur); }
    else if (s[0] === 'L' || s[0] === 'Z') {
      const to = s[0] === 'Z' ? start : [s[1], s[2]];
      const n = Math.max(1, Math.ceil(Math.hypot(to[0] - cur[0], to[1] - cur[1]) / 2));
      for (let i = 1; i <= n; i++) add(cur[0] + ((to[0] - cur[0]) * i) / n, cur[1] + ((to[1] - cur[1]) * i) / n);
      cur = to;
    } else if (s[0] === 'C') {
      for (let i = 1; i <= 12; i++) add(bez(cur[0], s[1], s[3], s[5], i / 12), bez(cur[1], s[2], s[4], s[6], i / 12));
      cur = [s[5], s[6]];
    }
  }
  return pts;
}

function distToItem(pt, it) {
  if (it.k === 'l') {
    const dx = it.x2 - it.x1, dy = it.y2 - it.y1;
    const u = Math.max(0, Math.min(1, ((pt[0] - it.x1) * dx + (pt[1] - it.y1) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(pt[0] - it.x1 - u * dx, pt[1] - it.y1 - u * dy);
  }
  const ang = Math.atan2(pt[1] - it.cy, pt[0] - it.cx);
  if (angleInSweep(ang, it.a0, it.da)) return Math.abs(Math.hypot(pt[0] - it.cx, pt[1] - it.cy) - it.r);
  return Math.min(...arcEnds(it).map((e) => Math.hypot(e[0] - pt[0], e[1] - pt[1])));
}
const nearest = (pt, list) => list.reduce((m, it) => Math.min(m, distToItem(pt, it)), Infinity);

const isCrease = (path) => path.color.toLowerCase().startsWith('#00a');
const report = (label, pts, list) => {
  const ds = pts.map((q) => ({ q, d: nearest(q, list) })).sort((a, b) => b.d - a.d);
  const mean = ds.reduce((s, v) => s + v.d, 0) / ds.length;
  const over1 = ds.filter((v) => v.d > 1).length;
  console.log(`${label}: ${pts.length} pontos | desvio medio ${mean.toFixed(2)} mm | maximo ${ds[0].d.toFixed(2)} mm | acima de 1 mm: ${over1}`);
  for (const v of ds.slice(0, 6)) console.log(`    ${v.d.toFixed(2)} mm em x=${v.q[0].toFixed(1)} y=${v.q[1].toFixed(1)}`);
  return ds[0].d;
};

const cutRef = ref.paths.filter((x) => !isCrease(x)).flatMap(samplesOf);
const creaseRef = ref.paths.filter(isCrease).flatMap(samplesOf);
report('CORTE  referencia -> modelo', cutRef, items.filter((it) => it.layer === 'faca'));
report('VINCO  referencia -> modelo', creaseRef, items.filter((it) => it.layer === 'vinco'));

// sentido inverso: o modelo não pode ter corte que a referência não tem
const refSegs = [];
for (const path of ref.paths.filter((x) => !isCrease(x))) {
  const pts = samplesOf(path);
  for (let i = 1; i < pts.length; i++) refSegs.push({ k: 'l', x1: pts[i - 1][0], y1: pts[i - 1][1], x2: pts[i][0], y2: pts[i][1] });
}
const modelPts = [];
for (const it of items.filter((x) => x.layer === 'faca')) {
  if (it.k === 'l') {
    const n = Math.max(1, Math.ceil(Math.hypot(it.x2 - it.x1, it.y2 - it.y1) / 2));
    for (let i = 0; i <= n; i++) modelPts.push([it.x1 + ((it.x2 - it.x1) * i) / n, it.y1 + ((it.y2 - it.y1) * i) / n]);
  } else {
    for (let i = 0; i <= 10; i++) { const a = it.a0 + (it.da * i) / 10; modelPts.push([it.cx + it.r * Math.cos(a), it.cy + it.r * Math.sin(a)]); }
  }
}
report('CORTE  modelo -> referencia', modelPts, refSegs.filter((s) => Math.hypot(s.x2 - s.x1, s.y2 - s.y1) > 1e-6));
