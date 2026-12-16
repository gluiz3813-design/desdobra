// Motor de geometria: linhas e arcos em milímetros, eixo Y para baixo.
// Camadas: faca (corte), vinco (dobra) e serrilha (picote).

export const CUT = 'faca';
export const CREASE = 'vinco';
export const PERF = 'serrilha';
export const LAYERS = [CUT, CREASE, PERF];
// Linha de apoio: não é desenhada nem exportada; só separa faces na montagem 3D.
export const GUIDE = 'guia';

const TAU = Math.PI * 2;

export class Drawing {
  constructor() {
    this.items = [];
    this.marks = []; // painéis nomeados, usados só para posicionar arte de exemplo
    this.T = { rot: 0, tx: 0, ty: 0 };
  }

  // Marca um painel retangular: role = 'frente' | 'costas' | 'lado' | 'topo'.
  // rot (graus) gira a arte em torno do centro do painel; 0 = em pé no desenho.
  mark(role, x, y, w, h, rot = 0) {
    const [ax, ay] = this.pt(x, y);
    this.marks.push({ role, x: ax, y: ay, w, h, rot });
    return this;
  }

  // Executa fn num sistema local transladado e girado (sem espelhamento).
  at(tx, ty, rot, fn) {
    const p = this.T;
    const c = Math.cos(p.rot), s = Math.sin(p.rot);
    this.T = { rot: p.rot + rot, tx: c * tx - s * ty + p.tx, ty: s * tx + c * ty + p.ty };
    fn(this);
    this.T = p;
    return this;
  }

  pt(x, y) {
    const c = Math.cos(this.T.rot), s = Math.sin(this.T.rot);
    return [c * x - s * y + this.T.tx, s * x + c * y + this.T.ty];
  }

  // fold (só para a montagem 3D): ângulo da dobra em graus; null = não dobra junto (solto).
  // Sem valor: vinco dobra 90°, serrilha fica plana.
  // seq (só 3D): etapa da dobra entre abas que se sobrepõem (0 dobra primeiro e fica por baixo).
  line(layer, x1, y1, x2, y2, fold, seq) {
    if (Math.hypot(x2 - x1, y2 - y1) < 1e-6) return this;
    const [ax, ay] = this.pt(x1, y1);
    const [bx, by] = this.pt(x2, y2);
    const it = { k: 'l', layer, x1: ax, y1: ay, x2: bx, y2: by };
    if (fold !== undefined) it.fold = fold;
    if (seq) it.seq = seq;
    this.items.push(it);
    return this;
  }

  // Arco: ângulo inicial a0 e varredura da (radianos, com sinal).
  arc(layer, cx, cy, r, a0, da) {
    if (r < 1e-6 || Math.abs(da) < 1e-9) return this;
    const [x, y] = this.pt(cx, cy);
    this.items.push({ k: 'a', layer, cx: x, cy: y, r, a0: a0 + this.T.rot, da });
    return this;
  }

  circle(layer, cx, cy, r) {
    return this.arc(layer, cx, cy, r, 0, TAU);
  }

  // Polilinha com raio opcional por vértice: [x, y, r].
  poly(layer, pts, closed = false) {
    const n = pts.length;
    if (n < 2) return this;
    const P = pts.map((p) => ({ x: p[0], y: p[1], r: p[2] || 0 }));
    const ent = [], exi = [], arcs = [];
    for (let i = 0; i < n; i++) {
      const v = P[i];
      let a = [v.x, v.y], b = [v.x, v.y];
      const hasPrev = closed || i > 0, hasNext = closed || i < n - 1;
      if (v.r > 0 && hasPrev && hasNext) {
        const p = P[(i - 1 + n) % n], q = P[(i + 1) % n];
        const l1 = Math.hypot(p.x - v.x, p.y - v.y), l2 = Math.hypot(q.x - v.x, q.y - v.y);
        if (l1 > 1e-6 && l2 > 1e-6) {
          const u1 = [(p.x - v.x) / l1, (p.y - v.y) / l1];
          const u2 = [(q.x - v.x) / l2, (q.y - v.y) / l2];
          const dot = Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1]));
          const th = Math.acos(dot);
          if (th > 1e-3 && th < Math.PI - 1e-3) {
            let r = v.r;
            let tl = r / Math.tan(th / 2);
            const mx = Math.min(l1, l2) / 2;
            if (tl > mx) { tl = mx; r = tl * Math.tan(th / 2); }
            a = [v.x + u1[0] * tl, v.y + u1[1] * tl];
            b = [v.x + u2[0] * tl, v.y + u2[1] * tl];
            const bl = Math.hypot(u1[0] + u2[0], u1[1] + u2[1]);
            const k = r / Math.sin(th / 2) / bl;
            const c = [v.x + (u1[0] + u2[0]) * k, v.y + (u1[1] + u2[1]) * k];
            const a0 = Math.atan2(a[1] - c[1], a[0] - c[0]);
            let da = Math.atan2(b[1] - c[1], b[0] - c[0]) - a0;
            while (da > Math.PI) da -= TAU;
            while (da <= -Math.PI) da += TAU;
            arcs[i] = { c, r, a0, da };
          }
        }
      }
      ent[i] = a; exi[i] = b;
    }
    for (let i = 0; i < n; i++) {
      const A = arcs[i];
      if (A) this.arc(layer, A.c[0], A.c[1], A.r, A.a0, A.da);
      if (closed || i < n - 1) {
        const j = (i + 1) % n;
        this.line(layer, exi[i][0], exi[i][1], ent[j][0], ent[j][1]);
      }
    }
    return this;
  }

  rect(layer, x, y, w, h, r = 0) {
    return this.poly(layer, [[x, y, r], [x + w, y, r], [x + w, y + h, r], [x, y + h, r]], true);
  }

  // Furo oblongo centrado.
  slot(layer, cx, cy, w, h) {
    return this.rect(layer, cx - w / 2, cy - h / 2, w, h, Math.min(w, h) / 2);
  }

  bbox() {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const add = (x, y) => {
      if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y;
    };
    for (const it of this.items) {
      if (it.k === 'l') { add(it.x1, it.y1); add(it.x2, it.y2); }
      else {
        const [s, e] = arcEnds(it);
        add(s[0], s[1]); add(e[0], e[1]);
        // extremos nos eixos que caem dentro da varredura
        for (let q = 0; q < 4; q++) {
          const ang = q * Math.PI / 2;
          if (angleInSweep(ang, it.a0, it.da)) add(it.cx + it.r * Math.cos(ang), it.cy + it.r * Math.sin(ang));
        }
      }
    }
    return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
  }

  // Desloca tudo para que a caixa envolvente comece em (margem, margem).
  normalize(margin = 0) {
    const b = this.bbox();
    const dx = margin - b.x0, dy = margin - b.y0;
    for (const it of this.items) {
      if (it.k === 'l') { it.x1 += dx; it.x2 += dx; it.y1 += dy; it.y2 += dy; }
      else { it.cx += dx; it.cy += dy; }
    }
    for (const m of this.marks) { m.x += dx; m.y += dy; }
    return { w: b.w + 2 * margin, h: b.h + 2 * margin, netW: b.w, netH: b.h, dx, dy };
  }
}

export function arcEnds(a) {
  return [
    [a.cx + a.r * Math.cos(a.a0), a.cy + a.r * Math.sin(a.a0)],
    [a.cx + a.r * Math.cos(a.a0 + a.da), a.cy + a.r * Math.sin(a.a0 + a.da)],
  ];
}

export function angleInSweep(ang, a0, da) {
  if (Math.abs(da) >= TAU - 1e-9) return true;
  let d = (ang - a0) % TAU;
  if (da > 0) { if (d < 0) d += TAU; return d <= da + 1e-9; }
  if (d > 0) d -= TAU;
  return d >= da - 1e-9;
}

// Aba articulada na aresta a→b. Coordenadas locais: u ao longo da aresta,
// v para fora (lado direito de quem anda de a para b, com Y para baixo).
// shape(w) devolve os pontos [u, v, r] do contorno; extra(d, w) desenha detalhes.
// fold: ângulo da dobra desta aba na montagem 3D (padrão 90°); seq: etapa da dobra (ver Drawing.line).
export function edgeFlap(d, ax, ay, bx, by, gpA, gpB, shape, extra, hinge = CREASE, fold, seq) {
  const w0 = Math.hypot(bx - ax, by - ay);
  const rot = Math.atan2(by - ay, bx - ax);
  d.at(ax, ay, rot, () => {
    d.line(CUT, 0, 0, gpA, 0);
    d.line(CUT, w0 - gpB, 0, w0, 0);
    if (hinge) d.line(hinge, gpA, 0, w0 - gpB, 0, fold, seq);
    d.at(gpA, 0, 0, () => {
      const w = w0 - gpA - gpB;
      if (shape) d.poly(CUT, shape(w));
      if (extra) extra(d, w);
    });
  });
}

// Espelha um contorno ao longo de u (para reaproveitar formas assimétricas).
export const mirror = (shape) => (w) => shape(w).map(([u, v, r]) => [w - u, v, r]).reverse();

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
