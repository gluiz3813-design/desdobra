// Extrai as formas preenchidas (logos) de um PDF, página por página.
// Uso: node scripts/ler-logo.mjs <arquivo.pdf> <saida.json>
// Só lê o arquivo como dado; não executa nada dele.
import fs from 'node:fs';
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';

const [file, outJson] = process.argv.slice(2);
const doc = await getDocument({ data: new Uint8Array(fs.readFileSync(file)), isEvalSupported: false, enableXfa: false, disableFontFace: true, useSystemFonts: false }).promise;
const FILLS = new Set([OPS.fill, OPS.eoFill, OPS.fillStroke, OPS.eoFillStroke, OPS.closeFillStroke, OPS.closeEOFillStroke]);
const mul = (m, n) => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
const out = [];
console.log('paginas:', doc.numPages);
for (let n = 1; n <= doc.numPages; n++) {
  const page = await doc.getPage(n);
  const [vx0, vy0, vx1, vy1] = page.view;
  const H = vy1 - vy0;
  const ops = await page.getOperatorList();
  let st = { ctm: [1, 0, 0, 1, 0, 0], fill: '#000000' };
  const stack = [], shapes = [];
  const P = (x, y) => {
    const X = st.ctm[0] * x + st.ctm[2] * y + st.ctm[4], Y = st.ctm[1] * x + st.ctm[3] * y + st.ctm[5];
    return [+(X - vx0).toFixed(2), +(H - (Y - vy0)).toFixed(2)];
  };
  for (let i = 0; i < ops.fnArray.length; i++) {
    const fn = ops.fnArray[i], a = ops.argsArray[i];
    if (fn === OPS.save) stack.push({ ...st, ctm: [...st.ctm] });
    else if (fn === OPS.restore) st = stack.pop() || st;
    else if (fn === OPS.transform) st.ctm = mul(st.ctm, a);
    else if (fn === OPS.setFillRGBColor) st.fill = a[0];
    else if (fn === OPS.constructPath && FILLS.has(a[0])) {
      const d = a[1][0];
      let s = '', x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      const pt = (x, y) => { const q = P(x, y); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); return q.join(' '); };
      for (let k = 0; k < d.length;) {
        const c = d[k++];
        if (c === 0) { s += 'M' + pt(d[k], d[k + 1]); k += 2; }
        else if (c === 1) { s += 'L' + pt(d[k], d[k + 1]); k += 2; }
        else if (c === 2) { s += 'C' + pt(d[k], d[k + 1]) + ' ' + pt(d[k + 2], d[k + 3]) + ' ' + pt(d[k + 4], d[k + 5]); k += 6; }
        else if (c === 4) s += 'Z';
        else break;
      }
      shapes.push({ fill: st.fill, d: s, bbox: [x0, y0, x1, y1] });
    }
  }
  const summary = shapes.map((s) => `${s.fill} ${(s.bbox[2] - s.bbox[0]).toFixed(0)}x${(s.bbox[3] - s.bbox[1]).toFixed(0)}@${s.bbox[0].toFixed(0)},${s.bbox[1].toFixed(0)}`);
  console.log(`pagina ${n}: ${(vx1 - vx0).toFixed(0)} x ${H.toFixed(0)} pt, ${shapes.length} formas preenchidas`);
  console.log('   ' + summary.slice(0, 14).join(' | '));
  out.push({ page: n, w: vx1 - vx0, h: H, shapes });
}
fs.writeFileSync(outJson, JSON.stringify(out));
