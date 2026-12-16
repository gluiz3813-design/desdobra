// Gera, antes do build, uma página estática por modelo em /modelos/[id] e o sitemap.xml.
// Tudo sai dos dados que já existem em src/models.js (nome, campos, limites, desenho);
// só a explicação de cada modelo é escrita aqui, à mão, para cada página dizer algo próprio.
//   node scripts/paginas-modelos.mjs
import fs from 'node:fs';
import { ALL, byId, defaults, build } from '../src/models.js';
import { TEXTOS2 } from './textos-modelos.mjs';
import { CUT, CREASE, PERF } from '../src/geo.js';
import { itemPath } from '../src/export.js';
import { segLen } from './faca-ref.mjs';

const SITE = 'https://desdobra.dayall.com.br';
const ROOT = new URL('../', import.meta.url);
const OUT = new URL('../modelos/', import.meta.url);

// Textos de cada página. Só entram modelos listados aqui.
const TEXTOS1 = {
  sacola: {
    title: 'Faca de sacola de papel com fole, sob medida | Desdobra',
    description: 'Gere grátis a faca de sacola de papel com fole lateral, dobra de reforço na boca e furos para a alça. Informe largura, fole e altura e baixe em PDF, SVG ou DXF em tamanho real.',
    h1: 'Faca de sacola de papel com fole',
    lead: 'Informe a largura, o fole e a altura da sacola e baixe a faca aberta em tamanho real, com a dobra da boca e os furos da alça já no lugar.',
    secoes: [
      ['Como a faca é montada', [
        'A sacola sai em uma peça só: frente, fole, costas e fole lado a lado, com uma aba de colagem de 20 mm na ponta. Cada fole tem um vinco no meio, que é por onde a lateral dobra para dentro quando a sacola fecha.',
        'Embaixo ficam as abas do fundo, com os vincos em diagonal que formam o fundo quadrado. A profundidade dessas abas acompanha o fole que você informa.',
      ]],
      ['Boca e alça', [
        'Em cima, a dobra da boca vira para dentro e reforça a borda. Os furos da alça atravessam essa dobra: há quatro furos em cada face, dois acima e dois abaixo do vinco, que ficam um sobre o outro depois de dobrar.',
        'A distância entre furos é medida de centro a centro. Se ela passar da largura da face, o gerador aproxima os furos para que fiquem a pelo menos 15 mm de cada lado.',
      ]],
    ],
  },
  cartucho: {
    title: 'Faca de caixa cartucho grátis em PDF, SVG e DXF | Desdobra',
    description: 'Faca de caixa cartucho com tampa e fundo de lingueta em lados opostos. Digite largura, profundidade, altura e espessura do papel e baixe a faca em tamanho real, grátis.',
    h1: 'Faca de caixa cartucho',
    lead: 'A caixa de farmácia e de cosmético: um tubo de quatro faces fechado por uma lingueta em cima e outra embaixo. Digite as medidas internas e baixe a faca em escala 1:1.',
    secoes: [
      ['O que tem na faca', [
        'Quatro faces em sequência com a aba de colagem na lateral. Em cima e embaixo, uma aba com lingueta que entra na caixa e duas abas laterais menores, as orelhas, que ficam por baixo dela.',
        'A lingueta de cima sai da frente e a de baixo sai das costas, em faces opostas. Por isso a caixa abre por cima de um lado e por baixo do outro.',
      ]],
      ['Medidas internas e espessura', [
        'Informe o espaço que o produto ocupa dentro da caixa. A espessura do material entra no cálculo das abas e das folgas, então mude o valor quando trocar de papel.',
        'Para conferir, a ficha do gerador mostra o tamanho aberto e quantos metros de lâmina de faca e de vinco a peça usa.',
      ]],
    ],
  },
  automatico: {
    title: 'Faca de caixa com fundo automático sob medida | Desdobra',
    description: 'Gere a faca de caixa com fundo automático, o fundo colado que se arma sozinho ao abrir a caixa. Informe as medidas internas e baixe grátis em PDF, SVG ou DXF.',
    h1: 'Faca de caixa com fundo automático',
    lead: 'O fundo é colado ainda plano, na produção. Quando a caixa é aberta, ele se arma sozinho e já trava, sem montar aba por aba.',
    secoes: [
      ['Como o fundo trava', [
        'As duas abas maiores do fundo têm uma metade funda e uma rasa. Como elas ficam giradas uma em relação à outra, a parte funda de uma passa por baixo da rasa da outra e o fundo fica preso.',
        'Cada aba maior tem também um vinco em diagonal, que deixa o fundo dobrar junto com a caixa enquanto ela está plana.',
      ]],
      ['Tampa e medidas', [
        'A tampa é de lingueta, a mesma da caixa cartucho. Por isso, com as mesmas medidas, as duas facas têm a mesma largura aberta e mudam só na altura, por causa do fundo.',
        'Use as medidas internas do produto e a espessura do material que vai usar. A ficha do gerador mostra o tamanho aberto e o total de lâmina de faca e de vinco.',
      ]],
    ],
  },
  caneca: {
    title: 'Gabarito de caneca para sublimação, sob medida | Desdobra',
    description: 'Gabarito de caneca de cerâmica para sublimação: informe diâmetro, altura e borda sem impressão e baixe a área de impressão em tamanho real, com as guias da alça. PDF, SVG ou DXF.',
    h1: 'Gabarito de caneca para sublimação',
    lead: 'Meça o diâmetro e a altura da sua caneca e baixe o retângulo exato da arte, com a volta inteira e as guias que marcam onde fica a alça.',
    secoes: [
      ['A volta inteira', [
        'A largura do gabarito é a volta da caneca: o diâmetro multiplicado por π. Com 82 mm de diâmetro, a arte tem cerca de 257,6 mm de largura.',
        'A altura é a da caneca menos a borda sem impressão em cima e embaixo. Se a borda for de 3 mm numa caneca de 95 mm, sobram 89 mm de arte.',
      ]],
      ['Onde fica a alça', [
        'As duas guias perto das pontas marcam a faixa que fica atrás da alça. A emenda da arte cai ali, e o que estiver nessa faixa aparece pouco depois de pronta.',
        'A guia do meio marca o centro da frente, o lado oposto à alça. Deixe textos e logotipos entre as guias das pontas; fundo e cor podem ir até a borda do gabarito.',
      ]],
    ],
  },
};

const TEXTOS = { ...TEXTOS1, ...TEXTOS2 };

const fmt = (n, d = 1) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const LAYERS = [CUT, CREASE, PERF];

function drawing(model, built) {
  const { d, w, h } = built;
  const m = Math.max(w, h) * 0.03;
  const box = d.items.reduce((b, it) => {
    // arcos: pontos ao longo do trecho desenhado (o círculo inteiro deixaria o quadro grande demais)
    const pts = it.k === 'l' ? [[it.x1, it.y1], [it.x2, it.y2]]
      : Array.from({ length: 49 }, (_, i) => { const t = it.a0 + (it.da * i) / 48; return [it.cx + it.r * Math.cos(t), it.cy + it.r * Math.sin(t)]; });
    for (const [x, y] of pts) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); }
    return b;
  }, [Infinity, Infinity, -Infinity, -Infinity]);
  const vb = [box[0] - m, box[1] - m, box[2] - box[0] + 2 * m, box[3] - box[1] + 2 * m].map((v) => +v.toFixed(2)).join(' ');
  const paths = LAYERS.map((L) => {
    const dd = d.items.filter((it) => it.layer === L).map(itemPath).join(' ');
    return dd ? `<path class="${L}" d="${dd}"/>` : '';
  }).join('');
  const brinde = model.kind === 'brinde';
  return `<svg class="modelo-svg" viewBox="${vb}" role="img" aria-label="${esc(`${brinde ? 'Gabarito' : 'Faca aberta'} de ${model.nome.toLowerCase()} no exemplo`)}">${paths}</svg>`;
}

function page(id, others) {
  const model = byId(id), t = TEXTOS[id];
  const p = defaults(model);
  const built = build(model, p);
  const brinde = model.kind === 'brinde';
  const fields = model.params;
  const unit = () => 'mm';
  // as mesmas medidas que o gerador mostra na barra (sem espessura, borda, dobra ou furos)
  const exemplo = ['D', 'D1', 'D2', 'L', 'P', 'H', 'a'].filter((k) => fields.some((q) => q.k === k)).map((k) => fmt(p[k], 0)).join(' × ');
  const q = new URLSearchParams({ modelo: id });
  for (const f of fields) q.set(f.k, String(p[f.k]));
  const href = `/gerador?${q}`;

  const len = { [CUT]: 0, [CREASE]: 0, [PERF]: 0 };
  for (const it of built.d.items) if (it.layer in len) len[it.layer] += segLen(it);
  const ficha = brinde
    ? [['Gabarito', `${fmt(built.w)} × ${fmt(built.h)} mm`], ['Volta completa', `${fmt(Math.PI * p.D)} mm`]]
    : [['Tamanho aberto', `${fmt(built.w)} × ${fmt(built.h)} mm`], ['Lâmina de faca', `${fmt(len[CUT] / 1000, 2)} m`],
      ['Lâmina de vinco', `${fmt(len[CREASE] / 1000, 2)} m`], ...(len[PERF] ? [['Lâmina de serrilha', `${fmt(len[PERF] / 1000, 2)} m`]] : [])];

  const rows = fields.map((f) => `<tr><th scope="row">${esc(f.label)}</th><td>${fmt(f.min, f.step ? 1 : 0)} a ${fmt(f.max, f.step ? 1 : 0)} ${unit(f)}</td><td>${fmt(p[f.k], f.step ? 1 : 0)} ${unit(f)}</td></tr>`).join('');
  const secoes = t.secoes.map(([h, ps]) => `<h2>${esc(h)}</h2>\n${ps.map((x) => `      <p>${esc(x)}</p>`).join('\n')}`).join('\n      ');
  const links = others.filter((o) => o !== id).map((o) => `<li><a href="/modelos/${o}">${esc(byId(o).nome)}</a></li>`).join('');

  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(t.title)}</title>
  <meta name="description" content="${esc(t.description)}">
  <link rel="canonical" href="${SITE}/modelos/${id}">
  <meta name="referrer" content="no-referrer">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Desdobra">
  <meta property="og:title" content="${esc(t.h1)} | Desdobra">
  <meta property="og:description" content="${esc(t.description)}">
  <meta property="og:url" content="${SITE}/modelos/${id}">
  <meta property="og:image" content="${SITE}/og-2.png">
  <meta property="og:locale" content="pt_BR">
  <link rel="icon" href="/favicon-2.ico" sizes="32x32">
  <link rel="icon" href="/favicon-2.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/apple-touch-icon-2.png">
  <meta name="theme-color" content="#FFFFFF">
  <link rel="stylesheet" href="/src/bancada.css">
  <link rel="stylesheet" href="/src/modelo.css">
</head>
<body>
  <header class="top">
    <a class="brand-home" href="/" aria-label="Desdobra, página inicial">
        <img class="brand-logo" src="/logo-desdobra-2.svg" alt="Desdobra, por Dayall" width="158" height="22">
      </a>
    <a class="btn btn-quiet btn-small" href="/gerador">Abrir o gerador</a>
  </header>

  <main class="modelo">
    <nav class="modelo-trilha" aria-label="Você está em"><a href="/">Desdobra</a> <span aria-hidden="true">/</span> ${esc(model.nome)}</nav>
    <h1>${esc(t.h1)}</h1>
    <p class="modelo-lead">${esc(t.lead)}</p>
    <p><a class="btn btn-red" href="${esc(href)}">Abrir no gerador com estas medidas</a></p>

    <figure class="modelo-figura">
      ${drawing(model, built)}
      <figcaption>Exemplo: ${exemplo} mm. ${brinde ? 'Gabarito' : 'Faca aberta'} de ${fmt(built.w)} × ${fmt(built.h)} mm.
        <span class="modelo-legenda"><span class="lg lg-faca">${brinde ? 'Área de impressão' : 'Corte'}</span> <span class="lg lg-vinco">${brinde ? 'Guias' : 'Vinco'}</span></span></figcaption>
    </figure>

    <div class="modelo-texto">
      ${secoes}

      <h2>Medidas que você informa</h2>
      <table class="modelo-campos">
        <thead><tr><th scope="col">Campo</th><th scope="col">Aceita</th><th scope="col">No exemplo</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>

      <h2>No exemplo</h2>
      <dl class="modelo-ficha">${ficha.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
      <p>O arquivo sai em escala 1:1, com ${brinde ? 'a área de impressão e as guias' : 'corte e vinco'} em camadas separadas, em PDF, SVG ou DXF. ${brinde ? 'Confira as medidas no seu produto antes de imprimir.' : 'Faça uma prova em papel antes de produzir a faca de aço.'}</p>
      <p><a class="btn btn-red" href="${esc(href)}">${brinde ? 'Gerar o gabarito' : 'Gerar a faca'} com as minhas medidas</a></p>

      <h2>Outros modelos</h2>
      <ul class="modelo-outros">${links}<li><a href="/gerador">Todos os modelos no gerador</a></li></ul>
    </div>
  </main>

  <footer class="modelo-rodape">
    <p>Ferramenta gratuita da <a href="https://www.dayall.com.br" rel="noopener">Dayall</a>. <a href="/privacidade">Privacidade</a></p>
  </footer>
  <script type="module" src="/src/notfound.js"></script>
</body>
</html>
`;
}

const ids = ALL.map((m) => m.id).filter((id) => TEXTOS[id]); // na ordem da lista do gerador
const semTexto = ALL.filter((m) => !TEXTOS[m.id]).map((m) => m.id);
if (semTexto.length) console.warn('Sem página:', semTexto.join(', '));
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (f.endsWith('.html') && !ids.includes(f.slice(0, -5))) fs.unlinkSync(new URL(f, OUT));
for (const id of ids) fs.writeFileSync(new URL(`${id}.html`, OUT), page(id, ids));

// links de texto na home, no HTML inicial (sem depender do JavaScript)
const HOME = new URL('index.html', ROOT);
const home = fs.readFileSync(HOME, 'utf8');
const nl = home.includes('\r\n') ? '\r\n' : '\n';
const lista = `<ul>${ids.map((id) => `<li><a href="/modelos/${id}">${esc(byId(id).nome)}</a></li>`).join('')}</ul>`;
const novo = home.replace(/(<!-- modelos:inicio[^>]*-->)[\s\S]*?(\s*<!-- modelos:fim -->)/, (_, a, b) => `${a}${nl}        ${lista}${b}`);
if (novo === home && !home.includes(lista)) throw new Error('index.html sem o bloco <!-- modelos:inicio -->');
fs.writeFileSync(HOME, novo);

const urls = ['/', '/gerador', '/privacidade', ...ids.map((id) => `/modelos/${id}`)];
fs.writeFileSync(new URL('public/sitemap.xml', ROOT), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${SITE}${u}</loc></url>`).join('\n')}
</urlset>
`);
console.log(`${ids.length} páginas de modelo e sitemap com ${urls.length} endereços`);
