// Caixa maleta com alça, reproduzida da faca de referência do cliente
// (250 × 164 × 197 mm, material de 2 mm). Os números fixos abaixo são as medidas lidas
// daquela faca; as folgas acompanham a espessura (k = t / 2) e as abas do fundo
// acompanham as medidas da caixa nas mesmas proporções.
//
// Desenho: os 4 painéis empilhados na vertical (lateral, frente, lateral, costas) e a aba
// de cola embaixo. À esquerda ficam as alças e as abas triangulares; à direita, o fundo 1-2-3.
import { Drawing, CUT, CREASE, GUIDE } from './geo.js';

const NOTCH_DEPTH = 22.7;  // fundo do entalhe em V, medido da borda de cima da alça
const NOTCH_AT = 37.4;     // distância do fundo do entalhe até a ponta da alça
const NOTCH_OUT = 49.8;    // onde o entalhe volta à borda de cima
const EAR_R = 11.8;        // raio da orelha na ponta da alça
const EAR_SWEEP = 2.2653;  // abertura do arco da orelha, em radianos (129,8°)
const TIP_R = 5.85;        // raio da ponta da aba triangular
const CORNER_R = 21.3;     // raio dos cantos da lingueta e do recorte do fundo

// Medidas derivadas, usadas pelo desenho e pela conferência com a faca de referência.
export function maletaDims(p) {
  const t = p.t, k = t / 2;
  const A = p.L + t, B = p.P + t, Hb = p.H + t, hA = p.alca;
  const roof = B / 2 + 1.05 * t;
  // o rasgo da aba triangular termina onde ela encontra o entalhe da alça
  const slotFar = Math.hypot(hA - NOTCH_DEPTH, NOTCH_AT + 0.6 * t) + t + 0.25;
  const tilt = (Math.atan2(hA - NOTCH_DEPTH, NOTCH_AT + 0.6 * t) * 180) / Math.PI;
  return {
    t, k, A, B, Hb, hA, roof, slotFar, tilt,
    yb: [0, B, B + A, 2 * B + A, 2 * B + 2 * A],
    rl: 2.4 * k,
    slotW: 2 * t + 1.9,
    tip: slotFar + 26.1,
    Xf: roof + hA,
    d2: 0.5415 * B, d4: 0.773 * B, ds: 0.383 * A,
    tw: 0.4929 * A, nw: 0.5115 * A,
  };
}

function build(p) {
  const d = new Drawing();
  const g = maletaDims(p);
  const { k, A, B, Hb, hA, roof, yb, rl, Xf } = g;
  // Na faca de referência cada aba começa e termina um pouco fora do vinco do painel;
  // os recuos abaixo (em mm para material de 2 mm) são os medidos nela.
  const yEnd = yb[4] - 1.3 * k;                      // fim do corpo, onde nasce a aba de cola
  const handle = { 1: [yb[1] + 1.2 * k, yb[2] - 2.3 * k], 3: [yb[3] + 1.9 * k, yEnd] };
  const tri = { 0: [0, yb[1]], 2: [yb[2] - 1.1 * k, yb[3] + 0.7 * k] };

  // ---------- corpo ----------
  const triFold = 90 - g.tilt; // a aba triangular sobe inclinada até o entalhe da alça
  d.line(CREASE, 0, yb[0], 0, yb[1], triFold);
  d.line(CREASE, 0, yb[1], 0, yb[2]);
  d.line(CREASE, 0, yb[2], 0, yb[3], triFold);
  d.line(CREASE, 0, yb[3], 0, yEnd);
  d.line(CREASE, Hb, 0, Hb, yEnd);
  for (const i of [1, 2, 3]) d.line(CREASE, 0, yb[i], Hb, yb[i]);
  d.line(CUT, -4.6 * k, 0, Hb + 2.4 * k, 0);
  // aba de cola: nasce no fim do corpo e o vinco fica um pouco abaixo, como na referência
  const gd = Math.min(18.8, B * 0.3), gt = 7.3;
  const gx = (gt * (yb[4] - yEnd)) / (yb[4] + gd - yEnd);
  d.poly(CUT, [[0, yEnd], [gt, yb[4] + gd], [Hb - gt, yb[4] + gd], [Hb, yEnd]]);
  d.line(CREASE, gx, yb[4], Hb - gx, yb[4]);

  // painéis para a arte de exemplo: o topo da caixa fica à esquerda do desenho
  d.mark('lado', 0, yb[0], Hb, B, -90).mark('frente', 0, yb[1], Hb, A, -90)
    .mark('lado', 0, yb[2], Hb, B, -90).mark('costas', 0, yb[3], Hb, A, -90);

  // ---------- esquerda: abas triangulares com rasgo (painéis laterais) ----------
  for (const i of [0, 2]) {
    const [y0, y1] = tri[i];
    const x0 = i === 0 ? -4.6 * k : -rl;
    // o vértice fica no encontro das duas arestas; na aba de cima um canto começa mais à esquerda
    const yc = i === 0 ? (y0 + y1) / 2 - 0.9 * k : (y0 + y1) / 2;
    let apex = g.tip; // vértice teórico, antes de arredondar a ponta
    for (let n = 0; n < 4; n++) apex = g.tip + TIP_R / Math.sin(Math.atan(((y1 - y0) / 2) / (apex - rl))) - TIP_R;
    d.poly(CUT, [[x0, y0], [-apex, yc, TIP_R], [-rl, y1]]);
    d.rect(CUT, -g.slotFar, yc - g.slotW / 2, g.slotFar - rl, g.slotW);
  }

  // ---------- esquerda: alças (painéis maiores) ----------
  for (const i of [1, 3]) {
    const [ya, yz] = handle[i];
    const X = (v) => -Xf + v;
    // Ponta da alça: orelha em arco (raio 11,8) tangente à borda da ponta e à rampa do entalhe,
    // depois o entalhe em V. s = +1 na ponta de cima, -1 na de baixo.
    const end = (y0, s, fromX) => {
      d.line(CUT, fromX, y0, X(EAR_R + 0.1), y0);
      d.arc(CUT, X(EAR_R + 0.1), y0 + s * EAR_R, EAR_R, (-s * Math.PI) / 2, -s * EAR_SWEEP);
      d.poly(CUT, [[X(2.83), y0 + s * 19.35], [X(15.56), y0 + s * 34.7, 0.5],
        [X(NOTCH_DEPTH), y0 + s * 34.7, 1.6], [X(NOTCH_DEPTH), y0 + s * NOTCH_AT], [X(0), y0 + s * NOTCH_OUT]]);
    };
    end(ya, 1, -rl);
    end(yz, -1, i === 3 ? 0 : -rl);
    d.line(CUT, X(0), ya + NOTCH_OUT, X(0), yz - NOTCH_OUT);
    d.line(CREASE, -roof, ya, -roof, yz, -90); // a alça fica em pé
    d.slot(CUT, -roof - hA / 2, (ya + yz) / 2, 29.6, Math.max(40, Math.min(106.5, yz - ya - 2 * 62)));
  }
  // cortes curtos que separam alça e aba triangular vizinhas
  d.line(CUT, -rl, tri[0][1], -rl, handle[1][0]);
  d.line(CUT, -rl, handle[1][1], -rl, tri[2][0]);
  d.line(CUT, -rl, tri[2][1], -rl, handle[3][0]);

  // ---------- direita: fundo de encaixe 1-2-3 ----------
  const R = (x) => Hb + x;
  const { d2, d4, ds, tw, nw } = g;
  const jx = 3.9 * k, jx3 = 1.9 * k;
  // abas laterais em gancho; a medida corre a partir da borda vizinha à aba da lingueta
  const hook = (near, s, farX, farY) => [
    [R(jx), near + s * 1.1 * k], [R(ds), near + s * 3.5 * k], [R(ds), near + s * (B / 2 + 6.8), 4],
    [R(0.693 * ds), near + s * (B / 2 - 1.1)], [R(farX), farY],
  ];
  d.poly(CUT, hook(yb[1], -1, 2.4 * k, 0));
  d.poly(CUT, hook(yb[2] - 1.1 * k, 1, jx3, yb[3] - 0.5 * k));
  // aba com a lingueta (frente)
  const ya2 = yb[1] + 1.2 * k, yz2 = yb[2] - 2.3 * k, yc2 = (ya2 + yz2) / 2;
  const rc = Math.min(CORNER_R, (d4 - d2) * 0.55, tw * 0.3);
  d.poly(CUT, [[R(jx), ya2], [R(d2), yc2 - tw / 2], [R(d4), yc2 - tw / 2, rc], [R(d4), yc2 + tw / 2, rc],
    [R(d2), yc2 + tw / 2], [R(jx), yz2]]);
  // aba com o recorte que recebe a lingueta (costas)
  const ya4 = yb[3] + 1.9 * k, yc4 = yb[3] + A / 2 + 0.3 * k;
  const nd = (d4 - d2) + 4.1;
  d.poly(CUT, [[R(jx3), ya4], [R(d4), ya4 + 2.4 * k], [R(d4), yc4 - nw / 2, rc], [R(d4 - nd), yc4 - nw / 2],
    [R(d4 - nd), yc4 + nw / 2], [R(d4), yc4 + nw / 2, rc], [R(d4), yb[4] - 3.7 * k], [R(0), yEnd]]);
  // cortes curtos entre abas vizinhas
  d.line(CUT, R(jx), yb[1] - 1.1 * k, R(jx), ya2);
  d.line(CUT, R(jx), yz2, R(jx), yb[2]);
  d.line(CUT, R(jx3), yb[3] - 0.5 * k, R(jx3), ya4);

  // ---------- linhas de apoio: separam as abas na montagem 3D ----------
  // (onde a referência prolonga o vinco para fora do corpo, a linha é um vinco de verdade)
  d.line(CREASE, -rl, tri[0][1], 0, yb[1], null);
  d.line(GUIDE, -rl, tri[2][0], 0, yb[2], null);
  d.line(GUIDE, -rl, tri[2][1], 0, yb[3], null);
  d.line(CREASE, Hb, yb[1], R(jx), yb[1], null);
  d.line(CREASE, Hb, yb[2], R(jx), yb[2], null);
  d.line(GUIDE, Hb, yb[3], R(jx3), yb[3], null);
  return d;
}

export const maleta = {
  id: 'maleta', grupo: 'Caixas com alça', nome: 'Caixa maleta com alça',
  desc: 'As alças sobem das duas faces maiores e travam nas abas triangulares das laterais. Fundo de encaixe 1-2-3, sem cola no fundo.',
  params: [
    { k: 'L', label: 'Largura', def: 250, min: 150, max: 800 },
    { k: 'P', label: 'Profundidade', def: 164, min: 90, max: 500 },
    { k: 'H', label: 'Altura', def: 197, min: 40, max: 800 },
    { k: 'alca', label: 'Altura da alça', def: 89, min: 65, max: 150 },
    { k: 't', label: 'Espessura do material', def: 2, min: 0.5, max: 5, step: 0.1 },
  ],
  build,
};

// ---------- o mesmo topo com alça, para caixas desenhadas em pé ----------
// Na maleta o topo fica à esquerda do desenho; nas caixas de corpo tubular ele fica em cima.
// Este adaptador troca os eixos (e inverte o sentido dos arcos) para reaproveitar as mesmas medidas.
const transposed = (d) => ({
  line: (L, x1, y1, x2, y2, f) => d.line(L, y1, x1, y2, x2, f),
  poly: (L, pts) => d.poly(L, pts.map(([x, y, r]) => [y, x, r])),
  arc: (L, cx, cy, r, a0, da) => d.arc(L, cy, cx, r, Math.PI / 2 - a0, -da),
  rect: (L, x, y, w, h) => d.rect(L, y, x, h, w),
  slot: (L, cx, cy, w, h) => d.slot(L, cy, cx, h, w),
});

// xs = [x0..x4] do corpo tubular (costas, lado, frente, lado); o topo do corpo fica em y = 0.
// Alças nas duas faces maiores, abas triangulares com rasgo nas laterais.
export function carryTop(d, xs, t, hA) {
  const T = transposed(d); // coordenadas (X, Y) = (altura acima do corpo com sinal trocado, posição ao longo do corpo)
  const k = t / 2, rl = 2.4 * k, ins = 1.75 * k;
  const B = xs[2] - xs[1];
  const g = maletaDims({ L: xs[1] - xs[0] - t, P: B - t, H: 0, alca: hA, t });
  const { roof, Xf } = g;
  const triFold = 90 - g.tilt;

  // abas triangulares com rasgo (painéis laterais 1 e 3)
  for (const i of [1, 3]) {
    const y0 = xs[i], y1 = xs[i + 1], yc = (y0 + y1) / 2;
    let apex = g.tip;
    for (let n = 0; n < 4; n++) apex = g.tip + TIP_R / Math.sin(Math.atan(((y1 - y0) / 2) / (apex - rl))) - TIP_R;
    T.poly(CUT, [[-rl, y0], [-apex, yc, TIP_R], [-rl, y1]]);
    T.rect(CUT, -g.slotFar, yc - g.slotW / 2, g.slotFar - rl, g.slotW);
    T.line(CREASE, 0, y0, 0, y1, triFold);
  }

  // alças (painéis maiores 0 e 2)
  for (const i of [0, 2]) {
    const ya = xs[i] + ins, yz = xs[i + 1] - ins;
    const X = (v) => -Xf + v;
    const end = (y0, s) => {
      T.line(CUT, -rl, y0, X(EAR_R + 0.1), y0);
      T.arc(CUT, X(EAR_R + 0.1), y0 + s * EAR_R, EAR_R, (-s * Math.PI) / 2, -s * EAR_SWEEP);
      T.poly(CUT, [[X(2.83), y0 + s * 19.35], [X(15.56), y0 + s * 34.7, 0.5],
        [X(NOTCH_DEPTH), y0 + s * 34.7, 1.6], [X(NOTCH_DEPTH), y0 + s * NOTCH_AT], [X(0), y0 + s * NOTCH_OUT]]);
    };
    end(ya, 1);
    end(yz, -1);
    T.line(CUT, X(0), ya + NOTCH_OUT, X(0), yz - NOTCH_OUT);
    T.line(CREASE, -roof, ya, -roof, yz, -90); // a alça fica em pé
    T.slot(CUT, -roof - hA / 2, (ya + yz) / 2, 29.6, Math.max(40, Math.min(106.5, yz - ya - 2 * 62)));
    T.line(CREASE, 0, xs[i], 0, xs[i + 1]);
    // cortes curtos que separam a alça das abas vizinhas
    T.line(CUT, -rl, xs[i], -rl, ya);
    T.line(CUT, -rl, yz, -rl, xs[i + 1]);
  }
  // fecha as duas pontas do corpo
  T.line(CUT, -rl, xs[0], 0, xs[0]);
  T.line(CUT, -rl, xs[4], 0, xs[4]);
  // linhas de apoio: separam as abas na montagem 3D
  for (const i of [1, 2, 3]) T.line(GUIDE, -rl, xs[i], 0, xs[i], null);
}
