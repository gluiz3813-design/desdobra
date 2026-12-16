// Exportação em escala 1:1 (mm): SVG, DXF e PDF vetorial, com uma camada por tipo de linha.
// O corte sai em caminhos contínuos (as linhas e arcos que se tocam viram um só traço), como a
// máquina de corte e o Illustrator esperam. Vinco e serrilha continuam em linhas separadas.
import { CUT, CREASE, PERF, LAYERS, arcEnds } from './geo.js';

// spot: nome da cor especial (Separation) no PDF; cmyk: a alternativa para quem não usa a cor especial.
export const STYLE = {
  [CUT]: { nome: 'FACA', spot: 'Corte', cor: '#E4007C', cmyk: [0, 1, 0, 0], aci: 6, dash: null },
  [CREASE]: { nome: 'VINCO', spot: 'Vinco', cor: '#0090D4', cmyk: [1, 0, 0, 0], aci: 5, dash: [3, 1.5] },
  [PERF]: { nome: 'SERRILHA', spot: 'Serrilha', cor: '#E08A00', cmyk: [0, 0.45, 1, 0], aci: 30, dash: [1.2, 1.2] },
};
// Gabaritos de brindes: as camadas e as cores especiais levam o nome do que são.
export const BRINDE_NAMES = { [CUT]: 'AREA DE IMPRESSAO', [CREASE]: 'GUIAS' };
export const BRINDE_SPOTS = { [CUT]: 'Área de impressão', [CREASE]: 'Guias' };

const f = (n) => (Math.abs(n) < 5e-5 ? 0 : n).toFixed(4).replace(/\.?0+$/, '');
const TAU = Math.PI * 2;

// Caminho SVG de um elemento.
export function itemPath(it) {
  if (it.k === 'l') return `M${f(it.x1)} ${f(it.y1)}L${f(it.x2)} ${f(it.y2)}`;
  if (Math.abs(it.da) >= TAU - 1e-9) {
    const x1 = it.cx + it.r, x2 = it.cx - it.r;
    return `M${f(x1)} ${f(it.cy)}A${f(it.r)} ${f(it.r)} 0 1 1 ${f(x2)} ${f(it.cy)}A${f(it.r)} ${f(it.r)} 0 1 1 ${f(x1)} ${f(it.cy)}Z`;
  }
  const [s, e] = arcEnds(it);
  return `M${f(s[0])} ${f(s[1])}A${f(it.r)} ${f(it.r)} 0 ${Math.abs(it.da) > Math.PI ? 1 : 0} ${it.da > 0 ? 1 : 0} ${f(e[0])} ${f(e[1])}`;
}

// ---------- caminhos contínuos do corte ----------
const JOIN_TOL = 0.01; // mm: pontas mais próximas que isso são a mesma ponta
const isCircle = (it) => it.k !== 'l' && Math.abs(it.da) >= TAU - 1e-9;
const endsOf = (it) => (it.k === 'l' ? [[it.x1, it.y1], [it.x2, it.y2]] : arcEnds(it));
// Inverte o sentido de um segmento; o arco continua o mesmo arco, percorrido ao contrário.
const reversed = (it) => (it.k === 'l'
  ? { ...it, x1: it.x2, y1: it.y2, x2: it.x1, y2: it.y1 }
  : { ...it, a0: it.a0 + it.da, da: -it.da });

// Une os segmentos de uma camada que se tocam pelas pontas. Devolve [{ segs, closed }], com os
// segmentos já no sentido do percurso. Só fecha quando a última ponta encontra a primeira; nunca
// cria linha nova. Peças separadas, furos e fendas viram caminhos próprios.
export function chains(items, layer = CUT, tol = JOIN_TOL) {
  const out = [];
  const segs = [];
  for (const it of items) {
    if (it.layer !== layer) continue;
    if (isCircle(it)) out.push({ segs: [it], closed: true });
    else segs.push(it);
  }
  const nodes = [];
  const nodeOf = (p) => {
    for (let i = 0; i < nodes.length; i++) if (Math.hypot(nodes[i][0] - p[0], nodes[i][1] - p[1]) <= tol) return i;
    nodes.push(p);
    return nodes.length - 1;
  };
  const at = new Map(); // ponta -> segmentos que chegam nela
  const link = new Map();
  for (const it of segs) {
    const ab = endsOf(it).map(nodeOf);
    link.set(it, ab);
    for (const n of ab) { if (!at.has(n)) at.set(n, []); at.get(n).push(it); }
  }
  const used = new Set();
  const free = (n) => (at.get(n) || []).filter((it) => !used.has(it));
  const walk = (start) => {
    const path = [];
    let n = start;
    for (;;) {
      const next = free(n)[0];
      if (!next) break;
      used.add(next);
      const [a, b] = link.get(next);
      if (a === n) { path.push(next); n = b; } else { path.push(reversed(next)); n = a; }
    }
    if (path.length) out.push({ segs: path, closed: n === start });
  };
  // primeiro as pontas soltas (percursos abertos), depois os contornos fechados
  for (const [n, list] of at) if (list.length % 2) walk(n);
  for (const n of at.keys()) while (free(n).length) walk(n);
  return out;
}

// Caminho SVG de um percurso contínuo.
function chainPath(ch) {
  if (ch.segs.length === 1 && isCircle(ch.segs[0])) return itemPath(ch.segs[0]);
  const [s0] = endsOf(ch.segs[0]);
  let d = `M${f(s0[0])} ${f(s0[1])}`;
  // contorno fechado que termina em reta: o Z faz essa reta (sem ponto repetido no fechamento)
  const last = ch.closed && ch.segs[ch.segs.length - 1].k === 'l' ? ch.segs.length - 1 : ch.segs.length;
  for (const it of ch.segs.slice(0, last)) {
    if (it.k === 'l') { d += `L${f(it.x2)} ${f(it.y2)}`; continue; }
    const e = endsOf(it)[1];
    d += `A${f(it.r)} ${f(it.r)} 0 ${Math.abs(it.da) > Math.PI ? 1 : 0} ${it.da > 0 ? 1 : 0} ${f(e[0])} ${f(e[1])}`;
  }
  return ch.closed ? d + 'Z' : d;
}

export function layerPaths(items) {
  const out = {};
  for (const L of LAYERS) out[L] = items.filter((it) => it.layer === L).map(itemPath).join('');
  return out;
}

export function toSVG(items, w, h, margin = 10, names = {}) {
  const W = w + 2 * margin, H = h + 2 * margin;
  const paths = layerPaths(items);
  const groups = LAYERS.filter((L) => paths[L]).map((L) => {
    const s = STYLE[L];
    const dash = s.dash ? ` stroke-dasharray="${s.dash.join(' ')}"` : '';
    const body = L === CUT
      ? chains(items, CUT).map((ch) => `    <path d="${chainPath(ch)}"/>`).join('\n')
      : `    <path d="${paths[L]}"/>`;
    return `  <g id="${(names[L] || s.nome).replace(/ /g, '_')}" fill="none" stroke="${s.cor}" stroke-width="0.25"${dash}>\n${body}\n  </g>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${f(W)}mm" height="${f(H)}mm" viewBox="${f(-margin)} ${f(-margin)} ${f(W)} ${f(H)}">\n${groups}\n</svg>\n`;
}

export function toDXF(items, w, h, names = {}) {
  const o = [];
  const add = (...a) => { for (let i = 0; i < a.length; i += 2) o.push(String(a[i]), String(a[i + 1])); };
  add(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$INSUNITS', 70, 4,
    9, '$EXTMIN', 10, 0, 20, 0, 9, '$EXTMAX', 10, f(w), 20, f(h), 0, 'ENDSEC');
  add(0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LTYPE', 70, 1,
    0, 'LTYPE', 2, 'CONTINUOUS', 70, 0, 3, 'Solid line', 72, 65, 73, 0, 40, 0, 0, 'ENDTAB');
  add(0, 'TABLE', 2, 'LAYER', 70, LAYERS.length);
  for (const L of LAYERS) add(0, 'LAYER', 2, names[L] || STYLE[L].nome, 70, 0, 62, STYLE[L].aci, 6, 'CONTINUOUS');
  add(0, 'ENDTAB', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');
  const deg = (r) => { let d = (r * 180 / Math.PI) % 360; if (d < 0) d += 360; return f(d); };
  // corte: uma POLYLINE por percurso, com bulge nos arcos (o R12 não tem LWPOLYLINE)
  const cutLayer = names[CUT] || STYLE[CUT].nome;
  const bulge = (it) => (it.k === 'l' ? 0 : Math.tan(-it.da / 4)); // Y invertido troca o sentido
  for (const ch of chains(items, CUT)) {
    const it0 = ch.segs[0];
    if (isCircle(it0)) { add(0, 'CIRCLE', 8, cutLayer, 10, f(it0.cx), 20, f(h - it0.cy), 30, 0, 40, f(it0.r)); continue; }
    add(0, 'POLYLINE', 8, cutLayer, 66, 1, 10, 0, 20, 0, 30, 0, 70, ch.closed ? 1 : 0);
    for (const it of ch.segs) {
      const [p] = endsOf(it);
      add(0, 'VERTEX', 8, cutLayer, 10, f(p[0]), 20, f(h - p[1]), 30, 0);
      const b = bulge(it);
      if (b) add(42, f(b));
    }
    if (!ch.closed) { const e = endsOf(ch.segs[ch.segs.length - 1])[1]; add(0, 'VERTEX', 8, cutLayer, 10, f(e[0]), 20, f(h - e[1]), 30, 0); }
    add(0, 'SEQEND', 8, cutLayer);
  }
  for (const it of items) {
    if (!STYLE[it.layer] || it.layer === CUT) continue; // linhas de apoio não vão para o arquivo
    const layer = names[it.layer] || STYLE[it.layer].nome;
    if (it.k === 'l') {
      add(0, 'LINE', 8, layer, 10, f(it.x1), 20, f(h - it.y1), 30, 0, 11, f(it.x2), 21, f(h - it.y2), 31, 0);
    } else if (Math.abs(it.da) >= TAU - 1e-9) {
      add(0, 'CIRCLE', 8, layer, 10, f(it.cx), 20, f(h - it.cy), 30, 0, 40, f(it.r));
    } else {
      // Y invertido: ângulo vira -a e o sentido troca. O DXF sempre vai no anti-horário.
      const a = -it.a0, sw = -it.da;
      const start = sw > 0 ? a : a + sw, end = sw > 0 ? a + sw : a;
      add(0, 'ARC', 8, layer, 10, f(it.cx), 20, f(h - it.cy), 30, 0, 40, f(it.r), 50, deg(start), 51, deg(end));
    }
  }
  add(0, 'ENDSEC', 0, 'EOF');
  return o.join('\r\n') + '\r\n';
}

// spots: nomes das cores especiais por camada (padrão: Corte, Vinco, Serrilha).
export function toPDF(items, w, h, margin = 10, title = 'Faca', names = {}, spots = {}) {
  const K = 72 / 25.4;
  const W = (w + 2 * margin) * K, H = (h + 2 * margin) * K;
  const X = (x) => f((x + margin) * K), Y = (y) => f(H - (y + margin) * K);
  const used = LAYERS.filter((L) => items.some((it) => it.layer === L));
  // arco em curvas de Bézier, a partir do ponto atual
  const arcCurves = (it) => {
    let out = '';
    const n = Math.max(1, Math.ceil(Math.abs(it.da) / (Math.PI / 2) - 1e-9));
    const st = it.da / n, k = (4 / 3) * Math.tan(st / 4);
    let a = it.a0;
    for (let j = 0; j < n; j++) {
      const b = a + st;
      const p0 = [it.cx + it.r * Math.cos(a), it.cy + it.r * Math.sin(a)];
      const p3 = [it.cx + it.r * Math.cos(b), it.cy + it.r * Math.sin(b)];
      const c1 = [p0[0] - k * it.r * Math.sin(a), p0[1] + k * it.r * Math.cos(a)];
      const c2 = [p3[0] + k * it.r * Math.sin(b), p3[1] - k * it.r * Math.cos(b)];
      out += `${X(c1[0])} ${Y(c1[1])} ${X(c2[0])} ${Y(c2[1])} ${X(p3[0])} ${Y(p3[1])} c `;
      a = b;
    }
    return out;
  };
  const moveTo = (it) => { const [p] = endsOf(it); return `${X(p[0])} ${Y(p[1])} m `; };
  const segment = (it) => (it.k === 'l' ? `${X(it.x2)} ${Y(it.y2)} l ` : arcCurves(it));

  // cada camada numa cor especial (Separation) com alternativa CMYK, e sobreimpressão ligada
  let cs = '1 J 1 j /GS0 gs\n';
  used.forEach((L, i) => {
    const s = STYLE[L];
    cs += `/OC /MC${i} BDC\n/CS${i} CS 1 SCN ${f(0.25 * K)} w `;
    cs += s.dash ? `[${s.dash.map((v) => f(v * K)).join(' ')}] 0 d\n` : '[] 0 d\n';
    if (L === CUT) {
      for (const ch of chains(items, CUT)) {
        // contorno fechado que termina em reta: o h faz essa reta (sem ponto repetido)
        const segs = ch.closed && ch.segs[ch.segs.length - 1].k === 'l' ? ch.segs.slice(0, -1) : ch.segs;
        cs += moveTo(ch.segs[0]) + segs.map(segment).join('') + (ch.closed ? 'h S\n' : 'S\n');
      }
    } else {
      for (const it of items) if (it.layer === L) cs += moveTo(it) + segment(it) + 'S\n';
    }
    cs += 'EMC\n';
  });

  const esc = (s) => s.normalize('NFD').replace(/[^\x20-\x7e]/g, '').replace(/[()\\]/g, '');
  const ocg0 = 6;
  const objs = [];
  const ocRefs = used.map((_, i) => `${ocg0 + i} 0 R`).join(' ');
  objs[1] = `<< /Type /Catalog /Pages 2 0 R /OCProperties << /OCGs [${ocRefs}] /D << /Order [${ocRefs}] /ON [${ocRefs}] >> >> >>`;
  objs[2] = '<< /Type /Pages /Kids [3 0 R] /Count 1 >>';
  const props = used.map((_, i) => `/MC${i} ${ocg0 + i} 0 R`).join(' ');
  // nome PDF: letras e números ficam; o resto (espaço, acento) vai como #XX em UTF-8
  const pdfName = (t) => '/' + [...new TextEncoder().encode(t)].map((c) => (
    (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122)
      ? String.fromCharCode(c) : '#' + c.toString(16).toUpperCase().padStart(2, '0'))).join('');
  const spaces = used.map((L, i) => {
    const s = STYLE[L];
    return `/CS${i} [/Separation ${pdfName(spots[L] || s.spot)} /DeviceCMYK << /FunctionType 2 /Domain [0 1] /C0 [0 0 0 0] /C1 [${s.cmyk.map(f).join(' ')}] /N 1 >>]`;
  }).join(' ');
  objs[3] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(W)} ${f(H)}] /Contents 4 0 R /Resources << /Properties << ${props} >> /ColorSpace << ${spaces} >> /ExtGState << /GS0 << /Type /ExtGState /OP true /op true /OPM 1 >> >> >> >>`;
  objs[4] = `<< /Length ${cs.length} >>\nstream\n${cs}endstream`;
  objs[5] = `<< /Title (${esc(title)}) /Creator (Gerador de Facas) >>`;
  used.forEach((L, i) => { objs[ocg0 + i] = `<< /Type /OCG /Name (${names[L] || STYLE[L].nome}) >>`; });

  let pdf = '%PDF-1.5\n';
  const off = [];
  for (let i = 1; i < objs.length; i++) { off[i] = pdf.length; pdf += `${i} 0 obj\n${objs[i]}\nendobj\n`; }
  const xref = pdf.length;
  pdf += `xref\n0 ${objs.length}\n0000000000 65535 f \n`;
  for (let i = 1; i < objs.length; i++) pdf += `${String(off[i]).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objs.length} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return pdf;
}

export function download(name, text, mime) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
