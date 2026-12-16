// Checagem geral de todos os modelos (caixas e brindes), sem navegador:
// - as medidas de exemplo passam na validação
// - PDF, SVG e DXF saem completos e com as camadas certas
// - o link compartilhado devolve o mesmo modelo e as mesmas medidas
// - nos modelos com 3D curvo, todo ponto da área de impressão cai dentro da página do gabarito
import { ALL, defaults, check, build } from '../src/models.js';
import { toPDF, toSVG, toDXF } from '../src/export.js';
import { readLink, linkFor } from '../src/link.js';
import { templatePoint } from '../src/brindes.js';

const MARGIN = 10;
let fail = 0;
const bad = (m, msg) => { fail++; console.log(`X ${m.id}: ${msg}`); };

for (const m of ALL) {
  const p = defaults(m);
  const errs = check(m, p);
  if (errs.length) { bad(m, 'medidas de exemplo recusadas: ' + errs[0]); continue; }
  const b = build(m, p);
  if (!(b.w > 0 && b.h > 0)) bad(m, 'tamanho inválido');
  const names = m.kind === 'brinde' ? { faca: 'AREA DE IMPRESSAO', vinco: 'GUIAS' } : {};
  const pdf = toPDF(b.d.items, b.w, b.h, MARGIN, m.nome, names);
  if (!pdf.startsWith('%PDF-') || !pdf.trimEnd().endsWith('%%EOF')) bad(m, 'PDF incompleto');
  if (m.kind === 'brinde' && !pdf.includes('(AREA DE IMPRESSAO)')) bad(m, 'PDF sem a camada da área de impressão');
  const svg = toSVG(b.d.items, b.w, b.h, MARGIN, names);
  if (!svg.includes('<path') || !svg.trimEnd().endsWith('</svg>')) bad(m, 'SVG incompleto');
  const dxf = toDXF(b.d.items, b.w, b.h, names);
  if (!dxf.includes('ENTITIES') || !dxf.trimEnd().endsWith('EOF')) bad(m, 'DXF incompleto');
  const link = readLink(linkFor('/3d', m, p).split('?')[1]);
  if (!link || link.model.id !== m.id || m.params.some((q) => link.params[q.k] !== p[q.k])) bad(m, 'link não devolve as mesmas medidas');
  if (m.forma && m.area && m.area(p).tipo !== 'peca') {
    const pageW = b.w + 2 * MARGIN, pageH = b.h + 2 * MARGIN;
    for (let i = 0; i <= 20; i++) for (let j = 0; j <= 10; j++) {
      const [x, y] = templatePoint(m, p, i / 20, j / 10);
      const u = (x + b.ox + MARGIN) / pageW, v = (y + b.oy + MARGIN) / pageH;
      if (!(u >= -1e-6 && u <= 1 + 1e-6 && v >= -1e-6 && v <= 1 + 1e-6)) { bad(m, `arte fora da página em u=${i / 20} v=${j / 10}`); i = 99; break; }
    }
  }
  if (!fail) console.log(`ok ${m.id}`);
}
console.log(`\n${ALL.length} modelos, ${fail} problema(s)`);
process.exit(fail ? 1 : 0);
