// Testa os arquivos exportados (SVG, PDF e DXF) de todos os modelos em várias medidas:
// - o corte sai em caminhos contínuos: todo contorno fechado, cada segmento uma vez só, sem duplicados
// - tamanho aberto e comprimento total de corte, vinco e serrilha iguais à referência (faca-ref.json)
// - cartucho de referência com 259,4 × 240,8 mm nos três formatos
// - PDF com cores especiais (Separation) e sobreimpressão; brindes com os nomes próprios
import { build } from '../src/models.js';
import { CUT, CREASE, PERF } from '../src/geo.js';
import { chains, toSVG, toPDF, toDXF, BRINDE_NAMES, BRINDE_SPOTS } from '../src/export.js';
import { cases, reference, segLen } from './faca-ref.mjs';

const MARGIN = 10;
const K = 72 / 25.4;
const TOL_LEN = 0.05; // mm, arredondamento dos números a 4 casas nos arquivos
const near = (a, b, t = TOL_LEN) => Math.abs(a - b) <= t;

// ---------- leitura dos arquivos ----------
function arcLenFromChord(c, r, large) {
  const half = Math.asin(Math.min(1, c / (2 * r)));
  return r * (large ? 2 * Math.PI - 2 * half : 2 * half);
}

function svgLayers(svg) {
  const out = {};
  for (const g of svg.matchAll(/<g id="([^"]+)"[^>]*>([\s\S]*?)<\/g>/g)) {
    const paths = [...g[2].matchAll(/<path d="([^"]+)"/g)].map((m) => m[1]);
    let len = 0, subpaths = 0, closed = 0;
    for (const d of paths) {
      const toks = d.match(/[MLAZ]|-?\d*\.?\d+(?:e-?\d+)?/g);
      let i = 0, x = 0, y = 0, sx = 0, sy = 0;
      const num = () => Number(toks[i++]);
      while (i < toks.length) {
        const c = toks[i++];
        if (c === 'M') { x = sx = num(); y = sy = num(); subpaths++; }
        else if (c === 'L') { const nx = num(), ny = num(); len += Math.hypot(nx - x, ny - y); x = nx; y = ny; }
        else if (c === 'A') {
          const r = num(); num(); num(); const large = num(); num(); const nx = num(), ny = num();
          len += arcLenFromChord(Math.hypot(nx - x, ny - y), r, large === 1); x = nx; y = ny;
        } else if (c === 'Z') { len += Math.hypot(sx - x, sy - y); closed++; x = sx; y = sy; }
      }
    }
    out[g[1]] = { len, paths: paths.length, subpaths, closed };
  }
  const W = Number(svg.match(/width="([\d.]+)mm"/)[1]), H = Number(svg.match(/height="([\d.]+)mm"/)[1]);
  return { layers: out, W, H };
}

function dxfRead(dxf) {
  const lines = dxf.split('\r\n');
  const pairs = [];
  for (let i = 0; i + 1 < lines.length; i += 2) pairs.push([lines[i].trim(), lines[i + 1].trim()]);
  const len = {}, poly = {};
  const xi = pairs.findIndex((p) => p[0] === '9' && p[1] === '$EXTMAX');
  const ext = xi < 0 ? null : [Number(pairs[xi + 1][1]), Number(pairs[xi + 2][1])];
  const at = (k) => (layer) => { len[layer] = (len[layer] || 0) + k; };
  let i = 0;
  const ent = () => { const e = { type: pairs[i][1] }; i++; while (i < pairs.length && pairs[i][0] !== '0') { e[pairs[i][0]] = pairs[i][1]; i++; } return e; };
  while (i < pairs.length) {
    if (pairs[i][0] !== '0') { i++; continue; }
    const e = ent();
    if (e.type === 'LINE') at(Math.hypot(e[11] - e[10], e[21] - e[20]))(e[8]);
    else if (e.type === 'ARC') { let sw = (Number(e[51]) - Number(e[50])) % 360; if (sw <= 0) sw += 360; at((sw * Math.PI / 180) * e[40])(e[8]); }
    else if (e.type === 'CIRCLE') at(2 * Math.PI * e[40])(e[8]);
    else if (e.type === 'POLYLINE') {
      const vs = [];
      while (i < pairs.length && pairs[i][1] === 'VERTEX') { const v = ent(); vs.push([Number(v[10]), Number(v[20]), Number(v[42] || 0)]); }
      ent(); // SEQEND
      const closedP = (Number(e[70]) & 1) === 1;
      const n = closedP ? vs.length : vs.length - 1;
      let L = 0;
      for (let j = 0; j < n; j++) {
        const a = vs[j], b = vs[(j + 1) % vs.length];
        const c = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (!a[2]) { L += c; continue; }
        const th = 4 * Math.atan(Math.abs(a[2]));
        L += (c / (2 * Math.sin(th / 2))) * th;
      }
      at(L)(e[8]);
      const p = (poly[e[8]] = poly[e[8]] || { n: 0, closed: 0 });
      p.n++; if (closedP) p.closed++;
    }
  }
  return { len, poly, ext };
}

function pdfRead(pdf) {
  const box = pdf.match(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/);
  const stream = pdf.match(/stream\n([\s\S]*?)endstream/)[1];
  const len = {};
  let layer = -1, x = 0, y = 0, sx = 0, sy = 0, closes = {};
  const stack = [];
  for (const tok of stream.split(/\s+/).filter(Boolean)) {
    if (/^-?[\d.]+$/.test(tok)) { stack.push(Number(tok)); continue; }
    const add = (d) => { len[layer] = (len[layer] || 0) + d / K; };
    if (tok === 'BDC') layer++;
    else if (tok === 'm') { [x, y] = stack.slice(-2); sx = x; sy = y; }
    else if (tok === 'l') { const [nx, ny] = stack.slice(-2); add(Math.hypot(nx - x, ny - y)); x = nx; y = ny; }
    else if (tok === 'c') {
      const [x1, y1, x2, y2, x3, y3] = stack.slice(-6);
      let px = x, py = y, L = 0;
      for (let t = 1; t <= 64; t++) {
        const u = t / 64, v = 1 - u;
        const qx = v * v * v * x + 3 * v * v * u * x1 + 3 * v * u * u * x2 + u * u * u * x3;
        const qy = v * v * v * y + 3 * v * v * u * y1 + 3 * v * u * u * y2 + u * u * u * y3;
        L += Math.hypot(qx - px, qy - py); px = qx; py = qy;
      }
      add(L); x = x3; y = y3;
    } else if (tok === 'h') { add(Math.hypot(sx - x, sy - y)); closes[layer] = (closes[layer] || 0) + 1; x = sx; y = sy; }
    stack.length = 0;
  }
  return { W: Number(box[1]) / K, H: Number(box[2]) / K, len, closes };
}

// ---------- testes ----------
const ref = reference();
let fail = 0, total = 0;
const problems = [];
const bad = (key, msg) => { problems.push(`${key}: ${msg}`); };

for (const c of cases()) {
  total++;
  const before = problems.length;
  const built = build(c.model, c.params);
  const { d, w, h } = built;
  const items = d.items;
  const r = ref[c.key];
  const brinde = c.model.kind === 'brinde';
  const names = brinde ? BRINDE_NAMES : {};
  if (!r) { bad(c.key, 'sem referência'); continue; }
  if (!near(w, r.w, 0.001) || !near(h, r.h, 0.001)) bad(c.key, `tamanho aberto mudou: ${w} × ${h}, era ${r.w} × ${r.h}`);

  // percursos do corte
  const ch = chains(items, CUT);
  const cutItems = items.filter((it) => it.layer === CUT);
  const nSegs = ch.reduce((s, x) => s + x.segs.length, 0);
  if (nSegs !== cutItems.length) bad(c.key, `corte com ${nSegs} segmentos nos percursos, eram ${cutItems.length}`);
  const open = ch.filter((x) => !x.closed);
  if (open.length) bad(c.key, `${open.length} contorno(s) de corte aberto(s)`);
  const key = (it) => (it.k === 'l'
    ? [[it.x1, it.y1], [it.x2, it.y2]].map((p) => p.map((v) => v.toFixed(2)).join(',')).sort().join('|')
    : `a${it.cx.toFixed(2)},${it.cy.toFixed(2)},${it.r.toFixed(2)},${Math.min(it.a0, it.a0 + it.da).toFixed(3)},${Math.abs(it.da).toFixed(3)}`);
  const seen = new Set();
  for (const it of cutItems) { const k = key(it); if (seen.has(k)) bad(c.key, 'segmento de corte duplicado'); seen.add(k); }
  // contorno externo: o percurso que alcança a borda do desenho tem de ser fechado
  const lens = { [CUT]: r.corte, [CREASE]: r.vinco, [PERF]: r.serrilha };
  const chainLen = ch.reduce((s, x) => s + x.segs.reduce((t, it) => t + segLen(it), 0), 0);
  if (!near(chainLen, r.corte)) bad(c.key, `comprimento do corte nos percursos ${chainLen.toFixed(2)}, era ${r.corte}`);

  // SVG
  const svg = svgLayers(toSVG(items, w, h, MARGIN, names));
  if (!near(svg.W, w + 2 * MARGIN, 0.001) || !near(svg.H, h + 2 * MARGIN, 0.001)) bad(c.key, 'SVG com página diferente');
  for (const [L, total_] of Object.entries(lens)) {
    const g = svg.layers[(names[L] || { faca: 'FACA', vinco: 'VINCO', serrilha: 'SERRILHA' }[L]).replace(/ /g, '_')];
    const got = g ? g.len : 0;
    if (!near(got, total_)) bad(c.key, `SVG ${L}: ${got.toFixed(2)} mm, era ${total_}`);
    if (L === CUT && g && g.paths !== ch.length) bad(c.key, `SVG corte com ${g.paths} caminhos, esperado ${ch.length}`);
    if (L === CUT && g && g.closed !== ch.filter((x) => x.closed && !(x.segs.length === 1 && x.segs[0].k !== 'l' && Math.abs(x.segs[0].da) >= 6.28)).length + ch.filter((x) => x.segs.length === 1 && x.segs[0].k !== 'l' && Math.abs(x.segs[0].da) >= 6.28).length) bad(c.key, 'SVG corte: contornos sem fechamento (Z)');
  }

  // DXF
  const dxf = dxfRead(toDXF(items, w, h, names));
  if (!dxf.ext || !near(dxf.ext[0], w, 0.001) || !near(dxf.ext[1], h, 0.001)) bad(c.key, 'DXF com extensão diferente');
  for (const [L, total_] of Object.entries(lens)) {
    const got = dxf.len[names[L] || { faca: 'FACA', vinco: 'VINCO', serrilha: 'SERRILHA' }[L]] || 0;
    if (!near(got, total_)) bad(c.key, `DXF ${L}: ${got.toFixed(2)} mm, era ${total_}`);
  }
  const cutPoly = dxf.poly[names[CUT] || 'FACA'] || { n: 0, closed: 0 };
  const nCircles = ch.filter((x) => x.segs.length === 1 && x.segs[0].k !== 'l' && Math.abs(x.segs[0].da) >= 6.28).length;
  if (cutPoly.n !== ch.length - nCircles || cutPoly.closed !== cutPoly.n) bad(c.key, `DXF corte: ${cutPoly.n} POLYLINE (${cutPoly.closed} fechadas), esperado ${ch.length - nCircles} fechadas`);

  // PDF
  const pdfText = toPDF(items, w, h, MARGIN, c.model.nome, names, brinde ? BRINDE_SPOTS : {});
  const pdf = pdfRead(pdfText);
  if (!near(pdf.W, w + 2 * MARGIN, 0.01) || !near(pdf.H, h + 2 * MARGIN, 0.01)) bad(c.key, 'PDF com página diferente');
  const usedLayers = [CUT, CREASE, PERF].filter((L) => items.some((it) => it.layer === L));
  usedLayers.forEach((L, i) => { if (!near(pdf.len[i] || 0, lens[L], 0.1)) bad(c.key, `PDF ${L}: ${(pdf.len[i] || 0).toFixed(2)} mm, era ${lens[L]}`); });
  if ((pdf.closes[0] || 0) !== ch.length) bad(c.key, 'PDF corte: contornos sem fechamento');
  const wantSpots = usedLayers.map((L) => (brinde ? BRINDE_SPOTS[L] : null) || { faca: 'Corte', vinco: 'Vinco', serrilha: 'Serrilha' }[L]);
  for (const s of wantSpots) {
    const enc = '/' + [...new TextEncoder().encode(s)].map((b) => (/[A-Za-z0-9]/.test(String.fromCharCode(b)) ? String.fromCharCode(b) : '#' + b.toString(16).toUpperCase().padStart(2, '0'))).join('');
    if (!pdfText.includes(`/Separation ${enc} /DeviceCMYK`)) bad(c.key, `PDF sem a cor especial "${s}"`);
  }
  if (!pdfText.includes('/OP true') || /\bRG\b/.test(pdfText.match(/stream\n([\s\S]*?)endstream/)[1])) bad(c.key, 'PDF sem sobreimpressão ou ainda com cor RGB');

  if (problems.length > before) fail++;
}

// cartucho de referência nos três formatos
const cart = cases().find((c) => c.key === 'cartucho#0');
{
  const { d, w, h } = build(cart.model, cart.params);
  const svg = svgLayers(toSVG(d.items, w, h, MARGIN));
  const dxf = dxfRead(toDXF(d.items, w, h));
  const pdf = pdfRead(toPDF(d.items, w, h, MARGIN, cart.model.nome));
  const okAll = [
    [svg.W - 2 * MARGIN, svg.H - 2 * MARGIN], [dxf.ext[0], dxf.ext[1]], [pdf.W - 2 * MARGIN, pdf.H - 2 * MARGIN],
  ].every(([a, b]) => near(a, 259.4, 0.01) && near(b, 240.8, 0.01));
  if (!okAll) { fail++; problems.push('cartucho de referência fora de 259,4 × 240,8 mm'); }
  else console.log(`cartucho 80 × 40 × 120 (0,4): 259,4 × 240,8 mm no SVG, PDF e DXF; corte em ${chains(d.items).length} caminho(s) fechado(s), eram ${d.items.filter((it) => it.layer === CUT).length} segmentos`);
}

for (const p of [...new Set(problems)].slice(0, 40)) console.log('X ' + p);
console.log(`\n${total - fail}/${total} casos de exportação sem problemas`);
process.exit(fail ? 1 : 0);
