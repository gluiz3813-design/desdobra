// Página pública da caixa em 3D, aberta por um link compartilhado no gerador.
// O endereço traz o modelo, as medidas e a arte de exemplo. Quando traz img=…, a arte enviada
// por quem compartilhou vem de api/arte.js, que a guarda cifrada por 3 dias; a chave vem
// depois do "#" do endereço (#k=…) e só existe no navegador de quem abre o link.
import { check, build } from './models.js';
import { buildFold } from './fold.js';
import { layerPaths } from './export.js';
import { LAYERS } from './geo.js';
import { DEMO_STYLES, paintSkin, measureLabel } from './skins.js';
import { readLink, linkFor } from './link.js';
import { open, KEY_RE } from './cifra.js';
import '@fontsource-variable/instrument-sans/wdth.css';

const $ = (s) => document.querySelector(s);
const MARGIN = 10;
const NS = 'http://www.w3.org/2000/svg';

function message(text) {
  $('#msg').textContent = text;
  $('#msg').hidden = false;
}

// Sem 3D (modelo curvo ou navegador sem WebGL): mostra a faca aberta.
function showFlat(built) {
  const svg = $('#flat');
  const pad = Math.max(built.w, built.h) * 0.06;
  svg.setAttribute('viewBox', `${-pad} ${-pad} ${built.w + 2 * pad} ${built.h + 2 * pad}`);
  const paths = layerPaths(built.d.items);
  for (const L of LAYERS) {
    if (!paths[L]) continue;
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', paths[L]);
    p.setAttribute('class', L);
    svg.appendChild(p);
  }
  svg.hidden = false;
  $('#three').hidden = true;
}

// Busca a arte compartilhada. Devolve um canvas, ou null com o aviso já na tela.
async function sharedArt(id) {
  const key = new URLSearchParams(location.hash.slice(1)).get('k') || '';
  if (!KEY_RE.test(key)) {
    message('Este link chegou cortado e veio sem a chave da arte. A caixa aparece sem ela; peça o link completo a quem enviou.');
    return null;
  }
  try {
    const r = await fetch('/api/arte?id=' + encodeURIComponent(id), { credentials: 'omit' });
    if (r.status === 410 || r.status === 404) {
      message('A arte deste link expirou: os links com arte valem 3 dias. A caixa aparece sem ela. Peça um link novo a quem enviou.');
      return null;
    }
    if (!r.ok) throw new Error('status ' + r.status);
    let plain;
    try {
      plain = await open(await r.arrayBuffer(), key);
    } catch {
      message('A arte deste link não confere com a chave (o link foi alterado ou chegou cortado). A caixa aparece sem ela.');
      return null;
    }
    const bmp = await createImageBitmap(new Blob([plain], { type: 'image/jpeg' }));
    const canvas = document.createElement('canvas');
    canvas.width = bmp.width;
    canvas.height = bmp.height;
    canvas.getContext('2d').drawImage(bmp, 0, 0);
    bmp.close();
    return canvas;
  } catch (err) {
    console.error(err);
    message('Não foi possível carregar a arte deste link agora. A caixa aparece sem ela; tente recarregar a página.');
    return null;
  }
}

// A arte do link: a enviada por quem compartilhou, ou a de exemplo.
async function artFor(link, built, model, params) {
  if (link.img) return sharedArt(link.img);
  const s = DEMO_STYLES[link.style];
  if (!s) return null;
  const canvas = document.createElement('canvas');
  paintSkin(canvas, built, { label: measureLabel(model, params) }, s.paper, 1600, s.art);
  return canvas;
}

async function start() {
  const link = readLink(location.search);
  if (!link) {
    $('#title').textContent = 'Link incompleto';
    message('Este link não traz o modelo da caixa. Peça um novo link a quem enviou, ou crie a sua no gerador.');
    return;
  }
  const { model, params, style } = link;
  $('#open-gerador').href = linkFor('/gerador', model, params, style);
  $('#title').textContent = model.nome;
  document.title = `${model.nome} em 3D | Desdobra, por Dayall`;
  const errs = check(model, params);
  if (errs.length) {
    message('As medidas deste link não formam uma caixa válida. Abra no gerador para corrigir.');
    return;
  }
  const built = build(model, params);
  $('#measures').textContent = `${measureLabel(model, params)} · faca aberta ${Math.round(built.w)} × ${Math.round(built.h)} mm`;

  if (model.forma) { // peças curvas: brindes, cone e travesseiro
    const brinde = model.kind === 'brinde';
    $('#measures').textContent = `${measureLabel(model, params)} · ${brinde ? 'gabarito' : 'faca aberta'} ${Math.round(built.w)} × ${Math.round(built.h)} mm`;
    let viewer;
    try {
      const { createBrindeViewer } = await import('./brinde3d.js');
      viewer = createBrindeViewer($('#three'), MARGIN);
    } catch (err) {
      console.error(err);
      showFlat(built);
      message('Seu navegador não conseguiu abrir a visualização 3D. Este é o gabarito do produto.');
      return;
    }
    viewer.setProduct(model, params, built);
    artFor(link, built, model, params).then((canvas) => { if (canvas) viewer.setArt(canvas); });
    for (const id of ['fold-play', 'fold-range']) $('#' + id).hidden = true;
    document.querySelector('label[for="fold-range"]').hidden = true;
    $('#fold-reset').addEventListener('click', () => viewer.resetCamera());
    $('#foldbar').hidden = false;
    if (brinde) $('#foot-note').textContent = 'Visualização ilustrativa: cores e acabamento variam com o produto e a impressão.';
    return;
  }

  if (model.sem3d) {
    showFlat(built);
    message('Este modelo tem superfícies curvas e ainda não tem montagem 3D. Esta é a faca aberta.');
    return;
  }

  let viewer;
  try {
    const { createViewer } = await import('./view3d.js');
    viewer = createViewer($('#three'), { outside: 0xffffff, inside: 0xd9c7a8, edge: 0x3a3a3a }, MARGIN);
  } catch (err) {
    console.error(err);
    showFlat(built);
    message('Seu navegador não conseguiu abrir a visualização 3D. Esta é a faca aberta da caixa.');
    return;
  }
  if (import.meta.env.DEV) window.__viewer = viewer; // só no desenvolvimento, para testes
  viewer.setModel(buildFold(built.d.items), built.w, built.h, null, { upright: model.pe3d });
  artFor(link, built, model, params).then((canvas) => { if (canvas) viewer.setArt(canvas); });
  $('#foldbar').hidden = false;

  // ---------- montagem ----------
  let k = 0, anim = 0;
  const range = $('#fold-range'), play = $('#fold-play');
  const setFold = (v) => {
    k = Math.max(0, Math.min(1, v));
    range.value = Math.round(k * 100);
    play.textContent = k > 0.99 ? 'Abrir' : 'Montar';
    viewer.setProgress(k);
  };
  const animate = (to) => {
    cancelAnimationFrame(anim);
    const from = k;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setFold(to); return; }
    const t0 = performance.now(), dur = 1800 * Math.abs(to - from);
    const step = (now) => {
      const u = Math.min(1, (now - t0) / dur);
      setFold(from + (to - from) * (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u)));
      if (u < 1) anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  };
  range.addEventListener('input', () => { cancelAnimationFrame(anim); setFold(range.value / 100); });
  play.addEventListener('click', () => animate(k > 0.99 ? 0 : 1));
  $('#fold-reset').addEventListener('click', () => viewer.resetCamera());
  // abre com a faca aberta e monta sozinha, para quem recebeu o link ver a caixa nascer
  setFold(0);
  setTimeout(() => animate(1), 500);
}

start();
