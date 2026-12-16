import { ALL, byId, defaults, check, build, nest } from './models.js';
import { LAYERS, CUT, CREASE, PERF } from './geo.js';
import { layerPaths, toSVG, toDXF, toPDF, download, BRINDE_NAMES, BRINDE_SPOTS } from './export.js';
import { buildFold, lengths } from './fold.js';
import { artMismatch, loadArt, ArtError } from './art.js';
import { seal } from './cifra.js';
import { curto } from './nomes.js';
import { solve } from './prova.js';
import { DEMO_STYLES, paintSkin, measureLabel } from './skins.js';
import { readLink, linkFor } from './link.js';
import '@fontsource-variable/instrument-sans/wdth.css';

const $ = (s) => document.querySelector(s);
const NS = 'http://www.w3.org/2000/svg';
const fmt = (n, dec = 1) => n.toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec });

const store = {
  get(k, fallback) { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem armazenamento */ } },
};

const HINTS = {
  '2d': 'Role para aproximar, arraste para mover, duplo clique para enquadrar.',
  '3d': 'Arraste para girar, role para aproximar. A montagem não mostra a espessura do papel.',
  '3d-brinde': 'Arraste para girar, role para aproximar. As cores na tela variam com o monitor.',
};

// Textos da página que mudam quando o modelo é um brinde (gabarito de impressão, não faca).
const TEXTS = {
  caixa: {
    'lg-faca': 'Faca (corte)', 'lg-vinco': 'Vinco (dobra)', 'tab-2d': 'Faca aberta', 'tab-3d': 'Caixa montada em 3D',
    'h-measures': 'Informe as medidas internas', 'h-art': 'Depois: veja sua arte na caixa',
    'howto-2': 'Monte a arte por cima da faca, sem mudar o tamanho da página.',
    'art-lines': 'Mostrar as linhas da faca sobre a arte', ficha: 'Ficha da faca', 's-g': 'Espaço entre facas',
    'nest-note': 'Medidas em mm. Conta pela área retangular de cada faca, sem intercalar peças.',
    'h-download': 'Baixe a faca',
    'dl-note': 'Escala 1:1, em camadas separadas. Faça uma prova em papel antes de produzir a faca de aço.',
  },
  brinde: {
    'lg-faca': 'Área de impressão', 'lg-vinco': 'Guias', 'tab-2d': 'Gabarito', 'tab-3d': 'Produto em 3D',
    'h-measures': 'Informe as medidas do produto', 'h-art': 'Depois: veja sua arte no produto',
    'howto-2': 'Monte a arte por cima do gabarito, sem mudar o tamanho da página. Leve o fundo até a borda da página.',
    'art-lines': 'Mostrar o gabarito sobre a arte', ficha: 'Ficha do gabarito', 's-g': 'Espaço entre artes',
    'nest-note': 'Medidas em mm. Conta pela área retangular de cada arte. Para papel de sublimação A4, use 210 × 297.',
    'h-download': 'Baixe o gabarito',
    'dl-note': 'Escala 1:1. A linha cheia é o limite da arte; a tracejada marca o centro, a alça ou a área da estampa.',
  },
};
const kindOf = (m) => (m.kind === 'brinde' ? 'brinde' : 'caixa');
const hint3d = () => HINTS[kindOf(model) === 'brinde' ? '3d-brinde' : '3d'];

function applyTexts() {
  const kind = kindOf(model), t = TEXTS[kind];
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = t[e.dataset.t];
  for (const e of document.querySelectorAll('[data-t-hide]')) e.hidden = e.dataset.tHide === kind || (e.dataset.tHide === 'curvo' && Boolean(model.forma));
  if (tab === '3d') $('#hint').textContent = hint3d();
}

let model = byId(String(store.get('faca.modelo', 'cartucho'))) || ALL[0];
let params = loadParams(model);

// Vindo da página inicial ou de um link compartilhado: as medidas e a arte de exemplo chegam prontas.
let startStyle = -1; // arte de exemplo pedida pelo endereço
{
  const asked = readLink(location.search, loadParams);
  if (asked) {
    ({ model, params, style: startStyle } = asked);
    store.set('faca.modelo', model.id);
    history.replaceState(null, '', location.pathname);
  }
}
let current = null; // { d, w, h }
let view = null;    // viewBox { x, y, w, h }
let tab = '2d';
let viewer = null, viewerStale = true, foldK = 1, anim = 0;
let viewerFailed = false, refreshTimer = 0;
let demoSkin = -1; // índice da pele de exemplo em uso (-1 = nenhuma)
const demoCanvas = document.createElement('canvas');
let art = null, artStale = false; // arte enviada: { canvas, url, name, mmW, mmH, pages }
const MARGIN = 10; // margem da página do gabarito em PDF, em mm

// Só aceita do armazenamento local números finitos para medidas que o modelo conhece.
function loadParams(m) {
  const saved = store.get('faca.medidas.' + m.id, {});
  const out = defaults(m);
  if (saved && typeof saved === 'object') {
    for (const q of m.params) if (typeof saved[q.k] === 'number' && Number.isFinite(saved[q.k])) out[q.k] = saved[q.k];
  }
  return out;
}

function el(name, attrs = {}, text) {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text != null) e.textContent = text;
  return e;
}

function svgPaths(items, withClass) {
  const paths = layerPaths(items);
  return LAYERS.filter((L) => paths[L]).map((L) => el('path', withClass ? { d: paths[L], class: L } : { d: paths[L] }));
}

// ---------- lista de modelos ----------
function renderList() {
  const list = $('#model-list');
  list.textContent = '';
  let group = null;
  for (const m of ALL) {
    if (m.grupo !== group) {
      group = m.grupo;
      const h = document.createElement('p');
      h.className = 'group-title'; h.textContent = group;
      list.appendChild(h);
    }
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'model-btn'; b.dataset.id = m.id;
    const { d, w, h } = build(m, defaults(m));
    const svg = el('svg', { viewBox: `${-w * 0.04} ${-h * 0.04} ${w * 1.08} ${h * 1.08}`, 'aria-hidden': 'true' });
    svg.append(...svgPaths(d.items.filter((it) => it.layer === CUT), false));
    const label = document.createElement('span');
    label.className = 'model-name';
    label.textContent = m.nome;
    // nome curto: aparece só na coluna estreita do notebook, embaixo da silhueta
    const short = document.createElement('span');
    short.className = 'model-short';
    short.setAttribute('aria-hidden', 'true');
    short.textContent = curto(m);
    b.append(svg, label, short);
    b.title = m.nome;
    b.setAttribute('aria-label', m.nome);
    b.addEventListener('click', () => { selectModel(m.id); setModelsOpen(false); });
    list.appendChild(b);
  }
}

// Mostra o modelo ativo na lista sem mover a página: rola só a lista (na horizontal no celular,
// na vertical na coluna do computador).
function revealActiveModel() {
  const b = document.querySelector('.model-btn[aria-current="true"]');
  if (!b) return;
  for (const box of [$('#model-list'), $('#models')]) {
    const r = b.getBoundingClientRect(), c = box.getBoundingClientRect();
    if (box.scrollWidth > box.clientWidth + 1) box.scrollLeft += (r.left - c.left) - (box.clientWidth - r.width) / 2;
    if (box.scrollHeight > box.clientHeight + 1) box.scrollTop += (r.top - c.top) - (box.clientHeight - r.height) / 2;
  }
}

// Em telas de notebook a coluna de modelos fica recolhida (só miniaturas) e abre como gaveta.
function setModelsOpen(open) {
  $('#app').classList.toggle('models-open', open);
  $('#models-toggle').setAttribute('aria-expanded', open ? 'true' : 'false');
}

function selectModel(id) {
  model = byId(id);
  params = loadParams(model);
  store.set('faca.modelo', id);
  view = null;
  renderForm();
  update();
  // trocar de modelo mostra o 3D na hora (a espera é só para quem está digitando medidas)
  if (tab === '3d') { clearTimeout(refreshTimer); refresh3d(); fadeIn3d(); }
}

// ---------- formulário ----------
function renderForm() {
  for (const b of document.querySelectorAll('.model-btn')) {
    b.setAttribute('aria-current', b.dataset.id === model.id ? 'true' : 'false');
  }
  $('#model-name').textContent = model.nome;
  $('#model-desc').textContent = model.desc;
  applyTexts();
  const form = $('#params');
  form.textContent = '';
  for (const q of model.params) {
    const row = document.createElement('div');
    row.className = 'field';
    const label = document.createElement('label');
    label.htmlFor = 'f-' + q.k; label.textContent = q.label;
    const input = document.createElement('input');
    input.id = 'f-' + q.k; input.type = 'number'; input.inputMode = 'decimal';
    input.min = q.min; input.max = q.max; input.step = q.step || 1;
    input.value = params[q.k];
    input.addEventListener('input', () => {
      params[q.k] = input.value === '' ? NaN : Number(input.value);
      update();
    });
    row.append(label, input);
    form.appendChild(row);
  }
}

// ---------- desenho 2D ----------
function fit() {
  if (!current) return;
  const pad = Math.max(current.w, current.h) * ($('#show-dims').checked ? 0.11 : 0.06);
  view = { x: -pad, y: -pad, w: current.w + 2 * pad, h: current.h + 2 * pad };
  applyView();
}

function applyView() {
  if (view) $('#preview').setAttribute('viewBox', `${view.x} ${view.y} ${view.w} ${view.h}`);
}

// Cotas do tamanho aberto, acima e à esquerda do desenho.
function dims(w, h) {
  const m = Math.max(w, h), off = m * 0.045, tk = m * 0.012, fs = m * 0.026;
  const g = el('g', { class: 'cota' });
  g.append(
    el('line', { x1: 0, y1: -off, x2: w, y2: -off }),
    el('line', { x1: 0, y1: -off - tk, x2: 0, y2: -off + tk }),
    el('line', { x1: w, y1: -off - tk, x2: w, y2: -off + tk }),
    el('text', { x: w / 2, y: -off - fs * 0.45, 'font-size': fs }, `${fmt(w)} mm`),
    el('line', { x1: -off, y1: 0, x2: -off, y2: h }),
    el('line', { x1: -off - tk, y1: 0, x2: -off + tk, y2: 0 }),
    el('line', { x1: -off - tk, y1: h, x2: -off + tk, y2: h }),
    el('text', { x: -off - fs * 0.45, y: h / 2, 'font-size': fs, transform: `rotate(-90 ${-off - fs * 0.45} ${h / 2})` }, `${fmt(h)} mm`),
  );
  return g;
}

function renderStats() {
  const dl = $('#sheet-stats');
  dl.textContent = '';
  if (!current) return;
  if (model.kind === 'brinde') {
    const a = model.area(params);
    const rows = [['Gabarito', `${fmt(current.w)} × ${fmt(current.h)} mm`]];
    if (a.tipo === 'peca') rows.push(['Estampa', `${fmt(a.w, 0)} × ${fmt(a.h, 0)} mm`], ['Estampa a partir do ombro', `${fmt(a.top, 0)} mm`]);
    else if (a.tipo === 'reta') rows.push(['Volta completa', `${fmt(2 * Math.PI * a.r)} mm`], ['Altura impressa', `${fmt(a.h)} mm`]);
    else rows.push(['Volta na boca', `${fmt(2 * Math.PI * a.r1)} mm`], ['Volta no fundo', `${fmt(2 * Math.PI * a.r2)} mm`],
      ['Raios do arco', `${fmt(a.R1)} e ${fmt(a.R2)} mm`]);
    for (const [k, v] of rows) {
      const dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = k; dd.textContent = v;
      dl.append(dt, dd);
    }
    return;
  }
  const len = lengths(current.d.items);
  const rows = [
    ['Tamanho aberto', `${fmt(current.w)} × ${fmt(current.h)} mm`],
    ['Área do retângulo', `${fmt(current.w * current.h / 1e6, 3)} m²`],
    ['Lâmina de faca', `${fmt((len[CUT] || 0) / 1000, 2)} m`],
    ['Lâmina de vinco', `${fmt((len[CREASE] || 0) / 1000, 2)} m`],
  ];
  if (len[PERF]) rows.push(['Lâmina de serrilha', `${fmt(len[PERF] / 1000, 2)} m`]);
  for (const [k, v] of rows) {
    const dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = k; dd.textContent = v;
    dl.append(dt, dd);
  }
}

function update() {
  const errs = check(model, params);
  const list = $('#errors');
  list.textContent = '';
  for (const e of errs) { const li = document.createElement('li'); li.textContent = e; list.appendChild(li); }
  for (const q of model.params) {
    const bad = errs.some((e) => e.startsWith(q.label + ':'));
    $('#f-' + q.k).setAttribute('aria-invalid', bad ? 'true' : 'false');
  }
  const svg = $('#preview');
  const ok = errs.length === 0;
  for (const b of document.querySelectorAll('.dl')) b.disabled = !ok;
  $('#mat-empty').hidden = ok;
  svg.textContent = '';
  if (!ok) {
    current = null;
    $('#flat-size').textContent = '';
    renderStats(); updateNest();
    return;
  }
  store.set('faca.medidas.' + model.id, params);
  current = build(model, params);
  if (art && art.demo) paintDemoArt(); // a arte de exemplo acompanha as medidas
  if (art) {
    svg.append(el('image', {
      href: art.url, x: -MARGIN, y: -MARGIN, width: current.w + 2 * MARGIN, height: current.h + 2 * MARGIN,
      preserveAspectRatio: 'none',
    }));
  }
  svg.classList.toggle('no-lines', Boolean(art) && !$('#art-lines').checked);
  svg.append(...svgPaths(current.d.items, true));
  if ($('#show-dims').checked) svg.append(dims(current.w, current.h));
  renderArtStatus();
  $('#flat-size').textContent = `${model.kind === 'brinde' ? 'Gabarito' : 'Faca aberta'}: ${fmt(current.w)} × ${fmt(current.h)} mm`;
  $('#mobile-value').textContent = measureLabel(model, params);
  fit();
  renderStats();
  updateNest();
  viewerStale = true;
  brindeStale = true;
  // digitar várias medidas seguidas refaz o 3D uma vez só, quando a pessoa para
  clearTimeout(refreshTimer);
  if (tab === '3d') refreshTimer = setTimeout(refresh3d, 140);
}
if (import.meta.env.DEV) window.__pickArt = (file) => pickArt(file); // só no desenvolvimento, para testes

// ---------- montagem 3D ----------
// Brindes: produto gerado pelas medidas, com a arte enrolada. Usa o mesmo palco das caixas.
let brindeViewer = null, brindeFailed = false, brindeStale = true, brindeArtStale = true;
async function refreshBrinde() {
  $('#no3d').hidden = true;
  if (viewer) viewer.canvas.hidden = true;
  if (!brindeViewer) {
    if (brindeFailed) return;
    try {
      const { createBrindeViewer } = await import('./brinde3d.js');
      brindeViewer = createBrindeViewer($('#three'), MARGIN);
    } catch (err) {
      console.error(err);
      brindeFailed = true;
      $('#no3d').textContent = 'Seu navegador não conseguiu abrir a visualização 3D. O gabarito e os downloads continuam funcionando.';
      $('#no3d').hidden = false;
      return;
    }
    if (import.meta.env.DEV) window.__brinde = brindeViewer;
  }
  if (!model.forma) return; // trocou de modelo enquanto carregava
  brindeViewer.canvas.hidden = false;
  $('#three').hidden = false;
  document.querySelector('.foldbar').hidden = false;
  if (brindeStale) { brindeViewer.setProduct(model, params, current); brindeStale = false; }
  if (brindeArtStale) { brindeViewer.setArt(art ? art.canvas : null); brindeArtStale = false; }
  brindeViewer.resize();
}

async function refresh3d() {
  if (!current) return;
  if (model.forma) return refreshBrinde(); // peças curvas: brindes, cone e travesseiro
  if (brindeViewer) brindeViewer.canvas.hidden = true;
  if (viewer) viewer.canvas.hidden = false;
  // modelos com superfícies curvas ainda não têm montagem 3D
  const flatOnly = Boolean(model.sem3d);
  $('#no3d').hidden = !flatOnly;
  $('#three').hidden = flatOnly;
  document.querySelector('.foldbar').hidden = flatOnly || viewerFailed;
  if (flatOnly) return;
  if (!viewer) {
    if (viewerFailed) return;
    try {
      const { createViewer } = await import('./view3d.js');
      viewer = createViewer($('#three'), { outside: 0xffffff, inside: 0xd9c7a8, edge: 0x3a3a3a }, MARGIN);
      viewer.canvas = $('#three').lastElementChild;
    } catch (err) {
      console.error(err);
      viewerFailed = true;
      $('#three').textContent = 'Seu navegador não conseguiu abrir a visualização 3D. A faca aberta e os downloads continuam funcionando.';
      $('#three').classList.add('three-error');
      document.querySelector('.foldbar').hidden = true;
      return;
    }
    if (import.meta.env.DEV) window.__viewer = viewer;
    artStale = true;
  }
  if (viewerStale && current) {
    viewer.setModel(buildFold(current.d.items), current.w, current.h, null, { upright: model.pe3d });
    viewerStale = false;
  }
  if (artStale) { viewer.setArt(art ? art.canvas : null); artStale = false; }
  viewer.setProgress(foldK);
}

// A peça nova entra com um esmaecer curto, em vez de aparecer de uma vez no lugar da outra.
function fadeIn3d() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = $('#three');
  box.classList.remove('swap');
  void box.offsetWidth; // reinicia a animação
  box.classList.add('swap');
}

// Cria, com o navegador ocioso, o palco que ainda não existe (caixas ou peças curvas), escondido.
let warmed = false;
function warm3d() {
  if (warmed) return;
  warmed = true;
  const go = async () => {
    try {
      if (!brindeViewer && !brindeFailed) {
        const { createBrindeViewer } = await import('./brinde3d.js');
        if (!brindeViewer) { brindeViewer = createBrindeViewer($('#three'), MARGIN); brindeViewer.canvas.hidden = !model.forma; }
      }
      if (!viewer && !viewerFailed) {
        const { createViewer } = await import('./view3d.js');
        if (!viewer) {
          viewer = createViewer($('#three'), { outside: 0xffffff, inside: 0xd9c7a8, edge: 0x3a3a3a }, MARGIN);
          viewer.canvas = $('#three').lastElementChild;
          viewer.canvas.hidden = Boolean(model.forma);
          artStale = true; viewerStale = true;
        }
      }
    } catch { /* o palco é criado de novo quando for preciso */ }
  };
  setTimeout(go, 50);
}

// ---------- arte sobre a faca ----------
function paintDemoArt() {
  const style = DEMO_STYLES[demoSkin];
  paintSkin(demoCanvas, current, { label: measureLabel(model, params) }, style.paper, 1200, style.art);
  art.url = demoCanvas.toDataURL('image/jpeg', 0.85);
  artStale = true;
  brindeArtStale = true;
}

function renderArtStatus(error) {
  const out = $('#art-status');
  out.className = 'art-status';
  $('#art-remove').hidden = !art;
  $('#art-lines-row').hidden = !art;
  $('#art-pick').textContent = art && !art.demo ? 'Trocar arte' : 'Enviar arte';
  $('#art-demo').textContent = art && art.demo ? 'Trocar estilo' : 'Ver com arte de exemplo';
  if (error) { out.textContent = error; out.classList.add('error'); return; }
  if (!art || !current) { out.textContent = ''; return; }
  if (art.demo) {
    out.textContent = `Arte de exemplo, papel ${DEMO_STYLES[demoSkin].nome}. Ela é só para visualizar e não entra nos arquivos baixados.`;
    return;
  }
  const warn = artMismatch(art, current.w + 2 * MARGIN, current.h + 2 * MARGIN);
  if (warn) { out.textContent = warn; out.classList.add('warn'); return; }
  out.textContent = `${art.name} aplicada.${art.note ? ' ' + art.note : ''}${art.pages > 1 ? ' Só a primeira página foi usada.' : ''} Abra "${TEXTS[kindOf(model)]['tab-3d']}" para ver.`;
}

async function pickArt(file) {
  if (!file) return;
  demoSkin = -1;
  $('#art-status').className = 'art-status';
  $('#art-status').textContent = 'Lendo a arte…';
  try {
    const page = current && { w: current.w + 2 * MARGIN, h: current.h + 2 * MARGIN, margin: MARGIN };
    const next = await loadArt(file, page);
    if (art && !art.demo) URL.revokeObjectURL(art.url);
    art = next;
    artStale = true;
    brindeArtStale = true;
    update();
  } catch (err) {
    if (!(err instanceof ArtError)) console.error(err);
    renderArtStatus(err instanceof ArtError ? err.message : 'Não foi possível ler este arquivo. Envie um PDF, PNG ou JPG.');
  }
}

function setupArt() {
  $('#art-pick').addEventListener('click', () => $('#art-file').click());
  $('#art-file').addEventListener('change', (e) => { pickArt(e.target.files[0]); e.target.value = ''; });
  $('#art-remove').addEventListener('click', () => {
    if (art && !art.demo) URL.revokeObjectURL(art.url);
    art = null; artStale = true; brindeArtStale = true; demoSkin = -1;
    update();
  });
  $('#art-demo').addEventListener('click', () => {
    if (!current) return;
    if (art && !art.demo) URL.revokeObjectURL(art.url);
    demoSkin = (demoSkin + 1) % DEMO_STYLES.length;
    art = { demo: true, canvas: demoCanvas, name: 'Arte de exemplo', pages: 1, mmW: null, mmH: null, url: '' };
    update();
  });
  $('#art-lines').addEventListener('change', update);
}

function setFold(k) {
  foldK = Math.max(0, Math.min(1, k));
  $('#fold-range').value = Math.round(foldK * 100);
  $('#fold-play').textContent = foldK > 0.99 ? 'Abrir' : 'Montar';
  if (viewer) viewer.setProgress(foldK);
}

function playFold() {
  cancelAnimationFrame(anim);
  const from = foldK, to = foldK > 0.99 ? 0 : 1;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setFold(to); return; }
  const t0 = performance.now(), dur = 1800 * Math.abs(to - from);
  const step = (now) => {
    const u = Math.min(1, (now - t0) / dur);
    const e = u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u);
    setFold(from + (to - from) * e);
    if (u < 1) anim = requestAnimationFrame(step);
  };
  anim = requestAnimationFrame(step);
}

// Link público da caixa em 3D, com o modelo, as medidas e a arte. A arte de exemplo vai no
// próprio endereço; a arte enviada pela pessoa é guardada por 3 dias (api/arte.js) e o endereço
// leva só o código dela. Ela só sai do computador quando a pessoa toca em Compartilhar, e sai
// cifrada (cifra.js): a chave vai depois do "#" do link, que nunca chega a um servidor.
const SHARE_MAX = 2048; // lado máximo da arte enviada: o bastante para o 3D, leve para o celular
const SHARE_REUSE = 6 * 60 * 60 * 1000; // a mesma arte reaproveita o envio por 6 h
let shareTimer = 0;
let sharing = false;
function shareStatus(text) {
  const out = $('#share-status');
  out.textContent = text;
  out.hidden = false;
  clearTimeout(shareTimer);
  shareTimer = setTimeout(() => { out.hidden = true; }, 9000);
}

const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function uploadArt(a) {
  if (a.shared && Date.now() - a.shared.at < SHARE_REUSE) return a.shared;
  const k = Math.min(1, SHARE_MAX / Math.max(a.canvas.width, a.canvas.height));
  const c = document.createElement('canvas');
  c.width = Math.round(a.canvas.width * k);
  c.height = Math.round(a.canvas.height * k);
  c.getContext('2d').drawImage(a.canvas, 0, 0, c.width, c.height);
  const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.85));
  if (!blob) throw new Error('jpeg');
  const { body, key } = await seal(new Uint8Array(await blob.arrayBuffer()));
  // checagem do envio (api/arte.js): desafio assinado pelo servidor + resumo SHA-256 + prova
  const d = await fetch('/api/arte?desafio=1', { credentials: 'omit', cache: 'no-store' });
  if (!d.ok) throw new Error('desafio ' + d.status);
  const { desafio } = await d.json();
  const digest = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', body)));
  const proof = await solve(desafio, digest);
  const r = await fetch('/api/arte', {
    method: 'POST',
    headers: { 'content-type': 'application/octet-stream', 'x-desafio': desafio, 'x-resumo': digest, 'x-prova': String(proof) },
    body, credentials: 'omit', cache: 'no-store',
  });
  if (!r.ok) throw new Error('upload ' + r.status);
  const { id, expira } = await r.json();
  a.shared = { id, key, expira, at: Date.now() };
  return a.shared;
}

const untilText = (iso) => new Date(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });

async function share3d() {
  if (!current) { shareStatus('Corrija as medidas antes de compartilhar.'); return; }
  if (sharing) return;
  const own = art && !art.demo;
  let img = null, key = '', note = '';
  if (own) {
    const ready = art.shared && Date.now() - art.shared.at < SHARE_REUSE;
    if (!ready) {
      sharing = true;
      $('#share-3d').setAttribute('aria-busy', 'true');
      shareStatus('Preparando o link com a sua arte…');
    }
    try {
      const up = await uploadArt(art);
      img = up.id;
      key = up.key;
      note = ` O link vale até ${untilText(up.expira)} (3 dias).`;
    } catch (err) {
      console.error(err);
      note = ' Não deu para enviar a sua arte agora: o link mostra a caixa sem ela. Tente de novo em instantes.';
    } finally {
      sharing = false;
      $('#share-3d').removeAttribute('aria-busy');
    }
    // o envio demorou: alguns celulares só abrem o compartilhar num toque novo
    if (!ready && img && navigator.share && matchMedia('(pointer: coarse)').matches) {
      shareStatus('Link com a sua arte pronto. Toque em Compartilhar de novo para enviar.' + note);
      return;
    }
  }
  const url = location.origin + linkFor('/3d', model, params, art && art.demo ? demoSkin : -1, img) + (key ? '#k=' + key : '');
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ title: `${model.nome} em 3D | Desdobra`, url });
      if (note) shareStatus(note.trim());
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    shareStatus('Link copiado. Quem abrir vê a caixa em 3D em qualquer navegador.' + note);
  } catch {
    shareStatus('Copie o link: ' + url + note);
  }
}

function setTab(next) {
  tab = next;
  $('#tab-2d').setAttribute('aria-selected', tab === '2d');
  $('#tab-3d').setAttribute('aria-selected', tab === '3d');
  $('#mat').hidden = tab !== '2d';
  $('#mat3d').hidden = tab !== '3d';
  $('#hint').textContent = tab === '3d' ? hint3d() : HINTS['2d'];
  if (tab === '3d') {
    // junto com a abertura do 3D, já prepara o outro palco (caixa ou peça curva):
    // o pequeno carregamento acontece agora, e não no meio de uma troca de modelo
    refresh3d().then(() => { if (viewer) viewer.resize(); warm3d(); });
  }
}

function setup3d() {
  $('#tab-2d').addEventListener('click', () => setTab('2d'));
  $('#tab-3d').addEventListener('click', () => setTab('3d'));
  document.querySelector('.views').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const next = tab === '2d' ? '3d' : '2d';
    setTab(next);
    $('#tab-' + next).focus();
  });
  $('#fold-range').addEventListener('input', (e) => { cancelAnimationFrame(anim); setFold(e.target.value / 100); });
  $('#fold-play').addEventListener('click', playFold);
  $('#fold-reset').addEventListener('click', () => viewer && viewer.resetCamera());
  $('#share-3d').addEventListener('click', share3d);
  $('#show-dims').addEventListener('change', update);
  setFold(1);
  setTab('2d');
}

// ---------- orçamento no WhatsApp ----------
// A mesma mensagem vai no aviso depois do download e no link "Fale com a Dayall".
const WHATSAPP = 'https://wa.me/5511950272722';
let sheetFit = null; // { n, sw, sh } do encaixe na folha, quando cabe ao menos uma peça
const nf = (v) => String(v).replace('.', ',');

function quoteText() {
  const brinde = model.kind === 'brinde';
  const nome = model.nome.charAt(0).toLowerCase() + model.nome.slice(1);
  let text = `Olá Dayall, gerei ${brinde ? 'o gabarito' : 'a faca'} de ${nome} com ${measureLabel(model, params).replace(/\./g, ',')} no Desdobra e quero um orçamento.`;
  if (sheetFit) text += ` ${sheetFit.n === 1 ? 'Cabe 1 peça' : `Cabem ${sheetFit.n} peças`} por folha de ${nf(sheetFit.sw)} × ${nf(sheetFit.sh)} mm.`;
  return text;
}
const quoteUrl = () => `${WHATSAPP}?text=${encodeURIComponent(quoteText())}`;

function refreshQuote() {
  if (!current) return;
  const url = quoteUrl();
  $('#talk-dayall').href = url;
  $('#after-dl-wa').href = url;
}

let afterDlClosed = false; // fechado pela pessoa: não volta até recarregar a página
// fromBar: o download veio da barra fixa do celular; o aviso flutua logo acima dela
function showAfterDownload(fmt, fromBar) {
  if (afterDlClosed) return;
  const box = $('#after-dl');
  const brinde = model.kind === 'brinde';
  $('#after-dl-text').textContent = `${fmt.toUpperCase()} ${brinde ? 'do gabarito' : 'da faca'} baixado. Precisa da arte ou da produção?`;
  refreshQuote();
  box.classList.toggle('float', Boolean(fromBar));
  box.hidden = false;
}

function setupAfterDownload() {
  $('#after-dl-close').addEventListener('click', () => {
    afterDlClosed = true;
    $('#after-dl').hidden = true;
  });
}

// ---------- encaixe na folha ----------
const SHEET_KEYS = ['s-w', 's-h', 's-g', 's-m'];

function updateNest() {
  const out = $('#nest-result');
  const [sw, sh, g, m] = SHEET_KEYS.map((id) => Number($('#' + id).value));
  sheetFit = null;
  if (!current) { out.textContent = ''; return; }
  if (![sw, sh, g, m].every(Number.isFinite) || sw <= 0 || sh <= 0 || g < 0 || m < 0) {
    out.textContent = 'Informe as medidas da folha.'; refreshQuote(); return;
  }
  const r = nest(current.w, current.h, sw, sh, g, m);
  if (r.n > 0) sheetFit = { n: r.n, sw, sh };
  refreshQuote();
  if (r.n === 0) out.textContent = 'Esta faca não cabe na folha.';
  else out.textContent = `${r.n === 1 ? 'Cabe 1 faca' : `Cabem ${r.n} facas`} por folha (${r.nx} × ${r.ny}${r.rot ? ', girada 90°' : ''}).`;
}

function setupSheet() {
  const saved = store.get('faca.folha', {});
  for (const id of SHEET_KEYS) {
    const input = $('#' + id);
    if (saved[id] != null) input.value = saved[id];
    input.addEventListener('input', () => {
      store.set('faca.folha', Object.fromEntries(SHEET_KEYS.map((k) => [k, $('#' + k).value])));
      updateNest();
    });
  }
}

// ---------- zoom e arraste (2D) ----------
function svgPoint(evt) {
  const r = $('#preview').getBoundingClientRect();
  const s = Math.max(view.w / r.width, view.h / r.height);
  const ox = view.x + (view.w - r.width * s) / 2, oy = view.y + (view.h - r.height * s) / 2;
  return { x: ox + (evt.clientX - r.left) * s, y: oy + (evt.clientY - r.top) * s, s };
}

function setupPanZoom() {
  const mat = $('#mat');
  mat.addEventListener('wheel', (e) => {
    if (!view) return;
    e.preventDefault();
    const p = svgPoint(e);
    const k = e.deltaY > 0 ? 1.15 : 1 / 1.15;
    const nw = view.w * k;
    if (current && (nw > current.w * 6 && nw > current.h * 6 || nw < 8)) return;
    view = { x: p.x - (p.x - view.x) * k, y: p.y - (p.y - view.y) * k, w: view.w * k, h: view.h * k };
    applyView();
  }, { passive: false });
  let drag = null;
  mat.addEventListener('pointerdown', (e) => {
    if (!view) return;
    drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, s: svgPoint(e).s };
    mat.setPointerCapture(e.pointerId); mat.classList.add('dragging');
  });
  mat.addEventListener('pointermove', (e) => {
    if (!drag) return;
    view.x = drag.vx - (e.clientX - drag.x) * drag.s;
    view.y = drag.vy - (e.clientY - drag.y) * drag.s;
    applyView();
  });
  const end = () => { drag = null; mat.classList.remove('dragging'); };
  mat.addEventListener('pointerup', end);
  mat.addEventListener('pointercancel', end);
  mat.addEventListener('dblclick', fit);
}

// ---------- download ----------
function setupDownloads() {
  for (const b of document.querySelectorAll('.dl')) {
    b.addEventListener('click', () => {
      if (!current) return;
      const dimsTxt = model.params.filter((q) => q.k !== 't').map((q) => params[q.k]).join('x');
      const brinde = model.kind === 'brinde';
      const name = `${brinde ? 'gabarito' : 'faca'}-${model.id}-${dimsTxt}mm`;
      // no gabarito, as camadas levam o nome do que são: área de impressão e guias
      const names = brinde ? BRINDE_NAMES : undefined;
      const spots = brinde ? BRINDE_SPOTS : undefined;
      const { d, w, h } = current;
      if (b.dataset.fmt === 'svg') download(name + '.svg', toSVG(d.items, w, h, 10, names), 'image/svg+xml');
      if (b.dataset.fmt === 'dxf') download(name + '.dxf', toDXF(d.items, w, h, names), 'application/dxf');
      if (b.dataset.fmt === 'pdf') download(name + '.pdf', toPDF(d.items, w, h, 10, model.nome, names, spots), 'application/pdf');
      showAfterDownload(b.dataset.fmt, b.closest('#mobile-bar'));
    });
  }
  $('#reset').addEventListener('click', () => {
    params = defaults(model);
    renderForm();
    update();
  });
}

renderList();
renderForm();
// reabrir com um modelo salvo: a lista vai até ele, a página fica onde está
requestAnimationFrame(revealActiveModel);
setupPanZoom();
setupDownloads();
setupAfterDownload();
setupSheet();
setup3d();
setupArt();
$('#models-toggle').addEventListener('click', () => setModelsOpen(!$('#app').classList.contains('models-open')));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setModelsOpen(false); });
$('#mobile-measures').addEventListener('click', () => {
  $('#step-measures').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  const first = document.querySelector('#params input');
  if (first) first.focus({ preventScroll: true });
});
update();
// a arte escolhida na página inicial chega aplicada
if (startStyle >= 0 && current) {
  demoSkin = startStyle;
  art = { demo: true, canvas: demoCanvas, name: 'Arte de exemplo', pages: 1, mmW: null, mmH: null, url: '' };
  update();
}
