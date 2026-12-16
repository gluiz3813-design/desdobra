// Transforma a faca (linhas soltas) em faces ligadas por dobradiças, para a montagem 3D.
// Corte separa faces; vinco e serrilha ligam duas faces com um ângulo de dobra.
import { CUT, CREASE } from './geo.js';

const TOL = 0.02;

function toSegments(items) {
  const segs = [];
  for (const it of items) {
    let fold = null;
    if (it.layer !== CUT) fold = it.fold !== undefined ? it.fold : (it.layer === CREASE ? 90 : 0);
    const seq = it.seq || 0;
    if (it.k === 'l') { segs.push({ a: [it.x1, it.y1], b: [it.x2, it.y2], fold, seq }); continue; }
    const n = Math.max(2, Math.ceil(Math.abs(it.da) / (Math.PI / 12)));
    let p = [it.cx + it.r * Math.cos(it.a0), it.cy + it.r * Math.sin(it.a0)];
    for (let j = 1; j <= n; j++) {
      const a = it.a0 + (it.da * j) / n;
      const q = [it.cx + it.r * Math.cos(a), it.cy + it.r * Math.sin(a)];
      segs.push({ a: p, b: q, fold, seq });
      p = q;
    }
  }
  return segs;
}

// Parte cada segmento onde outro encosta ou cruza.
function splitAll(segs) {
  const out = [];
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1], len = Math.hypot(dx, dy);
    if (len < TOL) continue;
    const eps = TOL / len;
    const ts = [0, 1];
    for (let j = 0; j < segs.length; j++) {
      if (j === i) continue;
      const o = segs[j];
      for (const p of [o.a, o.b]) {
        const t = ((p[0] - s.a[0]) * dx + (p[1] - s.a[1]) * dy) / (len * len);
        if (t > eps && t < 1 - eps && Math.hypot(p[0] - (s.a[0] + t * dx), p[1] - (s.a[1] + t * dy)) < TOL) ts.push(t);
      }
      const ex = o.b[0] - o.a[0], ey = o.b[1] - o.a[1];
      const den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-9) continue;
      const wx = o.a[0] - s.a[0], wy = o.a[1] - s.a[1];
      const t = (wx * ey - wy * ex) / den, u = (wx * dy - wy * dx) / den;
      const le = Math.hypot(ex, ey);
      if (t > eps && t < 1 - eps && u > TOL / le && u < 1 - TOL / le) ts.push(t);
    }
    ts.sort((a, b) => a - b);
    for (let k = 1; k < ts.length; k++) {
      if (ts[k] - ts[k - 1] < eps) continue;
      out.push({
        a: [s.a[0] + ts[k - 1] * dx, s.a[1] + ts[k - 1] * dy],
        b: [s.a[0] + ts[k] * dx, s.a[1] + ts[k] * dy],
        fold: s.fold, seq: s.seq,
      });
    }
  }
  return out;
}

function area(poly) {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    s += p[0] * q[1] - q[0] * p[1];
  }
  return s / 2;
}

function inside(pt, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < ((b[0] - a[0]) * (pt[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

// rootPt (opcional): ponto [x, y] dentro da face que deve ficar parada, servindo de base da dobra.
export function buildFold(items, rootPt) {
  const segs = splitAll(toSegments(items));

  // nós (pontos unidos por tolerância)
  const nodes = [], grid = new Map(), cell = TOL * 4;
  const nodeOf = (p) => {
    const gx = Math.floor(p[0] / cell), gy = Math.floor(p[1] / cell);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      for (const id of grid.get(`${gx + i},${gy + j}`) || []) {
        if (Math.hypot(nodes[id][0] - p[0], nodes[id][1] - p[1]) < TOL * 1.5) return id;
      }
    }
    const id = nodes.push(p) - 1, key = `${gx},${gy}`;
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(id);
    return id;
  };

  // arestas únicas
  const edges = new Map();
  for (const s of segs) {
    const u = nodeOf(s.a), v = nodeOf(s.b);
    if (u === v) continue;
    const key = u < v ? `${u}-${v}` : `${v}-${u}`;
    if (!edges.has(key)) edges.set(key, { u, v, fold: s.fold, seq: s.seq });
  }

  // remove pontas soltas (não formam face)
  let changed = true;
  while (changed) {
    changed = false;
    const deg = new Map();
    for (const e of edges.values()) { deg.set(e.u, (deg.get(e.u) || 0) + 1); deg.set(e.v, (deg.get(e.v) || 0) + 1); }
    for (const [k, e] of edges) if (deg.get(e.u) === 1 || deg.get(e.v) === 1) { edges.delete(k); changed = true; }
  }

  // meias-arestas e percurso das faces
  const out = new Map(); // nó -> [{to, ang, key}]
  for (const [key, e] of edges) {
    for (const [a, b] of [[e.u, e.v], [e.v, e.u]]) {
      if (!out.has(a)) out.set(a, []);
      out.get(a).push({ to: b, key, ang: Math.atan2(nodes[b][1] - nodes[a][1], nodes[b][0] - nodes[a][0]) });
    }
  }
  for (const l of out.values()) l.sort((p, q) => p.ang - q.ang);

  const parent = nodes.map((_, i) => i);
  const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  for (const e of edges.values()) parent[find(e.u)] = find(e.v);

  const seen = new Set(), cycles = [];
  for (const [a, list] of out) {
    for (const h of list) {
      if (seen.has(`${a}>${h.to}`)) continue;
      const cyc = { nodes: [], hes: [], comp: find(a) };
      let u = a, v = h.to, key = h.key;
      while (!seen.has(`${u}>${v}`)) {
        seen.add(`${u}>${v}`);
        cyc.nodes.push(u); cyc.hes.push({ u, v, key });
        const lv = out.get(v);
        const idx = lv.findIndex((x) => x.to === u);
        const nx = lv[(idx - 1 + lv.length) % lv.length];
        u = v; v = nx.to; key = nx.key;
      }
      cyc.poly = cyc.nodes.map((n) => nodes[n]);
      cyc.area = area(cyc.poly);
      cycles.push(cyc);
    }
  }

  // contorno externo de cada componente e sinal das faces internas
  const byComp = new Map();
  for (const c of cycles) { if (!byComp.has(c.comp)) byComp.set(c.comp, []); byComp.get(c.comp).push(c); }
  let innerSign = 0;
  for (const list of byComp.values()) {
    if (list.length < 3) continue;
    const outer = list.reduce((m, c) => (Math.abs(c.area) > Math.abs(m.area) ? c : m));
    innerSign = -Math.sign(outer.area);
    break;
  }
  if (!innerSign) innerSign = 1;

  const comps = [];
  for (const [comp, list] of byComp) {
    const outers = list.filter((c) => Math.sign(c.area) !== innerSign);
    const outer = outers.reduce((m, c) => (Math.abs(c.area) > Math.abs(m.area) ? c : m), outers[0] || list[0]);
    comps.push({ comp, outer, faces: list.filter((c) => c !== outer && Math.sign(c.area) === innerSign), hole: false });
  }

  // componentes dentro de uma face de outro componente são furos
  for (const c of comps) {
    const pt = c.outer.poly[0];
    for (const o of comps) {
      if (o === c) continue;
      const host = o.faces.find((f) => inside(pt, f.poly));
      if (host) { c.hole = true; (host.holes ||= []).push(c.outer.poly); break; }
    }
  }

  const faces = [];
  const faceOfHe = new Map();
  for (const c of comps) {
    if (c.hole) continue;
    for (const f of c.faces) {
      const id = faces.push({ poly: f.poly, holes: f.holes || [], area: Math.abs(f.area), parent: -1, hinge: null, adj: [] }) - 1;
      for (const h of f.hes) faceOfHe.set(`${h.u}>${h.v}`, { id, h });
    }
  }

  // dobradiças
  for (const [key, e] of edges) {
    if (e.fold === null) continue;
    const A = faceOfHe.get(`${e.u}>${e.v}`), B = faceOfHe.get(`${e.v}>${e.u}`);
    if (!A || !B || A.id === B.id) continue;
    faces[A.id].adj.push({ to: B.id, a: nodes[e.u], b: nodes[e.v], angle: e.fold, seq: e.seq || 0 });
    faces[B.id].adj.push({ to: A.id, a: nodes[e.v], b: nodes[e.u], angle: e.fold, seq: e.seq || 0 });
  }

  // árvore de dobra por peça, a partir da maior face
  const order = [], done = new Set();
  const byArea = faces.map((_, i) => i).sort((a, b) => faces[b].area - faces[a].area);
  if (rootPt) {
    const pick = byArea.find((i) => inside(rootPt, faces[i].poly));
    if (pick !== undefined) { byArea.splice(byArea.indexOf(pick), 1); byArea.unshift(pick); }
  }
  for (const root of byArea) {
    if (done.has(root)) continue;
    done.add(root);
    const queue = [root];
    while (queue.length) {
      const f = queue.shift();
      order.push(f);
      for (const h of faces[f].adj) {
        if (done.has(h.to)) continue;
        done.add(h.to);
        faces[h.to].parent = f;
        faces[h.to].hinge = { a: h.a, b: h.b, angle: h.angle, seq: h.seq };
        queue.push(h.to);
      }
    }
  }
  for (const f of faces) delete f.adj;
  return { faces, order };
}

// Comprimento total de cada tipo de linha, em mm.
export function lengths(items) {
  const out = {};
  for (const it of items) {
    const l = it.k === 'l' ? Math.hypot(it.x2 - it.x1, it.y2 - it.y1) : Math.abs(it.da) * it.r;
    out[it.layer] = (out[it.layer] || 0) + l;
  }
  return out;
}
