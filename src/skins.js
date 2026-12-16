// Arte de exemplo: pinta a página do gabarito (faca + margem) num canvas, usando a marca Dayall
// em vetor. São duas escolhas independentes: a cor do papel e o tipo de arte.
import { WORDMARK, STACKED, BRAND_RED } from './brand.js';

export const MARGIN = 10;
const DISPLAY = '"Instrument Sans Variable", "Instrument Sans", "Segoe UI", sans-serif';

// Cor do papel. `front` é o desenho da frente quando a arte é "com a marca".
export const PAPERS = [
  { id: 'vermelha', nome: 'Vermelho', bg: BRAND_RED, ink: '#ffffff', accent: '#111111', labelInk: '#ffffff', front: 'centro' },
  { id: 'preta', nome: 'Preto', bg: '#111111', ink: '#ffffff', accent: BRAND_RED, labelInk: '#ffffff', front: 'faixa' },
  { id: 'branca', nome: 'Branco', bg: '#ffffff', ink: '#111111', accent: BRAND_RED, labelInk: '#ffffff', front: 'faixa', logo: BRAND_RED },
  { id: 'kraft', nome: 'Kraft', bg: '#c9a77c', ink: '#2a1f16', accent: '#2a1f16', labelInk: '#c9a77c', front: 'etiqueta' },
];
// Tipo de arte.
export const ARTS = [
  { id: 'marca', nome: 'Com a marca' },
  { id: 'padrao', nome: 'Padrão repetido' },
  { id: 'lisa', nome: 'Sem arte' },
];
export const paperById = (id) => PAPERS.find((p) => p.id === id) || PAPERS[0];
export const artById = (id) => ARTS.find((a) => a.id === id) || ARTS[0];

// Combinações prontas, usadas pelo botão "arte de exemplo" do gerador e pela vitrine de modelos.
export const DEMO_STYLES = [
  ...PAPERS.map((paper) => ({ paper, art: 'marca', nome: `${paper.nome.toLowerCase()} com a marca` })),
  { paper: PAPERS[0], art: 'padrao', nome: 'vermelho com padrão repetido' },
];

const paths = new Map(); // cache dos Path2D da marca
function shapes(L) {
  if (!paths.has(L)) paths.set(L, L.paths.map((d) => new Path2D(d)));
  return paths.get(L);
}

// Desenha a marca centrada em (cx, cy), cabendo em maxW × maxH.
function drawLogo(c, L, cx, cy, maxW, maxH, color) {
  const k = Math.min(maxW / L.w, maxH / L.h);
  c.save();
  c.translate(cx - (L.w * k) / 2, cy - (L.h * k) / 2);
  c.scale(k, k);
  c.fillStyle = color;
  for (const p of shapes(L)) c.fill(p, 'evenodd');
  c.restore();
  return { w: L.w * k, h: L.h * k };
}

function text(c, str, x, y, size, color, weight = 500) {
  c.font = `${weight} ${size}px ${DISPLAY}`;
  c.fillStyle = color;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(str, x, y);
}

// Padrão repetido da marca, só dentro da sangria.
function pattern(c, paper, w, h) {
  c.save();
  c.beginPath();
  c.rect(-3, -3, w + 6, h + 6);
  c.clip();
  c.globalAlpha = 0.2;
  // a marca é desenhada uma vez num carimbo e depois só copiada, o que é muito mais leve
  const lw = Math.max(26, Math.min(w, h) / 6), lh = (lw * WORDMARK.h) / WORDMARK.w;
  const px = Math.abs(c.getTransform().a);
  const stamp = document.createElement('canvas');
  stamp.width = Math.max(2, Math.ceil(lw * px));
  stamp.height = Math.max(2, Math.ceil(lh * px));
  const sc = stamp.getContext('2d');
  sc.scale(px, px);
  drawLogo(sc, WORDMARK, lw / 2, lh / 2, lw, lh, paper.ink);
  for (let y = lh, r = 0; y < h + lh; y += lh * 2.3, r++) {
    for (let x = (r % 2) * lw * 0.75; x < w + lw; x += lw * 1.5) c.drawImage(stamp, x - lw / 2, y - lh / 2, lw, lh);
  }
  c.restore();
}

// Frente ou topo: a marca em destaque.
function front(c, paper, style, pw, ph, info) {
  const tall = ph > pw * 1.15;
  const L = tall ? STACKED : WORDMARK;
  const logoColor = paper.logo || paper.ink;
  if (style === 'faixa') {
    const band = ph * 0.26;
    c.fillStyle = paper.accent;
    c.fillRect(-pw / 2, ph / 2 - band, pw, band);
    drawLogo(c, L, 0, -band / 2 - ph * 0.02, pw * 0.66, (ph - band) * 0.56, logoColor);
    text(c, 'arte de exemplo', 0, ph / 2 - band / 2, Math.min(band * 0.3, pw * 0.065), '#ffffff', 600);
  } else if (style === 'etiqueta') {
    const lw = pw * 0.74, lh = Math.min(ph * 0.5, lw * (tall ? 1.05 : 0.5));
    c.fillStyle = paper.accent;
    c.fillRect(-lw / 2, -lh / 2 - ph * 0.04, lw, lh);
    drawLogo(c, L, 0, -ph * 0.04, lw * 0.72, lh * 0.66, paper.labelInk);
    text(c, info.label, 0, lh / 2 + ph * 0.05, Math.min(ph * 0.045, pw * 0.07), paper.ink, 600);
  } else {
    const g = drawLogo(c, L, 0, -ph * 0.06, pw * 0.7, ph * 0.44, logoColor);
    text(c, 'arte de exemplo', 0, -ph * 0.06 + g.h / 2 + Math.min(ph * 0.07, pw * 0.09), Math.min(ph * 0.04, pw * 0.062), paper.ink);
    c.fillStyle = paper.ink;
    c.fillRect(-pw * 0.38, ph * 0.4, pw * 0.76, Math.max(0.5, ph * 0.007));
  }
}

// Costas: marca pequena, bloco de "informações", ícones e código de barras.
function back(c, paper, pw, ph) {
  const ink = paper.ink;
  drawLogo(c, WORDMARK, 0, -ph * 0.34, pw * 0.4, ph * 0.1, paper.logo || ink);
  c.fillStyle = ink;
  c.globalAlpha = 0.75;
  const lh = Math.max(0.8, ph * 0.012), x0 = -pw * 0.34;
  [0.68, 0.6, 0.66, 0.42, 0, 0.64, 0.58, 0.3].forEach((f, i) => { if (f) c.fillRect(x0, -ph * 0.2 + i * lh * 2.6, pw * f, lh); });
  c.globalAlpha = 1;
  const r = Math.min(pw * 0.038, ph * 0.03), yi = ph * 0.3;
  c.lineWidth = Math.max(0.4, r * 0.18);
  c.strokeStyle = ink;
  for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(x0 + r + i * r * 2.6, yi, r, 0, Math.PI * 2); c.stroke(); }
  // código de barras sobre fundo branco
  const bw = pw * 0.28, bh = Math.min(ph * 0.12, bw * 0.6), bx = pw * 0.34 - bw, by = yi - bh / 2;
  c.fillStyle = '#ffffff';
  c.fillRect(bx - bw * 0.06, by - bh * 0.1, bw * 1.12, bh * 1.2);
  c.fillStyle = '#111111';
  const bars = [2, 1, 1, 3, 1, 2, 1, 1, 2, 3, 1, 1, 2, 1, 3, 1, 2, 1, 1, 2];
  const unit = bw / bars.reduce((s, v) => s + v + 1, 0);
  let x = bx;
  for (const v of bars) { c.fillRect(x, by, v * unit, bh); x += (v + 1) * unit; }
}

// Lateral: as medidas da caixa correndo no sentido do comprimento.
function side(c, paper, pw, ph, info) {
  c.save();
  const along = ph >= pw;
  if (along) c.rotate(-Math.PI / 2);
  const len = along ? ph : pw, thick = along ? pw : ph;
  let size = Math.min(thick * 0.24, len * 0.07);
  c.font = `600 ${size}px ${DISPLAY}`;
  const tw = c.measureText(info.label).width;
  if (tw > len * 0.8) size *= (len * 0.8) / tw;
  text(c, info.label, 0, 0, size, paper.ink, 600);
  c.restore();
}

// Pinta a arte no canvas.
// built = resultado de build(); info.label = texto das medidas; paper = cor do papel;
// maxSide = maior lado do canvas em pixels; art = 'marca' | 'padrao' | 'lisa'.
export function paintSkin(canvas, built, info, paper, maxSide = 1600, art = 'marca') {
  const pageW = built.w + 2 * MARGIN, pageH = built.h + 2 * MARGIN;
  const s = Math.min(5, maxSide / Math.max(pageW, pageH));
  canvas.width = Math.round(pageW * s);
  canvas.height = Math.round(pageH * s);
  const c = canvas.getContext('2d');
  c.setTransform(s, 0, 0, s, MARGIN * s, MARGIN * s); // unidades em mm, origem no canto da faca
  c.fillStyle = '#ffffff';
  c.fillRect(-MARGIN, -MARGIN, pageW, pageH);
  c.fillStyle = paper.bg; // cor chapada com sangria de 3 mm
  c.fillRect(-3, -3, built.w + 6, built.h + 6);
  if (art === 'lisa') return canvas; // sem arte: só o papel
  if (art === 'padrao') pattern(c, paper, built.w, built.h);

  const style = art === 'padrao' ? 'etiqueta' : paper.front;
  const marks = built.marks || [];
  if (!marks.length) { // modelos sem painéis nomeados: a marca no centro da faca
    drawLogo(c, WORDMARK, built.w / 2, built.h / 2, built.w * 0.34, built.h * 0.16, paper.logo || paper.ink);
  }
  for (const m of marks) {
    c.save();
    c.translate(m.x + m.w / 2, m.y + m.h / 2);
    c.rotate((m.rot * Math.PI) / 180);
    const turned = Math.abs(m.rot) === 90;
    const pw = turned ? m.h : m.w, ph = turned ? m.w : m.h;
    if (art === 'padrao') { c.fillStyle = paper.bg; c.fillRect(-pw / 2, -ph / 2, pw, ph); } // painel limpo sobre o padrão
    if (m.role === 'frente' || m.role === 'topo') front(c, paper, style, pw, ph, info);
    else if (m.role === 'costas') back(c, paper, pw, ph);
    else side(c, paper, pw, ph, info);
    c.restore();
  }
  return canvas;
}

// Texto das medidas de um modelo, para imprimir na lateral: "80 × 40 × 120 mm".
export function measureLabel(model, p) {
  const keys = ['D', 'D1', 'D2', 'L', 'P', 'H', 'a'].filter((k) => model.params.some((q) => q.k === k));
  return `${keys.map((k) => p[k]).join(' × ')} mm`;
}
