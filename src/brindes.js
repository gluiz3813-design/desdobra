// Brindes: canecas, garrafas, squeezes, copos e latas.
// Em vez de faca, cada um gera o gabarito da área de impressão em tamanho real: a pessoa monta
// a arte por cima no programa dela e envia de volta para ver o produto em 3D.
// Medidas em mm. A linha cheia (camada de corte) é o contorno da área; a tracejada são guias.
import { Drawing, CUT, CREASE } from './geo.js';

const P_D = (def, min = 40, max = 130) => ({ k: 'D', label: 'Diâmetro', def, min, max });
const P_HI = (def, min = 30, max = 320) => ({ k: 'H', label: 'Altura da área de impressão', def, min, max });

// Área reta (cilindro aberto em retângulo): largura = circunferência.
function straight(p, extra) {
  const w = Math.PI * p.D, h = p.H;
  const d = new Drawing();
  d.rect(CUT, 0, 0, w, h);
  d.line(CREASE, w / 2, 0, w / 2, h); // centro da frente
  if (extra) extra(d, w, h);
  const fw = Math.min(w * 0.3, h * 1.1);
  d.mark('frente', w / 2 - fw / 2, 0, fw, h);
  return d;
}

// Faixa reta: altura da impressão = altura do produto menos as bordas sem impressão.
const band = (p) => ({ tipo: 'reta', r: p.D / 2, h: p.H });

// Tronco de cone aberto em arco, com a boca (maior) para cima: a arte fica em pé no gabarito.
function coneGeo(p) {
  const r1 = p.D1 / 2, r2 = p.D2 / 2;
  const s = Math.hypot(p.H, r1 - r2);
  const R1 = (s * r1) / (r1 - r2), R2 = R1 - s;
  const th = (2 * Math.PI * r1) / R1;
  return { r1, r2, s, R1, R2, th, a0: -Math.PI / 2 - th / 2 };
}

export const BRINDES = [
  {
    id: 'caneca', kind: 'brinde', forma: 'caneca', grupo: 'Brindes: canecas', nome: 'Caneca de cerâmica',
    desc: 'Caneca para sublimação. O gabarito dá a volta inteira; a arte que fica atrás da alça aparece pouco.',
    params: [P_D(82, 60, 120), { k: 'H', label: 'Altura da caneca', def: 95, min: 60, max: 160 },
      { k: 'b', label: 'Borda sem impressão', def: 3, min: 0, max: 20 }],
    valida: (p) => (p.H - 2 * p.b < 20 ? ['Borda sem impressão: sobra pouca altura para a arte.'] : []),
    area: (p) => ({ tipo: 'reta', r: p.D / 2, h: p.H - 2 * p.b }),
    build(p) {
      const alca = Math.min(Math.PI * p.D * 0.09, 26); // metade da faixa coberta pela alça
      return straight({ D: p.D, H: p.H - 2 * p.b }, (d, w, h) => {
        d.line(CREASE, alca, 0, alca, h);
        d.line(CREASE, w - alca, 0, w - alca, h);
      });
    },
  },
  {
    id: 'squeeze', kind: 'brinde', forma: 'squeeze', grupo: 'Brindes: garrafas e squeezes', nome: 'Squeeze de alumínio',
    desc: 'Squeeze com tampa de bico. A área de impressão é o corpo reto, entre o fundo e o ombro.',
    params: [P_D(66, 40, 110), P_HI(150)],
    area: band,
    build: (p) => straight(p),
  },
  {
    id: 'garrafa', kind: 'brinde', forma: 'garrafa', grupo: 'Brindes: garrafas e squeezes', nome: 'Garrafa térmica',
    desc: 'Garrafa de inox com tampa de rosca. A área de impressão é o corpo reto.',
    params: [P_D(72, 45, 120), P_HI(180)],
    area: band,
    build: (p) => straight(p),
  },
  {
    id: 'copo-termico', kind: 'brinde', forma: 'tumbler', grupo: 'Brindes: copos', nome: 'Copo térmico com tampa',
    desc: 'Copo reto de inox com tampa e canudo. A área de impressão é o corpo, sem a tampa.',
    params: [P_D(75, 50, 120), P_HI(150)],
    area: band,
    build: (p) => straight(p),
  },
  {
    id: 'long-drink', kind: 'brinde', forma: 'copo', grupo: 'Brindes: copos', nome: 'Copo long drink',
    desc: 'Copo reto, de acrílico ou de vidro. Para copo que afina no fundo, use o copo cônico.',
    params: [P_D(60, 40, 110), P_HI(130, 30, 250)],
    area: band,
    build: (p) => straight(p),
  },
  {
    id: 'copo-conico', kind: 'brinde', forma: 'copo', grupo: 'Brindes: copos', nome: 'Copo cônico',
    desc: 'Copo que afina para o fundo. A arte de copo cônico é um arco, não um retângulo: monte por cima do gabarito.',
    params: [{ k: 'D1', label: 'Diâmetro da boca', def: 90, min: 40, max: 140 },
      { k: 'D2', label: 'Diâmetro do fundo', def: 64, min: 20, max: 138 },
      { k: 'H', label: 'Altura da área de impressão', def: 105, min: 30, max: 250 }],
    valida(p) {
      if (p.D1 - p.D2 < 2) return ['Diâmetro do fundo: precisa ser pelo menos 2 mm menor que a boca. Para copo reto, use o long drink.'];
      return coneGeo(p).th > Math.PI * 1.9 ? ['Altura: o copo ficou cônico demais para um gabarito numa peça só.'] : [];
    },
    area(p) {
      const g = coneGeo(p);
      return { tipo: 'cone', ...g, h: p.H };
    },
    build(p) {
      const { R1, R2, th, a0, s } = coneGeo(p);
      const d = new Drawing();
      const at = (R, a) => [R * Math.cos(a), R * Math.sin(a)];
      d.arc(CUT, 0, 0, R1, a0, th);
      d.arc(CUT, 0, 0, R2, a0, th);
      d.line(CUT, ...at(R2, a0), ...at(R1, a0));
      d.line(CUT, ...at(R2, a0 + th), ...at(R1, a0 + th));
      d.line(CREASE, 0, -R2, 0, -R1); // centro da frente
      const Rm = R2 + s / 2, fw = Math.min(R2 * th * 0.3, s * 1.1);
      d.mark('frente', -fw / 2, -Rm - s * 0.42, fw, s * 0.84);
      return d;
    },
  },
  {
    id: 'lata', kind: 'brinde', forma: 'lata', grupo: 'Brindes: latas', nome: 'Latinha',
    desc: 'Lata de alumínio, tipo refrigerante. A área de impressão é o corpo reto, sem as partes que afinam.',
    params: [P_D(66, 45, 100), P_HI(100, 30, 200)],
    area: band,
    build: (p) => straight(p),
  },
];

// ---------- vestuário: o gabarito é o molde da frente, com a área de impressão marcada ----------
// L = largura do peito (peça deitada, de lado a lado), H = comprimento (do ombro à barra).
// Devolve os contornos da frente e das costas (as costas têm a gola mais rasa), Y para baixo.
const ellipse = (cx, cy, rx, ry, t0, t1, n = 18) =>
  Array.from({ length: n + 1 }, (_, i) => { const t = t0 + ((t1 - t0) * i) / n; return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)]; });

export function garmentOutline(model, p, back = false) {
  const L = p.L, H = p.H;
  if (model.forma === 'regata') {
    const nw = L * 0.42, strap = L * 0.1, armY = L * 0.44, cx = L / 2;
    const nd = back ? L * 0.1 : L * 0.27;
    const xs = cx - nw / 2 - strap;
    // cava esquerda: de cima da alça até a lateral, tirando o canto
    const left = ellipse(0, 0, xs, armY, 0, Math.PI / 2);
    const right = left.map(([x, y]) => [L - x, y]).reverse();
    const neck = ellipse(cx, 0, nw / 2, nd, 0, Math.PI, 24); // da direita para a esquerda, descendo
    return [...left, [0, H], [L, H], ...right, ...neck];
  }
  const sw = L * 0.3, W = L + 2 * sw, cx = W / 2;
  const sh = L * 0.07, nw = L * 0.36, nd = back ? L * 0.06 : L * 0.17;
  const cuffTop = sh + L * 0.3, cuffBot = cuffTop + L * 0.25, armY = L * 0.47;
  const neck = ellipse(cx, 0, nw / 2, nd, 0, Math.PI, 24);
  return [
    [sw, sh], [0, cuffTop], [L * 0.09, cuffBot], [sw, armY], [sw + L * 0.01, H],
    [W - sw - L * 0.01, H], [W - sw, armY], [W - L * 0.09, cuffBot], [W, cuffTop], [W - sw, sh],
    ...neck,
  ];
}

const garment = (forma, nome, desc, defs) => ({
  id: forma, kind: 'brinde', forma, grupo: 'Brindes: vestuário', nome, desc,
  params: [{ k: 'L', label: 'Largura do peito', def: defs.L, min: 300, max: 800 },
    { k: 'H', label: 'Comprimento', def: defs.H, min: 450, max: 1000 },
    { k: 'aw', label: 'Largura da estampa', def: defs.aw, min: 50, max: 600 },
    { k: 'ah', label: 'Altura da estampa', def: defs.ah, min: 50, max: 800 },
    { k: 'at', label: 'Estampa: distância do ombro', def: defs.at, min: 20, max: 400 }],
  valida(p) {
    const e = [];
    if (p.aw > p.L - 40) e.push('Largura da estampa: precisa caber no peito, com 20 mm de folga de cada lado.');
    if (p.at + p.ah > p.H - 20) e.push('Altura da estampa: passou da barra. Diminua a altura ou a distância do ombro.');
    if (p.H < p.L * 0.9) e.push('Comprimento: curto demais para esta largura de peito.');
    return e;
  },
  area: (p) => ({ tipo: 'peca', w: p.aw, h: p.ah, top: p.at }),
  build(p) {
    const d = new Drawing();
    const pts = garmentOutline(this, p);
    d.poly(CUT, pts, true);
    const cx = (forma === 'regata' ? p.L : p.L * 1.6) / 2;
    d.rect(CREASE, cx - p.aw / 2, p.at, p.aw, p.ah);
    d.mark('frente', cx - p.aw / 2, p.at, p.aw, p.ah);
    return d;
  },
});

// Vestuário fica fora da lista por enquanto: o 3D da peça ainda não ficou bom o bastante.
// Para voltar, junte VESTUARIO a BRINDES.
export const VESTUARIO = [
  garment('camiseta', 'Camiseta', 'Camiseta de manga curta. O gabarito é a frente da peça deitada, com a área da estampa tracejada; a arte pode cobrir a peça toda.',
    { L: 520, H: 720, aw: 280, ah: 360, at: 110 }),
  garment('regata', 'Regata', 'Regata sem manga. O gabarito é a frente da peça deitada, com a área da estampa tracejada; a arte pode cobrir a peça toda.',
    { L: 500, H: 720, aw: 260, ah: 340, at: 190 }),
];

// Ponto do gabarito (antes de encostar em 0,0) para a posição u (0 a 1, em volta, começando atrás)
// e v (0 embaixo, 1 em cima) da área de impressão. Usado para pôr a arte no 3D.
// 'cone-papel': o tronco de cone de papel, com a boca menor em cima e o arco virado para baixo.
export function templatePoint(model, p, u, v) {
  const a = model.area(p);
  if (a.tipo === 'reta') return [u * Math.PI * 2 * a.r, (1 - v) * a.h];
  if (a.tipo === 'cone-papel') {
    const ang = a.a0 + (1 - u) * a.th, R = a.R2 + (1 - v) * a.s;
    return [R * Math.cos(ang), R * Math.sin(ang)];
  }
  const ang = a.a0 + u * a.th, R = a.R2 + v * a.s;
  return [R * Math.cos(ang), R * Math.sin(ang)];
}
