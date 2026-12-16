// Os 12 modelos paramétricos. Medidas internas em mm.
// L = largura (frente), P = profundidade (lateral), H = altura, t = espessura do material.
import { Drawing, CUT, CREASE, PERF, GUIDE, edgeFlap, mirror, clamp } from './geo.js';
import { maleta, carryTop } from './maleta.js';
import { BRINDES } from './brindes.js';

// ---------- abas para cima / para baixo numa aresta horizontal ----------
// As formas são sempre escritas com u = 0 na esquerda (xa).
const up = (d, xa, xb, y, gp, shape, extra) =>
  edgeFlap(d, xb, y, xa, y, gp, gp, mirror(shape), extra && ((dd, w) => extra(dd, w, (u) => w - u)));
const down = (d, xa, xb, y, gp, shape, extra) =>
  edgeFlap(d, xa, y, xb, y, gp, gp, shape, extra && ((dd, w) => extra(dd, w, (u) => u)));

// ---------- formas reutilizáveis ----------
const tuckShape = (dep, tk, ins) => (w) => {
  const r = Math.min(tk * 0.6, w / 4);
  return [[0, 0], [0, dep], [ins, dep], [ins, dep + tk, r], [w - ins, dep + tk, r], [w - ins, dep], [w, dep], [w, 0]];
};
const tuckExtra = (dep, ins) => (d, w) => d.line(CREASE, ins, dep, w - ins, dep);

// Aba de pó (orelha): ombro reto do lado da trava (u = 0), chanfro do outro.
const dustShape = (dep) => (w) => {
  const sh = dep * 0.45, tp = Math.min(dep * 0.2, w * 0.2), ch = Math.min(dep * 0.5, w * 0.35);
  return [[0, 0], [0, sh], [tp, dep, 2], [w - ch, dep, 2], [w, dep - ch], [w, 0]];
};

const gap = (t) => Math.max(t, 0.5);
const tuckDepth = (B) => clamp(B * 0.5, 10, 20);
const dustDepth = (A, B) => Math.min(B * 0.75, A / 2 - 1);

// ---------- corpo tubular: aba de cola + 4 painéis ----------
function tube(d, A, B, Hh, t) {
  const xs = [0, A, A + B, 2 * A + B, 2 * A + 2 * B - t / 2];
  const g = Math.min(clamp(B * 0.5, 8, 18), B - 2);
  for (let i = 0; i < 4; i++) d.line(CREASE, xs[i], 0, xs[i], Hh);
  d.line(CUT, xs[4], 0, xs[4], Hh);
  const tp = Math.min(g * 0.35, Hh * 0.1);
  d.poly(CUT, [[0, 0], [-g, tp], [-g, Hh - tp], [0, Hh]]);
  d.mark('costas', xs[0], 0, A, Hh).mark('lado', xs[1], 0, B, Hh).mark('frente', xs[2], 0, A, Hh).mark('lado', xs[3], 0, xs[4] - xs[3], Hh);
  return xs;
}

const dims = (p) => ({ A: p.L + p.t, B: p.P + p.t, Hh: p.H + p.t });

// ---------- fechamentos de topo ----------
function topTuck(d, xs, t) {
  const A = xs[1] - xs[0], B = xs[2] - xs[1], gp = gap(t), ins = gap(t);
  const dep = B - t / 2, tk = tuckDepth(B), dd = dustDepth(A, B);
  up(d, xs[0], xs[1], 0, 0, tuckShape(dep, tk, ins), tuckExtra(dep, ins));
  up(d, xs[1], xs[2], 0, gp, dustShape(dd));
  d.line(CUT, xs[2], 0, xs[3], 0);
  up(d, xs[3], xs[4], 0, gp, mirror(dustShape(dd)));
}

// Topo com alça: o mesmo mecanismo medido na faca da caixa maleta (ver maleta.js).
function topHandle(d, xs, t, hA) {
  carryTop(d, xs, t, hA);
}

// ---------- fechamentos de fundo ----------
function bottomTuck(d, xs, y, t) {
  const A = xs[1] - xs[0], B = xs[2] - xs[1], gp = gap(t), ins = gap(t);
  const dep = B - t / 2, tk = tuckDepth(B), dd = dustDepth(A, B);
  d.line(CUT, xs[0], y, xs[1], y);
  down(d, xs[1], xs[2], y, gp, mirror(dustShape(dd)));
  down(d, xs[2], xs[3], y, 0, tuckShape(dep, tk, ins), tuckExtra(dep, ins));
  down(d, xs[3], xs[4], y, gp, dustShape(dd));
}

// Fundo manual 1-2-3, nas proporções medidas na faca da caixa maleta:
// 1) aba das costas, com o recorte; 2) abas laterais em gancho; 3) aba da frente, com a lingueta
// que entra no recorte. A lingueta é 4,7 mm mais estreita que o recorte, como na faca medida.
function bottomSnap(d, xs, y, t) {
  const A = xs[1] - xs[0], B = xs[2] - xs[1], gp = gap(t), k = t / 2;
  const d2 = 0.5415 * B, d4 = 0.773 * B, ds = Math.min(0.383 * A, A / 2 - 2);
  const nw = 0.5115 * A, tw = nw - Math.min(4.7, nw * 0.06), nd = (d4 - d2) + Math.min(4.1, d2 * 0.1);
  const rc = Math.min(21.3, (d4 - d2) * 0.55, tw * 0.3);
  const notched = (w) => [[0, 0], [2.4 * k, d4], [w / 2 - nw / 2, d4, rc], [w / 2 - nw / 2, d4 - nd],
    [w / 2 + nw / 2, d4 - nd], [w / 2 + nw / 2, d4, rc], [w - 2.4 * k, d4], [w, 0]];
  const tongue = (w) => [[0, 0], [w / 2 - tw / 2, d2], [w / 2 - tw / 2, d4, rc], [w / 2 + tw / 2, d4, rc],
    [w / 2 + tw / 2, d2], [w, 0]];
  // gancho: a parte cheia fica do lado da aba da lingueta (u = 0)
  const hook = (w) => [[0, 0], [2.4 * k, ds], [w / 2 + Math.min(6.8, w * 0.08), ds, Math.min(4, ds * 0.2)],
    [w / 2 - Math.min(1.1, w * 0.02), 0.693 * ds], [w, 0]];
  down(d, xs[0], xs[1], y, gp, notched);
  down(d, xs[1], xs[2], y, gp, mirror(hook));
  down(d, xs[2], xs[3], y, gp, tongue);
  down(d, xs[3], xs[4], y, gp, hook);
}

// Fundo automático: abas grandes com vinco a 45° e triângulo de cola sobre a aba lateral vizinha.
function bottomAuto(d, xs, y, t) {
  const B = xs[2] - xs[1], gp = gap(t);
  // Cada aba grande tem uma metade funda e uma rasa. Como as duas abas ficam giradas 180°
  // uma em relação à outra, a metade funda de uma passa por baixo da rasa da outra e trava.
  const depths = (w) => {
    const dsh = Math.min(B / 2 - 1, w * 0.42);
    const lk = Math.min(clamp(B * 0.15, 4, 10), w * 0.12);
    return { dsh, dp: dsh + 1 + lk };
  };
  const big = (w) => {
    const { dsh, dp } = depths(w);
    const c = Math.min(dp * 0.4, w * 0.15), sl = (dp - dsh) / 2;
    return [[0, 0], [0, dp - c], [c, dp], [w / 2 - sl, dp, 1.5], [w / 2 + sl, dsh], [w - dsh, dsh], [w, dsh * 0.5], [w, 0]];
  };
  const bigExtra = (dd, w) => {
    const { dsh } = depths(w);
    dd.line(CREASE, w, 0, w - dsh, dsh, 0);
  };
  const small = (w) => {
    const dS = Math.min(B * 0.5, w * 0.9);
    return [[0, 0], [0, dS], [w * 0.45, dS], [w, dS * 0.25], [w, 0]];
  };
  down(d, xs[0], xs[1], y, gp, big, bigExtra);
  down(d, xs[1], xs[2], y, gp, small);
  down(d, xs[2], xs[3], y, gp, big, bigExtra);
  down(d, xs[3], xs[4], y, gp, small);
}

// Serrilha do display: desce das quinas traseiras até a altura da frente.
function displayPerf(d, xs, Hh, hf) {
  const yf = Hh - clamp(hf, 5, Hh - 5);
  d.line(PERF, xs[1], 0, xs[2], yf);
  d.line(PERF, xs[2], yf, xs[3], yf);
  d.line(PERF, xs[3], yf, xs[4], 0);
}

// ---------- bandeja de parede dupla (gaveta, base e tampa da caixa moldura) ----------
// IL × IW × H internos; m = largura da moldura (2t = parede dupla simples).
function tray(d, ox, oy, IL, IW, H, t, m, role) {
  const BL = IL + 2 * m + 2 * t, BW = IW + 2 * m + 2 * t;
  if (role) d.mark(role, ox, oy, BL, BW);
  const v1 = H + t, v2 = v1 + m, v3 = v2 + H;
  const f = clamp(Math.min(IL, IW) * 0.2, 6, 15);
  const i2 = m + t, fi = 2, rl = t + 0.5;
  const e = Math.min(BW / 2 - 1, H);
  const wall = (ears) => (w) => {
    const inner = [[i2, v2], [i2, v3], [i2 + fi, v3 + f, 1.5], [w - i2 - fi, v3 + f, 1.5], [w - i2, v3], [w - i2, v2]];
    return ears ? [[0, v1], ...inner, [w, v1]] : [[0, 0], [0, v1], ...inner, [w, v1], [w, 0]];
  };
  const ear = (w) => [[0, 0], [1.5, e, 3], [w - 1.5, e, 3], [w, 0]];
  const details = (ears) => (dd, w) => {
    dd.line(CREASE, 0, v1, w, v1);
    dd.line(CREASE, i2, v2, w - i2, v2);
    dd.line(CREASE, i2, v3, w - i2, v3, -90);
    if (ears) {
      edgeFlap(dd, 0, 0, 0, v1, rl, rl, ear);
      edgeFlap(dd, w, v1, w, 0, rl, rl, ear);
    }
  };
  d.at(ox, oy, 0, () => {
    edgeFlap(d, BL, 0, 0, 0, 0, 0, wall(true), details(true));
    edgeFlap(d, 0, BW, BL, BW, 0, 0, wall(true), details(true));
    edgeFlap(d, 0, 0, 0, BW, 0, 0, wall(false), details(false));
    edgeFlap(d, BL, BW, BL, 0, 0, 0, wall(false), details(false));
  });
  return { BL, BW };
}

// ---------- bandeja de parede simples, com abas de cola nos cantos ----------
function simpleTray(d, ox, oy, IL, IW, H, t, role) {
  const BL = IL + 2 * t, BW = IW + 2 * t, rl = t + 0.5;
  if (role) d.mark(role, ox, oy, BL, BW);
  const g = Math.min(clamp(H * 0.7, 8, 22), BW / 2 - 1);
  const tab = (w) => [[0, 0], [1.5, g, 2], [w - 3, g, 2], [w, 0]];
  const withTabs = (dd, w) => {
    edgeFlap(dd, 0, 0, 0, H, rl, rl, tab);
    edgeFlap(dd, w, H, w, 0, rl, rl, mirror(tab));
  };
  const free = (w) => [[0, H], [w, H]];
  const plain = (w) => [[0, 0], [0, H], [w, H], [w, 0]];
  d.at(ox, oy, 0, () => {
    edgeFlap(d, BL, 0, 0, 0, 0, 0, free, withTabs);
    edgeFlap(d, 0, BW, BL, BW, 0, 0, free, withTabs);
    edgeFlap(d, 0, 0, 0, BW, 0, 0, plain);
    edgeFlap(d, BL, BW, BL, 0, 0, 0, plain);
  });
  return { BL, BW };
}

// ---------- parâmetros ----------
const P_L = { k: 'L', label: 'Largura', def: 80, min: 25, max: 800 };
const P_P = { k: 'P', label: 'Profundidade', def: 40, min: 15, max: 600 };
const P_H = { k: 'H', label: 'Altura', def: 120, min: 15, max: 900 };
const P_T = { k: 't', label: 'Espessura do material', def: 0.4, min: 0.2, max: 5, step: 0.1 };
const base = [P_L, P_P, P_H, P_T];
const withDef = (prm, def) => ({ ...prm, def });

export const MODELS = [
  {
    id: 'cartucho', grupo: 'Caixas cartucho', nome: 'Caixa fundo cartucho',
    desc: 'Tampa e fundo de lingueta em lados opostos.',
    params: base,
    build(p) {
      const d = new Drawing(), { A, B, Hh } = dims(p);
      const xs = tube(d, A, B, Hh, p.t);
      topTuck(d, xs, p.t);
      bottomTuck(d, xs, Hh, p.t);
      return d;
    },
  },
  {
    id: 'manual', grupo: 'Caixas cartucho', nome: 'Caixa fundo manual (1-2-3)',
    desc: 'Tampa de lingueta e fundo de encaixe montado à mão, sem cola no fundo.',
    params: base,
    build(p) {
      const d = new Drawing(), { A, B, Hh } = dims(p);
      const xs = tube(d, A, B, Hh, p.t);
      topTuck(d, xs, p.t);
      bottomSnap(d, xs, Hh, p.t);
      return d;
    },
  },
  {
    id: 'automatico', grupo: 'Caixas cartucho', nome: 'Caixa fundo automático',
    desc: 'Fundo colado que se arma sozinho ao abrir a caixa.',
    params: base,
    build(p) {
      const d = new Drawing(), { A, B, Hh } = dims(p);
      const xs = tube(d, A, B, Hh, p.t);
      topTuck(d, xs, p.t);
      bottomAuto(d, xs, Hh, p.t);
      return d;
    },
  },
  {
    id: 'display-manual', grupo: 'Displays expositores', nome: 'Display expositor, fundo manual',
    desc: 'A frente destaca pela serrilha e a tampa vira testeira.',
    params: [P_L, withDef(P_P, 60), withDef(P_H, 140), { k: 'hf', label: 'Altura da frente', def: 45, min: 5, max: 800 }, P_T],
    build(p) {
      const d = new Drawing(), { A, B, Hh } = dims(p);
      const xs = tube(d, A, B, Hh, p.t);
      topTuck(d, xs, p.t);
      bottomSnap(d, xs, Hh, p.t);
      displayPerf(d, xs, Hh, p.hf);
      return d;
    },
  },
  {
    id: 'display-automatico', grupo: 'Displays expositores', nome: 'Display expositor, fundo automático',
    desc: 'O mesmo expositor, com fundo automático colado.',
    params: [P_L, withDef(P_P, 60), withDef(P_H, 140), { k: 'hf', label: 'Altura da frente', def: 45, min: 5, max: 800 }, P_T],
    build(p) {
      const d = new Drawing(), { A, B, Hh } = dims(p);
      const xs = tube(d, A, B, Hh, p.t);
      topTuck(d, xs, p.t);
      bottomAuto(d, xs, Hh, p.t);
      displayPerf(d, xs, Hh, p.hf);
      return d;
    },
  },
  {
    id: 'sacola', grupo: 'Sacolas', nome: 'Sacola de papel', pe3d: true, // no 3D fica em pé, apoiada no fundo
    desc: 'Fole lateral, dobra de reforço na boca e furos para a alça.',
    params: [withDef(P_L, 200), { ...P_P, label: 'Fole', def: 80 }, withDef(P_H, 260),
      { k: 'dobra', label: 'Dobra da boca', def: 40, min: 25, max: 80 },
      { k: 'furos', label: 'Distância entre furos', def: 80, min: 20, max: 600 },
      { ...P_T, def: 0.2 }],
    build(p) {
      const d = new Drawing();
      const A = p.L, B = p.P, Hh = p.H, g = 20, turn = p.dobra;
      const db = B / 2 + clamp(B * 0.25, 10, 25);
      const xs = [0, A, A + B, 2 * A + B, 2 * A + 2 * B];
      const yt = -turn, yb = Hh + db, yf = Hh - B / 2;
      d.rect(CUT, -g, yt, xs[4] + g, yb - yt);
      // Na montagem 3D o fundo aparece simplificado: as abas dobram soltas, sem os vincos em diagonal.
      for (let i = 0; i < 4; i++) {
        d.line(CREASE, xs[i], yt, xs[i], 0, -90); // a dobra da boca vira para dentro, então o vinco inverte
        d.line(CREASE, xs[i], 0, xs[i], Hh);
        d.line(CREASE, xs[i], Hh, xs[i], yb, null);
      }
      d.line(CREASE, -g, 0, xs[4], 0, 180);
      d.line(CREASE, -g, Hh, xs[4], Hh);
      d.line(CREASE, -g, yf, xs[4], yf, 0);
      for (const x of [xs[1], xs[3]]) {
        d.line(CREASE, x + B / 2, yt, x + B / 2, yb, 0);
        d.line(CREASE, x, Hh, x + B / 2, yf, 0);
        d.line(CREASE, x + B, Hh, x + B / 2, yf, 0);
      }
      // no fundo, a diagonal de 45° nasce no canto do fole e entra na aba da face maior vizinha
      d.line(CREASE, xs[1], Hh, xs[1] - db, yb, 0);
      d.line(CREASE, xs[2], Hh, xs[2] + db, yb, 0);
      d.line(CREASE, xs[3], Hh, xs[3] - db, yb, 0);
      d.line(CREASE, xs[0], Hh, xs[0] + db, yb, 0);
      d.mark('frente', xs[0], 0, A, Hh).mark('lado', xs[1], 0, B, Hh).mark('costas', xs[2], 0, A, Hh).mark('lado', xs[3], 0, B, Hh);
      const hs = Math.min(p.furos, A - 30), hy = Math.min(20, turn - 8);
      for (const x of [xs[0], xs[2]]) {
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) d.circle(CUT, x + A / 2 + sx * hs / 2, sy * hy, 2.5);
      }
      return d;
    },
  },
  {
    id: 'transporte', grupo: 'Transporte e e-commerce', nome: 'Caixa para transporte',
    desc: 'Uma peça, sem cola, tampa articulada e paredes travadas por dentes.',
    params: [withDef(P_L, 200), withDef(P_P, 150), withDef(P_H, 60), { ...P_T, def: 1.5 }],
    build(p) {
      const d = new Drawing(), t = p.t, H = p.H;
      const BL = p.L + 4 * t, BW = p.P + 2 * t;
      const Hb = H + t, LD = BW + t, yb = -Hb, yl = yb - LD, fl = H - t;
      const rl = t + 0.5;
      // base, parede traseira e tampa
      d.line(CREASE, 0, 0, BL, 0);
      d.line(CREASE, 0, yb, BL, yb);
      d.mark('topo', 0, yl, BL, LD).mark('lado', 0, BW, BL, H);
      edgeFlap(d, BL, yl, 0, yl, rl, rl, (w) => [[0, 0], [3, fl, Math.min(fl * 0.6, w * 0.12)], [w - 3, fl, Math.min(fl * 0.6, w * 0.12)], [w, 0]]);
      const e = Math.min(BW / 2 - 2, H * 1.2);
      const ear = (w) => [[0, 0], [2, e, 4], [w - 2, e, 4], [w, 0]];
      edgeFlap(d, 0, yb, 0, 0, rl, rl, ear);
      edgeFlap(d, BL, 0, BL, yb, rl, rl, ear);
      const sf = H - 2 * t;
      const lr = Math.min(sf * 0.7, 40);
      const lidFlap = (w) => [[0, 0], [sf * 0.35, sf, lr], [w - 2, sf, lr], [w, 0]];
      edgeFlap(d, 0, yl, 0, yb, rl, rl, lidFlap);
      edgeFlap(d, BL, yb, BL, yl, rl, rl, mirror(lidFlap));
      // parede frontal com orelhas
      d.line(CREASE, 0, BW, BL, BW);
      d.line(CUT, 0, BW + H, BL, BW + H);
      edgeFlap(d, 0, BW, 0, BW + H, rl, rl, ear);
      edgeFlap(d, BL, BW + H, BL, BW, rl, rl, ear);
      // paredes laterais duplas com dentes que travam em rasgos da base
      const Ho = H + t, V = Ho + 2 * t + (H - t), i1 = t + 0.5;
      const tbw = clamp(BW * 0.18, 12, 30), tbd = 2 * t + 1;
      const side = (w) => {
        const pts = [[0, 0], [0, Ho + 2 * t], [i1, Ho + 2 * t], [i1, V]];
        for (const uc of [w * 0.27, w * 0.73]) {
          pts.push([uc - tbw / 2, V], [uc - tbw / 2 + 1, V + tbd], [uc + tbw / 2 - 1, V + tbd], [uc + tbw / 2, V]);
        }
        pts.push([w - i1, V], [w - i1, Ho + 2 * t], [w, Ho + 2 * t], [w, 0]);
        return pts;
      };
      const sideExtra = (dd, w) => {
        dd.line(CREASE, 0, Ho, w, Ho);
        dd.line(CREASE, i1, Ho + 2 * t, w - i1, Ho + 2 * t);
        for (const uc of [w * 0.27, w * 0.73]) dd.rect(CUT, uc - tbw / 2 - 0.5, -(2 * t + 1), tbw + 1, t + 1);
      };
      edgeFlap(d, 0, 0, 0, BW, 0, 0, side, sideExtra);
      edgeFlap(d, BL, BW, BL, 0, 0, 0, side, sideExtra);
      return d;
    },
  },
  {
    id: 'moldura', grupo: 'Caixas com tampa', nome: 'Caixa moldura com tampa',
    desc: 'Base de parede dupla com moldura e tampa que cobre a caixa inteira. Duas peças, sem cola.',
    params: [withDef(P_L, 150), withDef(P_P, 100), withDef(P_H, 50),
      { k: 'moldura', label: 'Largura da moldura', def: 10, min: 4, max: 40 }, { ...P_T, def: 1 }],
    build(p) {
      const d = new Drawing(), t = p.t;
      const m = Math.max(p.moldura, 2 * t);
      const b = tray(d, 0, 0, p.L, p.P, p.H, t, m);
      const box = d.bbox();
      const lidL = b.BL + 2 * t + 1, lidW = b.BW + 2 * t + 1, lidH = p.H + t;
      const lidWall = lidH + t + 2 * t + lidH + 15;
      tray(d, box.x1 + 15 + lidWall, 0, lidL, lidW, lidH, t, 2 * t, 'topo');
      return d;
    },
  },
  {
    id: 'tampa-simples', grupo: 'Caixas com tampa', nome: 'Tampa e fundo, parede simples',
    desc: 'Base e tampa de parede simples, com abas de cola nos cantos. Duas peças.',
    params: [withDef(P_L, 150), withDef(P_P, 100), withDef(P_H, 50),
      { k: 'tampa', label: 'Altura da tampa', def: 25, min: 10, max: 300 }, { ...P_T, def: 0.5 }],
    build(p) {
      const d = new Drawing(), t = p.t;
      const b = simpleTray(d, 0, 0, p.L, p.P, p.H, t);
      const box = d.bbox();
      simpleTray(d, box.x1 + 15 + p.tampa, 0, b.BL + 2 * t + 1, b.BW + 2 * t + 1, p.tampa, t, 'topo');
      return d;
    },
  },
  {
    id: 'alca-automatico', grupo: 'Caixas com alça', nome: 'Caixa com alça, fundo automático',
    desc: 'Alça de mão com furo oval que trava nas abas laterais. Fundo automático colado.',
    params: [{ ...P_L, def: 240, min: 180 }, { ...P_P, def: 110, min: 80 }, withDef(P_H, 150), { k: 'alca', label: 'Altura da alça', def: 89, min: 65, max: 150 }, { ...P_T, def: 0.5 }],
    build(p) {
      const d = new Drawing(), { A, B, Hh } = dims(p);
      const xs = tube(d, A, B, Hh, p.t);
      topHandle(d, xs, p.t, p.alca);
      bottomAuto(d, xs, Hh, p.t);
      return d;
    },
  },
  {
    id: 'alca-manual', grupo: 'Caixas com alça', nome: 'Caixa com alça, fundo manual',
    desc: 'A mesma caixa com alça, com fundo de encaixe 1-2-3.',
    params: [{ ...P_L, def: 240, min: 180 }, { ...P_P, def: 110, min: 80 }, withDef(P_H, 150), { k: 'alca', label: 'Altura da alça', def: 89, min: 65, max: 150 }, { ...P_T, def: 0.5 }],
    build(p) {
      const d = new Drawing(), { A, B, Hh } = dims(p);
      const xs = tube(d, A, B, Hh, p.t);
      topHandle(d, xs, p.t, p.alca);
      bottomSnap(d, xs, Hh, p.t);
      return d;
    },
  },
  maleta,
  {
    id: 'gaveta', grupo: 'Caixas gaveta', nome: 'Caixa gaveta',
    desc: 'Gaveta de parede dupla, sem cola, e luva colada. Duas peças na mesma faca.',
    params: [withDef(P_L, 100), { ...P_P, label: 'Comprimento', def: 140 }, withDef(P_H, 35), { ...P_T, def: 0.5 }],
    build(p) {
      const d = new Drawing(), t = p.t;
      const b = tray(d, 0, 0, p.L, p.P, p.H, t, 2 * t);
      const box = d.bbox();
      // luva: tubo aberto nas duas pontas, com meia-lua para o dedo
      const SW = b.BL + 2 * t + 1, SH = p.H + 2 * t + 1, SL = b.BW + 2 * t;
      const g = Math.min(15, SH - 2);
      d.at(box.x1 + 15 + g, box.y0, 0, () => {
        const xs = tube(d, SW, SH, SL, t);
        const r = Math.min(10, SW / 4), cx = SW / 2;
        d.line(CUT, 0, 0, cx - r, 0); d.arc(CUT, cx, 0, r, Math.PI, -Math.PI); d.line(CUT, cx + r, 0, SW, 0);
        d.line(CUT, 0, SL, cx - r, SL); d.arc(CUT, cx, SL, r, Math.PI, Math.PI); d.line(CUT, cx + r, SL, SW, SL);
        d.line(CUT, xs[1], 0, xs[4], 0);
        d.line(CUT, xs[1], SL, xs[4], SL);
      });
      return d;
    },
  },
  {
    id: 'triangular', grupo: 'Caixas triangulares', nome: 'Caixa triangular',
    desc: 'Para fatia de pizza, torta ou bolo. Uma peça, tampa presa e frente com lingueta.',
    params: [{ ...P_L, label: 'Largura da frente', def: 120 }, { ...P_P, label: 'Comprimento', def: 170, min: 30 },
      withDef(P_H, 45), P_T],
    build(p) {
      const d = new Drawing(), t = p.t;
      const L = p.L + t, C = p.P + t, H = p.H + t;
      const s = Math.hypot(L / 2, C);
      const P0 = [0, 0], P1 = [C, -L / 2], P2 = [C, L / 2];
      const rl = gap(t), df = Math.min(L / 2 - 2, 25), g = clamp(H * 0.5, 10, 18);
      const dust = (w) => [[0, 0], [2, df, 3], [w - 2, df, 3], [w, 0]];
      // parede 1 (com a tampa presa na aresta de cima)
      edgeFlap(d, P1[0], P1[1], P0[0], P0[1], 0, 0, (w) => [[w, 0], [w, H]], (dd, w) => {
        edgeFlap(dd, 0, H, w, H, 0, 0, () => [[0, 0], [L * L / (2 * s), L * C / s], [w, 0]]);
        edgeFlap(dd, 0, 0, 0, H, rl, rl, dust);
      });
      // parede 2 (com a aba de cola que prende a tampa)
      edgeFlap(d, P0[0], P0[1], P2[0], P2[1], 0, 0, () => [[0, 0], [0, H]], (dd, w) => {
        edgeFlap(dd, 0, H, w, H, 0, 0, (ww) => [[0, 0], [g * 0.8, g], [ww - g * 0.8, g], [ww, 0]]);
        edgeFlap(dd, w, H, w, 0, rl, rl, dust);
      });
      // frente com lingueta
      const tk = clamp(H * 0.5, 10, 20), ins = gap(t);
      edgeFlap(d, P2[0], P2[1], P1[0], P1[1], 0, 0, tuckShape(H, tk, ins), tuckExtra(H, ins));
      return d;
    },
  },
  {
    id: 'piramide', grupo: 'Caixas especiais', nome: 'Caixa pirâmide',
    desc: 'Base quadrada e quatro faces que se fecham no topo com uma fita pelos furos. Sem cola.',
    params: [{ ...P_L, label: 'Lado da base', def: 90 }, { ...P_H, label: 'Altura da pirâmide', def: 110 }, P_T],
    build(p) {
      const d = new Drawing(), L = p.L;
      const sl = Math.hypot(p.H, L / 2);
      const fold = 180 - (Math.atan2(p.H, L / 2) * 180) / Math.PI; // inclinação exata de cada face
      const tri = (w) => [[0, 0], [w / 2, sl, 2], [w, 0]];
      const hole = (dd, w) => dd.circle(CUT, w / 2, sl - Math.max(12, (8 * sl) / L), 2.5);
      edgeFlap(d, L, 0, 0, 0, 0, 0, tri, hole, CREASE, fold);
      edgeFlap(d, 0, L, L, L, 0, 0, tri, hole, CREASE, fold);
      edgeFlap(d, 0, 0, 0, L, 0, 0, tri, hole, CREASE, fold);
      edgeFlap(d, L, L, L, 0, 0, 0, tri, hole, CREASE, fold);
      return d;
    },
  },
  {
    id: 'poligonal', grupo: 'Caixas especiais', nome: 'Caixa poligonal',
    desc: 'Prisma de 6 ou 8 lados, com fundo colado e tampa de lingueta.',
    params: [{ k: 'lados', label: 'Número de lados', def: 6, min: 6, max: 8, step: 2 },
      { k: 'a', label: 'Largura de cada lado', def: 40, min: 20, max: 300 }, withDef(P_H, 100), P_T],
    valida: (p) => (p.lados === 6 || p.lados === 8 ? [] : ['Número de lados: use 6 ou 8.']),
    build(p) {
      const d = new Drawing(), n = p.lados, a = p.a, H = p.H, gp = gap(p.t);
      const ext = (2 * Math.PI) / n, turn = 360 / n, tan = Math.tan(Math.PI / n), ap = a / (2 * tan);
      const g = Math.min(clamp(a * 0.4, 8, 15), a - 2);
      for (let i = 0; i < n; i++) d.line(CREASE, i * a, 0, i * a, H, turn);
      d.line(CUT, n * a, 0, n * a, H);
      d.poly(CUT, [[0, 0], [-g, g * 0.35], [-g, H - g * 0.35], [0, H]]);
      // vértices do polígono regular apoiado na aresta (u de 0 a w, crescendo para fora)
      const polyPts = (w) => {
        const pts = [[0, 0], [w, 0]];
        let ang = 0, x = w, y = 0;
        for (let k = 2; k < n; k++) { ang += ext; x += w * Math.cos(ang); y += w * Math.sin(ang); pts.push([x, y]); }
        return pts;
      };
      // fundo: polígono inteiro no primeiro painel, abas de cola nos outros
      edgeFlap(d, 0, H, a, H, 0, 0, (w) => { const q = polyPts(w); return [...q.slice(1), q[0]]; });
      const glueTab = (w) => { const gd = clamp(a * 0.3, 8, 15), tp = gd * tan + 1; return [[0, 0], [tp, gd], [w - tp, gd], [w, 0]]; };
      for (let i = 1; i < n; i++) down(d, i * a, (i + 1) * a, H, gp, glueTab);
      // tampa: polígono no primeiro painel, com lingueta no lado oposto
      edgeFlap(d, a, 0, 0, 0, 0, 0, null, (dd, w) => {
        const q = polyPts(w); q.push(q[0]);
        const k = n / 2;
        for (let j = 1; j < n; j++) if (j !== k) dd.line(CUT, q[j][0], q[j][1], q[j + 1][0], q[j + 1][1]);
        const tk = clamp(ap * 0.35, 8, 15), ins = gap(p.t);
        edgeFlap(dd, q[k + 1][0], q[k + 1][1], q[k][0], q[k][1], ins, ins, (ww) => [[0, 0], [1, tk, 3], [ww - 1, tk, 3], [ww, 0]]);
      });
      const dust = (w) => { const dp = Math.min(ap * 0.45, a * 0.6), tp = dp * tan + 1; return [[0, 0], [tp, dp], [w - tp, dp], [w, 0]]; };
      for (let i = 1; i < n; i++) {
        if (i === n / 2) d.line(CUT, i * a, 0, (i + 1) * a, 0);
        else up(d, i * a, (i + 1) * a, 0, gp, dust);
      }
      return d;
    },
  },
  {
    id: 'travesseiro', grupo: 'Caixas especiais', nome: 'Caixa travesseiro', sem3d: true, forma: 'travesseiro', // 3D curvo em brinde3d.js
    desc: 'Duas faces com pontas curvas que se fecham por pressão. Uma aba de cola na lateral.',
    params: [withDef(P_L, 90), { ...P_H, label: 'Comprimento', def: 150 },
      { k: 'curva', label: 'Altura da curva', def: 18, min: 5, max: 120 }, P_T],
    valida: (p) => (p.curva > p.L * 0.45 ? ['Altura da curva: no máximo 45% da largura.'] : []),
    build(p) {
      const d = new Drawing(), A = p.L, C = p.H, s = p.curva;
      const R = (A * A / 4 + s * s) / (2 * s), phi = Math.asin(A / 2 / R);
      const g = clamp(A * 0.15, 8, 15);
      d.line(CREASE, 0, 0, 0, C);
      d.line(CREASE, A, 0, A, C);
      d.line(CUT, 2 * A, 0, 2 * A, C);
      d.poly(CUT, [[0, 0], [-g, g * 0.4], [-g, C - g * 0.4], [0, C]]);
      d.mark('frente', 0, 0, A, C).mark('costas', A, 0, A, C);
      for (const x of [0, A]) {
        const xm = x + A / 2;
        d.arc(CREASE, xm, s - R, R, Math.PI / 2 + phi, -2 * phi);       // vinco curvo de cima
        d.arc(CUT, xm, -s + R, R, -Math.PI / 2 - phi, 2 * phi);         // borda de cima
        d.arc(CREASE, xm, C - s + R, R, -Math.PI / 2 - phi, 2 * phi);   // vinco curvo de baixo
        d.arc(CUT, xm, C + s - R, R, Math.PI / 2 + phi, -2 * phi);      // borda de baixo
      }
      return d;
    },
  },
  {
    id: 'envelope', grupo: 'Envelopes', nome: 'Envelope',
    desc: 'Envelope tipo carteira: fundo e laterais colados, aba de fechar no topo.',
    params: [{ ...P_L, def: 162, min: 80 }, { ...P_H, def: 114, min: 60 }, { ...P_T, def: 0.2 }],
    build(p) {
      const d = new Drawing(), L = p.L + 1, H = p.H + 1;
      const sd = clamp(L * 0.12, 12, 25), bd = H * 0.72, tf = H * 0.4;
      const side = (w) => [[0, 0], [sd * 0.7, sd, 3], [w - sd * 0.7, sd, 3], [w, 0]];
      edgeFlap(d, 0, H, L, H, 0, 0, (w) => [[0, 0], [sd * 0.5, bd, 6], [w - sd * 0.5, bd, 6], [w, 0]], null, CREASE, 180, 1);
      edgeFlap(d, L, 0, 0, 0, 0, 0, (w) => [[0, 0], [w * 0.1, tf, 10], [w * 0.9, tf, 10], [w, 0]], null, CREASE, 180, 2);
      edgeFlap(d, 0, 0, 0, H, 0, 0, side, null, CREASE, 180);
      edgeFlap(d, L, H, L, 0, 0, 0, side, null, CREASE, 180);
      return d;
    },
  },
  {
    id: 'cone', grupo: 'Cones e copos', nome: 'Tronco de cone', sem3d: true, forma: 'cone-papel', // 3D curvo em brinde3d.js
    area(p) {
      const s = Math.hypot(p.H, (p.D1 - p.D2) / 2), R1 = (s * p.D1) / (p.D1 - p.D2), th = (Math.PI * p.D1) / R1;
      return { tipo: 'cone-papel', s, R1, R2: R1 - s, th, a0: Math.PI / 2 - th / 2 };
    },
    desc: 'Parede de copo, vaso ou cúpula: informe os dois diâmetros e a altura.',
    params: [{ k: 'D1', label: 'Diâmetro maior', def: 80, min: 10, max: 600 },
      { k: 'D2', label: 'Diâmetro menor', def: 55, min: 0, max: 600 },
      { ...P_H, def: 95 }, { k: 'cola', label: 'Aba de cola', def: 10, min: 4, max: 30 }, P_T],
    valida(p) {
      if (p.D1 - p.D2 < 2) return ['Diâmetro maior: precisa passar o menor em pelo menos 2 mm.'];
      const s = Math.hypot(p.H, (p.D1 - p.D2) / 2), R1 = (s * p.D1) / (p.D1 - p.D2);
      const th = (Math.PI * p.D1) / R1 + p.cola / (R1 - s / 2);
      return th > Math.PI * 1.95 ? ['Altura: o cone ficou raso demais para caber numa folha só. Aumente a altura.'] : [];
    },
    build(p) {
      const d = new Drawing();
      const s = Math.hypot(p.H, (p.D1 - p.D2) / 2);
      const R1 = (s * p.D1) / (p.D1 - p.D2), R2 = R1 - s, th = (Math.PI * p.D1) / R1;
      const a0 = Math.PI / 2 - th / 2, a1 = a0 + th, dl = p.cola / ((R1 + R2) / 2), ins = Math.min(2, s * 0.1);
      const seg = (layer, ra, aa, rb, ab) => d.line(layer, ra * Math.cos(aa), ra * Math.sin(aa), rb * Math.cos(ab), rb * Math.sin(ab));
      d.arc(CUT, 0, 0, R1, a0, th);
      d.arc(CUT, 0, 0, R2, a0, th);
      seg(CUT, R2, a0, R1, a0);
      seg(CUT, R2, a1, R2 + ins, a1);
      seg(CREASE, R2 + ins, a1, R1 - ins, a1);
      seg(CUT, R1 - ins, a1, R1, a1);
      d.arc(CUT, 0, 0, R1 - ins, a1, dl);
      d.arc(CUT, 0, 0, R2 + ins, a1, dl);
      seg(CUT, R2 + ins, a1 + dl, R1 - ins, a1 + dl);
      return d;
    },
  },
];

// Caixas e brindes juntos, na ordem da lista do gerador.
export const ALL = [...MODELS, ...BRINDES];
export const byId = (id) => ALL.find((m) => m.id === id);

export function defaults(model) {
  return Object.fromEntries(model.params.map((q) => [q.k, q.def]));
}

// Devolve a lista de problemas das medidas (vazia = pode gerar).
export function check(model, p) {
  const errs = [];
  for (const q of model.params) {
    const v = p[q.k];
    if (!Number.isFinite(v)) errs.push(`${q.label}: informe um número.`);
    else if (v < q.min) errs.push(`${q.label}: o mínimo é ${q.min} mm.`);
    else if (v > q.max) errs.push(`${q.label}: o máximo é ${q.max} mm.`);
  }
  if (errs.length) return errs;
  if (model.valida) errs.push(...model.valida(p));
  if (model.id.startsWith('display') && p.hf > p.H - 5) errs.push('Altura da frente: precisa ser pelo menos 5 mm menor que a altura.');
  if (model.id.startsWith('alca') && p.L < 70) errs.push('Largura: a alça precisa de pelo menos 70 mm.');
  if (model.id === 'sacola' && p.L < 60) errs.push('Largura: a sacola precisa de pelo menos 60 mm.');
  if (['moldura', 'gaveta', 'transporte'].includes(model.id) && Math.min(p.L, p.P) < 30)
    errs.push('Largura e profundidade: o mínimo é 30 mm neste modelo.');
  if (p.t > Math.min(p.L, p.P, p.H) / 8) errs.push('Espessura: grossa demais para estas medidas.');
  return errs;
}

// Quantas facas cabem na folha, pela caixa envolvente (sem intercalar peças).
export function nest(w, h, sheetW, sheetH, gapMm, margin) {
  const count = (pw, ph) => {
    const nx = Math.floor((sheetW - 2 * margin + gapMm) / (pw + gapMm));
    const ny = Math.floor((sheetH - 2 * margin + gapMm) / (ph + gapMm));
    return { nx: Math.max(nx, 0), ny: Math.max(ny, 0), n: Math.max(nx, 0) * Math.max(ny, 0) };
  };
  const a = count(w, h), b = count(h, w);
  return b.n > a.n ? { ...b, rot: true } : { ...a, rot: false };
}

export function build(model, p) {
  const d = model.build(p);
  const size = d.normalize(0);
  // ox, oy: onde a origem do desenho do modelo foi parar depois de encostar a faca em (0, 0)
  return { d, w: size.netW, h: size.netH, ox: size.dx, oy: size.dy, marks: d.marks };
}
