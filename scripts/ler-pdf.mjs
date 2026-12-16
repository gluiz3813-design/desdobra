// Extrai a geometria vetorial de um PDF de faca, em milímetros (Y para baixo).
// Uso: node scripts/ler-pdf.mjs <arquivo.pdf> <saida.json> <saida.svg>
// Só lê o arquivo como dado; não executa nada dele.
import fs from 'node:fs';
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';

const [file, outJson, outSvg, pageNo = "1"] = process.argv.slice(2);
const data = new Uint8Array(fs.readFileSync(file));
const doc = await getDocument({ data, isEvalSupported: false, enableXfa: false, disableFontFace: true, useSystemFonts: false }).promise;
const MM = 25.4 / 72;
console.log("paginas no arquivo:", doc.numPages);
const page = await doc.getPage(Number(pageNo));
const [vx0, vy0, vx1, vy1] = page.view;
const pageW = (vx1 - vx0) * MM, pageH = (vy1 - vy0) * MM;
const ops = await page.getOperatorList();

const mul = (m, n) => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
let st = { ctm: [1, 0, 0, 1, 0, 0], color: '#000', dash: [], width: 1 };
const stack = [];
const paths = [];
const P = (x, y) => {
  const X = st.ctm[0] * x + st.ctm[2] * y + st.ctm[4], Y = st.ctm[1] * x + st.ctm[3] * y + st.ctm[5];
  return [+((X - vx0) * MM).toFixed(3), +(pageH - (Y - vy0) * MM).toFixed(3)];
};

for (let i = 0; i < ops.fnArray.length; i++) {
  const fn = ops.fnArray[i], a = ops.argsArray[i];
  if (fn === OPS.save) stack.push({ ...st, ctm: [...st.ctm], dash: [...st.dash] });
  else if (fn === OPS.restore) st = stack.pop() || st;
  else if (fn === OPS.transform) st.ctm = mul(st.ctm, a);
  else if (fn === OPS.setStrokeRGBColor) st.color = a[0];
  else if (fn === OPS.setDash) st.dash = Array.from(a[0] || []);
  else if (fn === OPS.setLineWidth) st.width = a[0];
  else if (fn === OPS.constructPath) {
    const [op, [d]] = a;
    if (op !== OPS.stroke && op !== OPS.closeStroke) continue; // ignora recorte e preenchimento
    const segs = [];
    for (let k = 0; k < d.length;) {
      const c = d[k++];
      if (c === 0) { segs.push(['M', ...P(d[k], d[k + 1])]); k += 2; }
      else if (c === 1) { segs.push(['L', ...P(d[k], d[k + 1])]); k += 2; }
      else if (c === 2) { segs.push(['C', ...P(d[k], d[k + 1]), ...P(d[k + 2], d[k + 3]), ...P(d[k + 4], d[k + 5])]); k += 6; }
      else if (c === 4) segs.push(['Z']);
      else { console.log('operador de caminho desconhecido', c); break; }
    }
    paths.push({ color: st.color, dash: st.dash.map((v) => +(v * MM).toFixed(2)), width: +(st.width * MM).toFixed(3), segs });
  }
}

const classes = {};
for (const p of paths) {
  const key = `${p.color} dash=[${p.dash}] w=${p.width}`;
  (classes[key] ||= []).push(p);
}
let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
for (const p of paths) for (const s of p.segs) for (let k = 1; k < s.length; k += 2) {
  x0 = Math.min(x0, s[k]); x1 = Math.max(x1, s[k]); y0 = Math.min(y0, s[k + 1]); y1 = Math.max(y1, s[k + 1]);
}
console.log(`pagina: ${pageW.toFixed(1)} x ${pageH.toFixed(1)} mm`);
console.log(`desenho: x ${x0.toFixed(1)}..${x1.toFixed(1)}  y ${y0.toFixed(1)}..${y1.toFixed(1)}  (${(x1 - x0).toFixed(1)} x ${(y1 - y0).toFixed(1)} mm)`);
for (const [k, list] of Object.entries(classes)) console.log(`${list.length} caminhos: ${k}`);

fs.writeFileSync(outJson, JSON.stringify({ pageW, pageH, bbox: [x0, y0, x1, y1], paths }));
const palette = ['#111111', '#d6006e', '#1763c2', '#c96a00', '#0a8f3c'];
const keys = Object.keys(classes);
const d = (p) => p.segs.map((s) => s[0] + s.slice(1).join(' ')).join('');
const pad = 12;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0 - pad} ${y0 - pad} ${x1 - x0 + 2 * pad} ${y1 - y0 + 2 * pad}" width="1400">
<rect x="${x0 - pad}" y="${y0 - pad}" width="${x1 - x0 + 2 * pad}" height="${y1 - y0 + 2 * pad}" fill="#fff"/>
${paths.map((p, i) => `<path d="${d(p)}" fill="none" stroke="${palette[keys.indexOf(`${p.color} dash=[${p.dash}] w=${p.width}`) % palette.length]}" stroke-width="0.7"${p.dash.length ? ' stroke-dasharray="3 2"' : ''}><title>${i}</title></path>`).join('\n')}
</svg>`;
fs.writeFileSync(outSvg, svg);
console.log('gravado', outJson, outSvg);
