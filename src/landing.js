// Página inicial: a primeira tela é um gerador mínimo de verdade. Tudo o que aparece
// (faca, réguas, 3D, ficha) sai do mesmo motor do gerador completo.
import '@fontsource-variable/instrument-sans/wdth.css';
import { ALL, byId, defaults, build, nest, check } from './models.js';
import { LAYERS, CUT, CREASE } from './geo.js';
import { layerPaths, toPDF, toSVG, toDXF, download } from './export.js';
import { buildFold, lengths } from './fold.js';
import { PAPERS, paintSkin, measureLabel } from './skins.js';
import { linkFor } from './link.js';

const $ = (s) => document.querySelector(s);
const NS = 'http://www.w3.org/2000/svg';
const MARGIN = 10;
const KEYS = ['L', 'P', 'H'];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
// com movimento reduzido, "como funciona" vira lista simples com a caixa pronta
// (no celular a caixa também dobra com a rolagem, com o palco preso no alto da tela)
const simple = matchMedia('(prefers-reduced-motion: reduce)');
const fmt = (n, dec = 1) => n.toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
const smooth = (t) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
const el = (name, attrs = {}, text) => {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text != null) e.textContent = text;
  return e;
};

// centro do painel da frente (ou do topo): é a face que fica à vista nos palcos 3D
const faceUp = (b) => {
  const m = (b.marks || []).find((k) => k.role === 'frente' || k.role === 'topo');
  return m && [m.x + m.w / 2, m.y + m.h / 2];
};

// ---------- a bancada: modelo, medidas e a faca ----------
const HERO = [
  { id: 'cartucho', nome: 'Cartucho' },
  { id: 'automatico', nome: 'Fundo automático' },
  { id: 'sacola', nome: 'Sacola' },
  { id: 'alca-automatico', nome: 'Com alça' },
];
const NAMES = { L: 'Largura', P: 'Profundidade', H: 'Altura' };

let model = byId('cartucho'), params = defaults(model), current = null, fold = null;
let frame = null, ranges = {}, viewer = null, stale = true, firstPlot = true;
const artCanvas = document.createElement('canvas');
const artPaper = PAPERS.find((p) => p.id === 'branca');

// Limites dos controles: os do modelo, com o máximo encurtado para a régua ser usável.
function rangesFor(m) {
  const r = {};
  for (const k of KEYS) {
    const q = m.params.find((p) => p.k === k);
    r[k] = { min: q.min, max: Math.min(q.max, Math.max(q.def + 20, Math.round((q.def * 1.55) / 5) * 5)) };
  }
  return r;
}

// Quadro fixo do tamanho da maior faca do modelo: a peça cresce e encolhe dentro dele.
function frameFor(m) {
  const big = { ...defaults(m) };
  for (const k of KEYS) big[k] = ranges[k].max;
  const b = build(m, big);
  return { w: b.w, h: b.h };
}

// Painel sob o ponteiro: nome a partir das faces marcadas pelo motor.
function faceName(poly) {
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const size = `${fmt(Math.max(...xs) - Math.min(...xs), 0)} × ${fmt(Math.max(...ys) - Math.min(...ys), 0)} mm`;
  const marks = current.marks || [];
  if (!marks.length) return { name: 'Painel', size };
  const top = Math.min(...marks.map((m) => m.y)), bottom = Math.max(...marks.map((m) => m.y + m.h));
  const col = marks.find((m) => cx >= m.x - 0.5 && cx <= m.x + m.w + 0.5);
  const NAME = { frente: 'Frente', costas: 'Costas', lado: 'Lateral', topo: 'Topo' };
  if (cy >= top && cy <= bottom) return { name: col ? NAME[col.role] : 'Aba de cola', size };
  const big = col && col.role !== 'lado';
  if (model.id === 'sacola') return { name: cy < top ? 'Dobra de reforço da boca' : 'Fundo', size };
  if (cy < top) return { name: !col ? 'Aba' : big ? 'Tampa' : 'Aba de pó', size };
  return { name: !col ? 'Aba' : big ? 'Fundo' : 'Aba do fundo', size };
}

// Puxadores sobre as bordas do painel da frente: largura, profundidade e altura.
function handleSpots(b) {
  const marks = b.marks || [];
  const i = marks.findIndex((m) => m.role === 'frente');
  if (i < 0) return [];
  const f = marks[i];
  const side = marks[i + 1]?.role === 'lado' ? { m: marks[i + 1], dir: 1 } : marks[i - 1]?.role === 'lado' ? { m: marks[i - 1], dir: -1 } : null;
  const spots = [{ k: 'L', x: f.x + f.w, y: f.y + f.h * 0.5, axis: 'x' }];
  if (side) spots.push({ k: 'P', x: side.dir > 0 ? side.m.x + side.m.w : side.m.x, y: f.y + f.h * 0.5, axis: 'x' });
  spots.push({ k: 'H', x: f.x + f.w / 2, y: f.y + f.h, axis: 'y' });
  return spots;
}

const offset = (b) => ({ x: (frame.w - b.w) / 2, y: (frame.h - b.h) / 2 });

function renderDemo() {
  const errs = check(model, params);
  $('#measure-error')?.remove();
  if (errs.length) {
    const p = document.createElement('p');
    p.id = 'measure-error'; p.className = 'measure-error'; p.setAttribute('role', 'status');
    p.textContent = errs[0];
    $('.measures').after(p);
    return;
  }
  current = build(model, params);
  fold = buildFold(current.d.items, faceUp(current));
  const o = offset(current);
  const svg = $('#demo-svg');
  const pad = Math.max(frame.w, frame.h) * 0.075;
  const fs = Math.max(frame.w, frame.h) * 0.022; // corpo do texto das réguas, em mm do desenho
  svg.setAttribute('viewBox', `${-pad} ${-pad} ${frame.w + pad * 1.6} ${frame.h + pad * 1.6}`);
  svg.style.setProperty('--fs', fs);
  svg.textContent = '';

  // malha milimétrica (10 mm) atrás da faca
  const defs = el('defs');
  const pat = el('pattern', { id: 'mm10', width: 10, height: 10, patternUnits: 'userSpaceOnUse', x: o.x, y: o.y });
  pat.append(el('path', { d: 'M10 0H0V10', class: 'grid' }));
  defs.append(pat);
  svg.append(defs, el('rect', { x: -pad * 0.35, y: -pad * 0.35, width: frame.w + pad * 0.95, height: frame.h + pad * 0.95, fill: 'url(#mm10)', class: 'grid-area' }));

  // réguas com o zero no canto da faca: mostram o tamanho aberto de verdade
  const rx = el('g', { class: 'ruler' }), ry = el('g', { class: 'ruler' });
  const ty = -pad * 0.55, tx = -pad * 0.55;
  rx.append(el('path', { d: `M${o.x} ${ty}H${o.x + current.w}`, class: 'ruler-base' }));
  ry.append(el('path', { d: `M${tx} ${o.y}V${o.y + current.h}`, class: 'ruler-base' }));
  for (let v = 0; v <= current.w + 0.01; v += 10) {
    const big = v % 50 === 0;
    rx.append(el('path', { d: `M${o.x + v} ${ty}v${big ? -fs * 0.7 : -fs * 0.35}`, class: 'tick' }));
    if (big && v > 0 && current.w - v > fs * 2.6) rx.append(el('text', { x: o.x + v, y: ty - fs * 0.95, class: 'tick-label' }, String(v)));
  }
  for (let v = 0; v <= current.h + 0.01; v += 10) {
    const big = v % 50 === 0;
    ry.append(el('path', { d: `M${tx} ${o.y + v}h${big ? -fs * 0.7 : -fs * 0.35}`, class: 'tick' }));
    if (big && v > 0 && current.h - v > fs * 2.6) ry.append(el('text', { x: tx - fs * 0.95, y: o.y + v, class: 'tick-label', transform: `rotate(-90 ${tx - fs * 0.95} ${o.y + v})` }, String(v)));
  }
  rx.append(el('text', { x: o.x + current.w, y: ty - fs * 0.95, class: 'tick-label end' }, `${fmt(current.w)} mm`));
  ry.append(el('text', { x: tx - fs * 0.95, y: o.y + current.h, class: 'tick-label end', transform: `rotate(-90 ${tx - fs * 0.95} ${o.y + current.h})` }, `${fmt(current.h)} mm`));
  svg.append(rx, ry);

  // a faca: faces (acendem ao passar o mouse) e as linhas por camada
  const g = el('g', { transform: `translate(${o.x} ${o.y})` });
  const faces = el('g', { class: 'faces' });
  for (const f of fold.faces) {
    const face = el('path', { d: 'M' + f.poly.map((q) => `${q[0].toFixed(2)} ${q[1].toFixed(2)}`).join('L') + 'Z', class: 'face' });
    face.addEventListener('pointerenter', (e) => showTip(face, f.poly, e));
    face.addEventListener('pointermove', moveTip);
    face.addEventListener('pointerleave', hideTip);
    face.addEventListener('click', (e) => showTip(face, f.poly, e));
    faces.append(face);
  }
  const lines = el('g', { class: 'lines' });
  const lp = layerPaths(current.d.items);
  for (const L of LAYERS) {
    if (!lp[L]) continue;
    const path = el('path', { d: lp[L], class: L });
    lines.append(path);
  }
  g.append(faces, lines);

  // puxadores
  const hs = el('g', { class: 'handles' });
  for (const s of handleSpots(current)) {
    const h = el('g', {
      class: `handle h-${s.axis}`, tabindex: 0, role: 'slider', 'data-k': s.k,
      'aria-label': `${NAMES[s.k]}: arraste ou use as setas`, 'aria-valuemin': ranges[s.k].min, 'aria-valuemax': ranges[s.k].max,
      'aria-valuenow': params[s.k], 'aria-valuetext': `${params[s.k]} milímetros`,
    });
    h.append(el('circle', { cx: s.x, cy: s.y, r: fs * 1.6, class: 'hit' }), el('circle', { cx: s.x, cy: s.y, r: fs * 0.55, class: 'dot' }));
    const lx = s.axis === 'x' ? s.x + fs * 1.1 : s.x, ly = s.axis === 'x' ? s.y - fs * 1.1 : s.y + fs * 1.9;
    h.append(el('text', { x: lx, y: ly, class: `handle-label ${s.axis}` }, `${s.k} ${params[s.k]}`));
    bindHandle(h, s.k);
    hs.append(h);
  }
  g.append(hs);
  svg.append(g);

  if (firstPlot) {
    firstPlot = false;
    // comprimento real do traço de corte, para a plotter desenhar (funciona também no Safari)
    const cut = lines.querySelector('.' + CUT);
    if (cut) cut.style.setProperty('--len', Math.ceil(cut.getTotalLength() + 1));
    svg.classList.remove('plot');
    void svg.getBoundingClientRect();
    svg.classList.add('plot');
  }

  $('#demo-size').textContent = `${fmt(current.w)} × ${fmt(current.h)} mm`;
  $('#hero-cta').href = $('#closing-cta').href = linkFor('/gerador', model, params);
  renderTicket();
  stale = true;
  sync3d();
}

// ---------- dica do painel ----------
const tip = $('#tip');
function showTip(face, poly, e) {
  if (dragging) return;
  document.querySelectorAll('.face.on').forEach((f) => f.classList.remove('on'));
  face.classList.add('on');
  const { name, size } = faceName(poly);
  tip.textContent = '';
  const b = document.createElement('strong'); b.textContent = name;
  const s = document.createElement('span'); s.textContent = size;
  tip.append(b, s);
  tip.hidden = false;
  moveTip(e);
}
function moveTip(e) {
  const r = $('#sheet').getBoundingClientRect();
  tip.style.setProperty('--x', `${Math.min(r.width - 170, Math.max(8, e.clientX - r.left + 14))}px`);
  tip.style.setProperty('--y', `${Math.max(8, e.clientY - r.top + 16)}px`);
}
function hideTip(e) {
  e.currentTarget.classList.remove('on');
  tip.hidden = true;
}

// ---------- arrastar as bordas da faca ----------
// Posição do puxador no quadro (já centralizado) para um valor da medida.
function spotAt(k, v) {
  const b = build(model, { ...params, [k]: v });
  const s = handleSpots(b).find((q) => q.k === k);
  const o = offset(b);
  return s.axis === 'x' ? s.x + o.x : s.y + o.y;
}
// Busca a medida cujo puxador cai mais perto do ponteiro (a posição anda junto com a medida).
function valueFor(k, target) {
  let lo = ranges[k].min, hi = ranges[k].max;
  const up = spotAt(k, hi) >= spotAt(k, lo);
  while (hi - lo > 1) {
    const mid = Math.round((lo + hi) / 2);
    if ((spotAt(k, mid) < target) === up) lo = mid; else hi = mid;
  }
  return Math.abs(spotAt(k, lo) - target) <= Math.abs(spotAt(k, hi) - target) ? lo : hi;
}

function setParam(k, v) {
  v = Math.max(ranges[k].min, Math.min(ranges[k].max, Math.round(v)));
  if (params[k] === v) return;
  params = { ...params, [k]: v };
  $('#n-' + k).value = v;
  $('#r-' + k).value = v;
  scheduleDemo();
}

let dragging = null;
function bindHandle(h, k) {
  h.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    tip.hidden = true;
    const svg = $('#demo-svg');
    const axis = handleSpots(current).find((s) => s.k === k).axis;
    dragging = { k, axis, inv: svg.getScreenCTM().inverse() };
    $('#sheet').classList.add('is-dragging');
    $('#drag-hint').classList.add('done');
    const move = (ev) => {
      const pt = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(dragging.inv);
      setParam(k, valueFor(k, axis === 'x' ? pt.x : pt.y));
    };
    const up = () => {
      dragging = null;
      $('#sheet').classList.remove('is-dragging');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  });
  h.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 10 : 1;
    const d = { ArrowRight: step, ArrowUp: step, ArrowLeft: -step, ArrowDown: -step }[e.key];
    if (d == null) return;
    e.preventDefault();
    // a altura cresce para baixo no desenho: seta para baixo aumenta
    const delta = k === 'H' && (e.key === 'ArrowDown' || e.key === 'ArrowUp') ? -d : d;
    setParam(k, params[k] + delta);
    requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector(`.handle[data-k="${k}"]`)?.focus({ preventScroll: true })));
  });
}

// Vários movimentos no mesmo quadro viram um redesenho só.
let demoQueued = false;
function scheduleDemo() {
  if (demoQueued) return;
  demoQueued = true;
  requestAnimationFrame(() => { demoQueued = false; renderDemo(); });
}

// ---------- ficha técnica com números que deslizam ----------
const shown = new Map();
function tween(dd, value, format) {
  const from = shown.get(dd) ?? value;
  shown.set(dd, value);
  cancelAnimationFrame(dd._raf);
  if (reduced.matches || from === value) { dd.textContent = format(value); return; }
  const t0 = performance.now(), dur = 420;
  const step = (now) => {
    const u = Math.min(1, (now - t0) / dur);
    const e = u >= 1 ? 1 : 1 - Math.pow(2, -10 * u); // ease-out exponencial
    dd.textContent = format(from + (value - from) * e);
    if (u < 1) dd._raf = requestAnimationFrame(step);
  };
  dd._raf = requestAnimationFrame(step);
}

function renderTicket() {
  const len = lengths(current.d.items);
  const n = nest(current.w, current.h, 660, 960, 5, 10);
  $('#ticket-title').textContent = `Ficha técnica · ${model.nome}`;
  const rows = [
    ['Medidas internas', null, () => `${params.L} × ${params.P} × ${params.H} mm`],
    ['Tamanho aberto', null, () => `${fmt(current.w)} × ${fmt(current.h)} mm`],
    ['Lâmina de corte', (len[CUT] || 0) / 1000, (v) => `${fmt(v, 2)} m`],
    ['Lâmina de vinco', (len[CREASE] || 0) / 1000, (v) => `${fmt(v, 2)} m`],
    ['Peças na folha 66 × 96 cm', n.n, (v) => `${Math.round(v)}`],
  ];
  const dl = $('#ticket-rows');
  if (dl.children.length !== rows.length) {
    dl.textContent = '';
    for (const [k] of rows) {
      const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = k;
      row.append(dt, dd);
      dl.appendChild(row);
    }
  }
  rows.forEach(([, v, f], i) => {
    const dd = dl.children[i].querySelector('dd');
    if (v == null) dd.textContent = f(); else tween(dd, v, f);
  });
}

// ---------- controles ----------
function applyModel(m) {
  model = m;
  params = defaults(m);
  ranges = rangesFor(m);
  frame = frameFor(m);
  for (const k of KEYS) {
    for (const id of ['#n-', '#r-']) {
      const input = $(id + k);
      input.min = ranges[k].min; input.max = ranges[k].max; input.value = params[k];
    }
  }
  document.querySelectorAll('#hero-models button').forEach((b) => {
    const on = b.dataset.id === m.id;
    b.setAttribute('aria-checked', on ? 'true' : 'false');
    b.tabIndex = on ? 0 : -1;
  });
  firstPlot = true;
}

function setupControls() {
  const seg = $('#hero-models');
  for (const h of HERO) {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.dataset.id = h.id;
    b.textContent = h.nome;
    b.addEventListener('click', () => {
      if (model.id === h.id) return;
      const svg = $('#demo-svg');
      svg.classList.add('swap');
      setTimeout(() => { applyModel(byId(h.id)); renderDemo(); svg.classList.remove('swap'); }, reduced.matches ? 0 : 160);
    });
    b.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      const list = [...seg.children], next = list[(list.indexOf(b) + d + list.length) % list.length];
      next.focus(); next.click();
    });
    seg.appendChild(b);
  }
  for (const k of KEYS) {
    const range = $('#r-' + k), num = $('#n-' + k);
    range.addEventListener('input', () => { params = { ...params, [k]: Number(range.value) }; num.value = range.value; scheduleDemo(); });
    num.addEventListener('input', () => {
      const v = Number(num.value);
      if (num.value === '' || !Number.isFinite(v)) return; // deixa a pessoa terminar de digitar
      params = { ...params, [k]: v };
      range.value = Math.max(ranges[k].min, Math.min(ranges[k].max, v));
      scheduleDemo();
    });
    num.addEventListener('change', () => {
      const v = Math.max(ranges[k].min, Math.min(ranges[k].max, Number(num.value) || ranges[k].min));
      num.value = v; range.value = v; params = { ...params, [k]: v }; scheduleDemo();
    });
  }
  const name = () => `faca-${model.id}-${params.L}x${params.P}x${params.H}mm`;
  $('#hero-pdf').addEventListener('click', () => current && download(name() + '.pdf', toPDF(current.d.items, current.w, current.h, MARGIN, model.nome), 'application/pdf'));
  $('#hero-svg').addEventListener('click', () => current && download(name() + '.svg', toSVG(current.d.items, current.w, current.h), 'image/svg+xml'));
  $('#hero-dxf').addEventListener('click', () => current && download(name() + '.dxf', toDXF(current.d.items, current.w, current.h), 'application/dxf'));
}

// ---------- modelos: lista por categoria + palco onde cada caixa se monta ----------
const built = ALL.map((m) => ({ m, ...build(m, defaults(m)) }));
const CAT_ART = 900;
let catViewer = null, catIndex = 0, catAnim = 0, catTimer = 0, catTouched = false, catVisible = false;

function showModel(i, fromUser) {
  catIndex = i;
  if (fromUser) { catTouched = true; clearInterval(catTimer); }
  const { m, d, w, h } = built[i];
  document.querySelectorAll('#model-list button').forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.i) === i ? 'true' : 'false'));
  $('#cat-count').textContent = `${m.grupo} · ${i + 1} de ${built.length}`;
  $('#cat-name').textContent = m.nome;
  $('#cat-desc').textContent = m.desc;
  $('#cat-size').textContent = `${m.kind === 'brinde' ? 'Gabarito' : 'Faca aberta'} nas medidas de exemplo: ${fmt(w, 0)} × ${fmt(h, 0)} mm`;
  $('#cat-open').href = `/gerador?modelo=${encodeURIComponent(m.id)}`;
  if (catFlat) { $('#cat-3d').replaceChildren(flatSvg(built[i])); return; }
  if (!catViewer) return;
  cancelAnimationFrame(catAnim);
  const entry = prepEntry(i);
  if (m.forma) { showCurved(i, entry); return; } // brindes, cone e travesseiro: peça curva
  if (catBrinde) catBrinde.canvas.hidden = true;
  $('#cat-3d').querySelector('.flat-faca')?.remove();
  catCanvas.hidden = false;
  catViewer.setModel(entry.fold, w, h, 'm' + i, { upright: m.pe3d });
  catViewer.setArt(entry.art, 'm' + i);
  catPose((k) => { catViewer.setProgress(m.sem3d ? 0 : k); catViewer.setSpin(-0.2 + k * 0.75, 0.1 + k * (m.sem3d ? 0.25 : 0.5)); });
}

// Sem 3D (placa de vídeo fraca ou desligada no navegador): a faca aberta em desenho, que não pesa.
let catFlat = false;
function flatSvg({ d, w, h }) {
  const svg = el('svg', { viewBox: `${-w * 0.06} ${-h * 0.06} ${w * 1.12} ${h * 1.12}`, class: 'flat-faca', role: 'img', 'aria-label': 'Faca aberta' });
  const paths = layerPaths(d.items);
  for (const [layer, path] of Object.entries(paths)) if (path) svg.append(el('path', { d: path, class: layer }));
  return svg;
}

// arte de exemplo e montagem de um modelo da vitrine, feitas uma vez só
function prepEntry(i) {
  const entry = built[i], { m } = entry;
  if (!entry.art) {
    entry.art = document.createElement('canvas');
    paintSkin(entry.art, entry, { label: measureLabel(m, defaults(m)) }, PAPERS[i % PAPERS.length], CAT_ART, i % 5 === 4 ? 'padrao' : 'marca');
  }
  if (!m.forma) entry.fold ||= buildFold(entry.d.items, faceUp(entry));
  return entry;
}

// anima de 0 a 1 (ou pula para o fim, se a pessoa pediu menos movimento)
function catPose(pose) {
  if (reduced.matches) { pose(1); return; }
  pose(0);
  const t0 = performance.now() + 250, dur = 1400;
  const step = (now) => {
    const u = Math.max(0, Math.min(1, (now - t0) / dur));
    pose(smooth(u));
    if (u < 1 && catVisible) catAnim = requestAnimationFrame(step);
  };
  catAnim = requestAnimationFrame(step);
}

// Peças curvas usam o outro palco 3D. Ele é preparado com o navegador ocioso, enquanto a vitrine
// ainda mostra as caixas, para a primeira peça curva não chegar com um tranco.
let catBrinde = null, catBrindeLoad = null, catCanvas = null;
const loadCatBrinde = () => (catBrindeLoad ||= import('./brinde3d.js').then(({ createBrindeViewer }) => {
  catBrinde = createBrindeViewer($('#cat-3d'), MARGIN, { interactive: false, dpr: 1, strict: true });
  catBrinde.canvas.hidden = catIndex >= 0 && !built[catIndex].m.forma;
}));
async function showCurved(i, entry) {
  try {
    await loadCatBrinde();
  } catch (err) {
    console.warn(err);
    if (catIndex === i) { catCanvas.hidden = true; $('#cat-3d').querySelector('.flat-faca')?.remove(); $('#cat-3d').append(flatSvg(entry)); }
    return;
  }
  if (catIndex !== i) return; // a vitrine já passou para outro modelo
  catCanvas.hidden = true;
  catBrinde.canvas.hidden = false;
  catBrinde.resize();
  catBrinde.setProduct(entry.m, defaults(entry.m), entry);
  catBrinde.setArt(entry.art);
  cancelAnimationFrame(catAnim);
  catPose((k) => catBrinde.setSpin(-1.1 + k * 1.1));
}

function renderCatalog() {
  const list = $('#model-list');
  let group = null, box = null;
  built.forEach(({ m, d, w, h }, i) => {
    const g = m.kind === 'brinde' ? 'Brindes: canecas, garrafas, copos e latas' : m.grupo; // na lista, os brindes ficam juntos
    if (g !== group) {
      group = g;
      const title = document.createElement('p');
      title.className = 'cat-group';
      title.textContent = group;
      box = document.createElement('div');
      box.className = 'cat-items';
      list.append(title, box);
    }
    const svg = el('svg', { viewBox: `${-w * 0.04} ${-h * 0.04} ${w * 1.08} ${h * 1.08}`, 'aria-hidden': 'true' });
    svg.append(el('path', { d: layerPaths(d.items.filter((it) => it.layer === CUT))[CUT] }));
    const name = document.createElement('span');
    name.textContent = m.nome;
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.i = i;
    b.append(svg, name);
    b.addEventListener('click', () => showModel(i, true));
    box.appendChild(b);
  });
  showModel(0, false);
}

async function startCatalog3d() {
  try {
    const { createViewer } = await import('./view3d.js');
    catViewer = createViewer($('#cat-3d'), { outside: 0xffffff, inside: 0xe4dccd, edge: 0x1c1c1c }, MARGIN, { artUp: true, interactive: false, dpr: 1, strict: true });
    catCanvas = $('#cat-3d').lastElementChild;
    $('#cat-wait').remove();
    showModel(catIndex, false);
    if (catVisible) catPlayed = true;
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 2500));
    idle(() => loadCatBrinde().catch(() => {}), { timeout: 6000 });
  } catch (err) {
    console.warn(err);
    catFlat = true; // computador sem placa de vídeo para 3D: mostra a faca aberta, leve
    $('#cat-wait').remove();
    showModel(catIndex, false);
  }
}

// Os palcos 3D nascem bem antes de chegar na tela e só quando o navegador está ocioso,
// para a montagem (que é pesada) não cair no meio da rolagem.
function whenIdle(fn) {
  if (window.requestIdleCallback) requestIdleCallback(() => fn(), { timeout: 1200 });
  else setTimeout(fn, 200);
}

const catIo = new IntersectionObserver((entries) => {
  if (entries.some((e) => e.isIntersecting)) { catIo.disconnect(); whenIdle(startCatalog3d); }
}, { rootMargin: '900px' });
catIo.observe($('.catalog-stage'));
// a peça só se monta quando a vitrine aparece (e de novo a cada modelo escolhido)
let catPlayed = false;
new IntersectionObserver((entries) => {
  catVisible = entries.some((e) => e.isIntersecting);
  if (catVisible && catViewer && !catPlayed) { catPlayed = true; showModel(catIndex, false); }
}, { threshold: 0.35 }).observe($('.catalog-stage'));

// ---------- a folha vira caixa conforme a rolagem ----------
const section = $('.assemble');
const steps = [...document.querySelectorAll('.assemble-steps li')];
let ticking = false, foldVisible = false;

function progress() {
  const r = section.getBoundingClientRect();
  const total = r.height - window.innerHeight;
  return total > 0 ? Math.max(0, Math.min(1, -r.top / total)) : 0;
}

// A rolagem só escolhe o passo; a caixa anda até a pose daquele passo sozinha, numa animação
// curta. Entre um passo e outro o 3D fica parado e rolar a página não custa nada à placa de vídeo.
const poseOf = (step) => {
  const p = (step + 0.5) / steps.length;
  return { k: smooth((p - 0.25) / 0.6), yaw: -0.25 + p * 1.15 };
};
let foldStep = -1, foldPose = { k: 0, yaw: -0.25 }, foldAnim = 0;

function showPose(q) {
  foldPose = q;
  $('#fold-caption').textContent = q.k < 0.02 ? 'Faca aberta' : q.k > 0.98 ? 'Caixa montada' : `Dobrando ${Math.round(q.k * 100)}%`;
  $('#fold-bar').style.transform = `scaleX(${q.k})`;
  if (!viewer) return;
  viewer.setProgress(q.k);
  viewer.setSpin(q.yaw, 0.12 + q.k * 0.5);
}

function goPose(target) {
  cancelAnimationFrame(foldAnim);
  if (reduced.matches || !viewer) { showPose(target); return; }
  const from = foldPose, t0 = performance.now(), dur = 900;
  const step = (now) => {
    const u = smooth(Math.min(1, (now - t0) / dur));
    showPose({ k: from.k + (target.k - from.k) * u, yaw: from.yaw + (target.yaw - from.yaw) * u });
    if (u < 1 && foldVisible) foldAnim = requestAnimationFrame(step);
  };
  foldAnim = requestAnimationFrame(step);
}

function sync3d() {
  if (!foldVisible || !current) return;
  const isSimple = simple.matches;
  section.classList.toggle('is-simple', isSimple);
  const active = isSimple ? steps.length - 1 : Math.min(steps.length - 1, Math.floor(progress() * steps.length));
  steps.forEach((li, i) => li.classList.toggle('on', isSimple || i === active));
  const rebuilt = viewer && stale;
  prepFold();
  if (active !== foldStep) { foldStep = active; goPose(poseOf(active)); }
  else if (rebuilt) showPose(foldPose);
}

// monta a caixa e pinta a arte (a parte pesada), de preferência antes de a seção aparecer
function prepFold() {
  if (!viewer || !stale || !current) return;
  paintSkin(artCanvas, current, { label: measureLabel(model, params) }, artPaper, 900, 'marca');
  viewer.setModel(fold, current.w, current.h, null, { upright: model.pe3d });
  viewer.setArt(artCanvas);
  stale = false;
}

function onScroll() {
  if (ticking || !foldVisible || simple.matches) return;
  ticking = true;
  requestAnimationFrame(() => { ticking = false; sync3d(); });
}

async function start3d() {
  try {
    const { createViewer } = await import('./view3d.js');
    viewer = createViewer($('#fold-3d'), { outside: 0xffffff, inside: 0xe4dccd, edge: 0x1c1c1c }, MARGIN, { artUp: true, interactive: false, dpr: 1, strict: true });
    $('#fold-wait').remove();
    stale = true;
    // a montagem fica para a próxima folga do navegador, separada da criação do palco
    whenIdle(() => { prepFold(); sync3d(); });
  } catch (err) {
    console.warn(err);
    $('#fold-wait').remove();
    $('#fold-3d').replaceChildren(flatSvg(current));
  }
}

const io = new IntersectionObserver((entries) => {
  if (entries.some((e) => e.isIntersecting)) { io.disconnect(); whenIdle(start3d); }
}, { rootMargin: '900px' });
io.observe(section);
new IntersectionObserver((entries) => {
  foldVisible = entries.some((e) => e.isIntersecting);
  if (foldVisible) sync3d();
}).observe(section);

window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', () => { if (foldVisible) sync3d(); });
simple.addEventListener('change', () => { if (foldVisible) sync3d(); });

section.classList.toggle('is-simple', simple.matches);
if (simple.matches) steps.forEach((li) => li.classList.add('on'));
setupControls();
applyModel(model);
renderDemo();
renderCatalog();
// A arte de exemplo usa a fonte da página: redesenha quando ela terminar de carregar.
document.fonts.load('600 40px "Instrument Sans Variable"').then(() => { stale = true; sync3d(); }).catch(() => {});

// só no desenvolvimento: deixa os testes automáticos iniciarem e fotografarem os dois palcos 3D
if (import.meta.env.DEV) {
  window.__landing = {
    start3d, startCatalog3d, showModel, renderDemo, setParam,
    fold: () => viewer, cat: () => catViewer, catBrinde: () => catBrinde,
    see: () => { foldVisible = true; catVisible = true; sync3d(); },
  };
}
