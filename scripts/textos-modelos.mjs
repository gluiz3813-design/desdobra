// Textos das páginas de modelo (/modelos/[id]) dos modelos além dos quatro primeiros.
// Cada frase técnica foi conferida no desenho do modelo, em src/models.js e src/brindes.js.
// Sem tolerância, gramatura ou promessa que o gerador não calcule.

const reto = (produto, frase, dica) => ({
  secoes: [
    ['Do tamanho do corpo', [
      `A largura do gabarito é a volta ${produto}: o diâmetro multiplicado por π. A altura é a da área que recebe a arte, medida no próprio produto.`,
      frase,
    ]],
    ['A guia do meio', [
      'A linha tracejada no meio marca o centro da frente. Use-a para alinhar o logotipo ou o texto principal.',
      dica,
    ]],
  ],
});

export const TEXTOS2 = {
  manual: {
    title: 'Faca de caixa com fundo 1-2-3, sem cola no fundo | Desdobra',
    description: 'Faca de caixa com fundo manual 1-2-3: o fundo é montado à mão, sem cola, e a tampa é de lingueta. Informe as medidas internas e baixe em PDF, SVG ou DXF.',
    h1: 'Faca de caixa com fundo manual 1-2-3',
    lead: 'Uma caixa que se fecha embaixo sem cola nenhuma: as abas do fundo entram uma na outra em três passos. Em cima, a tampa é de lingueta.',
    secoes: [
      ['Os três passos do fundo', [
        'Primeiro dobra a aba das costas, que tem um recorte. Depois as duas abas laterais, em forma de gancho. Por último a aba da frente, cuja lingueta entra no recorte da primeira e trava o fundo.',
        'A lingueta é 4,7 mm mais estreita que o recorte, a mesma folga de uma faca de produção que usamos como referência.',
      ]],
      ['Comparando com o cartucho', [
        'Com as mesmas medidas, a largura aberta é igual à da caixa cartucho; só muda a altura, por causa do fundo.',
        'A tampa é a mesma lingueta do cartucho. Informe as medidas internas e a espessura do material que vai usar.',
      ]],
    ],
  },
  'display-manual': {
    title: 'Faca de display expositor de balcão, fundo manual | Desdobra',
    description: 'Faca de display expositor: a frente destaca pela serrilha e a tampa vira testeira. Informe largura, profundidade, altura e altura da frente e baixe grátis.',
    h1: 'Faca de display expositor com fundo manual',
    lead: 'A caixa chega fechada ao ponto de venda. Basta destacar a frente pela serrilha para ela virar um expositor de balcão, com a tampa em pé servindo de testeira.',
    secoes: [
      ['A serrilha', [
        'A serrilha desce em diagonal pelas duas laterais, do alto da quina até a altura da frente que você informa, e atravessa a frente nessa altura. Ao rasgar por ela, a parte de cima sai e o produto fica à mostra.',
        'Na faca, a serrilha vem numa camada própria, separada do corte e do vinco.',
      ]],
      ['Medidas', [
        'Além de largura, profundidade e altura internas, informe a altura da frente: é quanto da parede da frente fica depois de destacar.',
        'O fundo é o manual 1-2-3, montado à mão e sem cola.',
      ]],
    ],
  },
  'display-automatico': {
    title: 'Faca de display expositor com fundo automático | Desdobra',
    description: 'Display expositor com fundo automático colado: a caixa se arma ao abrir e a frente destaca pela serrilha. Gere a faca nas suas medidas, em PDF, SVG ou DXF.',
    h1: 'Faca de display expositor com fundo automático',
    lead: 'O mesmo expositor de balcão, agora com o fundo que se arma sozinho. Para quem vai montar muitas peças.',
    secoes: [
      ['Fundo pronto', [
        'O fundo é colado ainda plano. Ao abrir a caixa, as abas grandes se encaixam e travam, sem montagem manual.',
        'Com as mesmas medidas, esta faca fica um pouco mais baixa que a do display de fundo manual: no exemplo, 259,9 mm contra 267,3 mm de altura aberta.',
      ]],
      ['Frente e testeira', [
        'A serrilha desce em diagonal pelas laterais e atravessa a frente na altura informada. Depois de destacada a frente, a tampa vira a testeira do display.',
        'Use as medidas internas do produto e a espessura do papel que vai usar.',
      ]],
    ],
  },
  transporte: {
    title: 'Faca de caixa para e-commerce, sem cola | Desdobra',
    description: 'Faca de caixa para transporte e e-commerce: uma peça, sem cola, com tampa articulada e paredes laterais duplas travadas por dentes. Gere nas suas medidas, grátis.',
    h1: 'Faca de caixa para transporte e e-commerce',
    lead: 'A caixa de envio que se monta só com dobras: uma peça, sem cola, com a tampa presa na parede de trás.',
    secoes: [
      ['Como ela trava', [
        'As paredes laterais são duplas. Ao dobrar a parte de dentro para baixo, dois dentes entram em rasgos da base e prendem a parede.',
        'A parede da frente tem orelhas nas pontas, que dobram para dentro, junto das laterais.',
      ]],
      ['Tampa', [
        'A tampa sai da parede de trás e tem abas laterais e uma aba na frente, que entra na caixa ao fechar.',
        'O exemplo usa 1,5 mm de espessura. Troque pelo material que você vai usar: as folgas das dobras acompanham a espessura.',
      ]],
    ],
  },
  moldura: {
    title: 'Faca de caixa com tampa e moldura, sem cola | Desdobra',
    description: 'Caixa moldura com tampa: base de parede dupla com moldura e tampa que cobre a caixa inteira. Duas peças, sem cola. Baixe a faca nas suas medidas.',
    h1: 'Faca de caixa moldura com tampa',
    lead: 'Caixa de presente rígida no visual, feita de papel dobrado: a base tem parede dupla e uma moldura em volta, e a tampa cobre a caixa inteira.',
    secoes: [
      ['Duas peças', [
        'A faca traz a base e a tampa lado a lado. As duas são bandejas de parede dupla: a parede dobra sobre si mesma e a ponta prende na base, sem cola.',
        'Duas paredes de cada bandeja têm orelhas nas pontas, que ficam escondidas dentro das paredes duplas.',
      ]],
      ['A moldura', [
        'A largura da moldura é a faixa de cima da parede dupla, vista de fora. Vai de 4 a 40 mm.',
        'As medidas que você informa são as internas da base. A tampa é calculada para cobrir a base por fora.',
      ]],
    ],
  },
  'tampa-simples': {
    title: 'Faca de caixa tampa e fundo, parede simples | Desdobra',
    description: 'Faca de caixa tampa e fundo de parede simples, com abas de cola nos cantos. Duas peças: base e tampa. Informe as medidas e a altura da tampa e baixe grátis.',
    h1: 'Faca de caixa tampa e fundo, parede simples',
    lead: 'A caixa clássica de duas peças: um fundo e uma tampa que encaixa por cima, cada um com paredes simples e abas de cola nos cantos.',
    secoes: [
      ['Fundo e tampa', [
        'Na faca, o fundo e a tampa saem separados. Em cada peça, duas paredes têm abas nas pontas, que são coladas nas paredes vizinhas.',
        'A altura da tampa é independente da altura do fundo: uma tampa baixa deixa parte da caixa à mostra, uma tampa da mesma altura cobre tudo.',
      ]],
      ['Medidas', [
        'Informe a largura, a profundidade e a altura internas do fundo. A tampa é calculada para entrar por fora do fundo.',
        'No exemplo de 150 × 100 × 50 mm, com tampa de 25 mm, as duas peças somam 470 × 201 mm abertas.',
      ]],
    ],
  },
  'alca-automatico': {
    title: 'Faca de caixa com alça e fundo automático | Desdobra',
    description: 'Faca de caixa com alça de mão e furo oval que trava nas abas laterais, com fundo automático colado. Escolha a altura da alça e baixe em PDF, SVG ou DXF.',
    h1: 'Faca de caixa com alça e fundo automático',
    lead: 'Caixa para levar na mão, como as de presente e de delivery: a alça sobe das faces maiores e o fundo se arma sozinho.',
    secoes: [
      ['A alça', [
        'As duas faces maiores sobem e formam a alça, com um furo oval para a mão. As abas laterais do topo travam a alça fechada.',
        'A altura da alça vai de 65 a 150 mm.',
      ]],
      ['Fundo e medidas', [
        'O fundo é automático: colado plano, ele se arma ao abrir a caixa.',
        'O gerador aceita a partir de 180 mm de largura e 80 mm de profundidade.',
      ]],
    ],
  },
  'alca-manual': {
    title: 'Faca de caixa com alça e fundo 1-2-3 | Desdobra',
    description: 'Caixa com alça de mão e fundo de encaixe 1-2-3, montado sem cola. Informe largura, profundidade, altura e altura da alça e gere a faca em tamanho real.',
    h1: 'Faca de caixa com alça e fundo manual',
    lead: 'A mesma caixa com alça, com o fundo montado à mão em três passos, sem cola.',
    secoes: [
      ['Fundo sem cola', [
        'O fundo é o 1-2-3: aba das costas com recorte, abas laterais em gancho e aba da frente com a lingueta que trava no recorte.',
        'Sem cola no fundo, a caixa pode ser entregue plana e montada na hora.',
      ]],
      ['A alça', [
        'As faces maiores sobem e formam a alça com furo oval, travada pelas abas laterais. A altura da alça vai de 65 a 150 mm.',
        'Com as mesmas medidas, esta faca tem a mesma largura da versão com fundo automático e é um pouco mais alta: 387,4 mm contra 360,5 mm no exemplo.',
      ]],
    ],
  },
  maleta: {
    title: 'Faca de caixa maleta com alça, sem cola no fundo | Desdobra',
    description: 'Faca de caixa maleta: as alças sobem das duas faces maiores e travam nas abas triangulares das laterais. Fundo 1-2-3 sem cola. Gere nas suas medidas.',
    h1: 'Faca de caixa maleta com alça',
    lead: 'Uma caixa grande de carregar, para kits e presentes: as alças sobem das faces maiores e se encontram no alto.',
    secoes: [
      ['Alças e travas', [
        'Cada face maior termina numa alça. Ao fechar, as duas se encontram e as abas triangulares das laterais travam o conjunto.',
        'A altura da alça vai de 65 a 150 mm.',
      ]],
      ['Para material mais grosso', [
        'O exemplo usa 2 mm de espessura, e o mínimo aceito é 0,5 mm. As folgas das abas acompanham a espessura que você informa.',
        'O fundo é o 1-2-3, montado à mão e sem cola. A faca aberta é grande: no exemplo, 501,4 × 854,8 mm, então confira o tamanho da folha no encaixe.',
      ]],
    ],
  },
  gaveta: {
    title: 'Faca de caixa gaveta com luva | Desdobra',
    description: 'Faca de caixa gaveta: gaveta de parede dupla, sem cola, e luva colada, as duas peças na mesma faca. Informe largura, comprimento e altura e baixe grátis.',
    h1: 'Faca de caixa gaveta',
    lead: 'A caixa que abre deslizando: uma gaveta de parede dupla corre dentro de uma luva, que é um tubo aberto nas duas pontas.',
    secoes: [
      ['Gaveta e luva', [
        'As duas peças vêm na mesma faca. A gaveta é montada só com dobras: as paredes são duplas e a ponta de dentro prende na base.',
        'A luva é colada na lateral e tem uma meia-lua em cada boca, para puxar a gaveta com o dedo.',
      ]],
      ['Medidas', [
        'Largura, comprimento e altura são as medidas internas da gaveta. A luva é calculada a partir delas, com a espessura do material.',
        'No exemplo de 100 × 140 × 35 mm, as duas peças somam 589,8 × 316 mm abertas.',
      ]],
    ],
  },
  triangular: {
    title: 'Faca de caixa triangular para fatia de pizza ou torta | Desdobra',
    description: 'Faca de caixa triangular para fatia de pizza, torta ou bolo: uma peça, tampa presa e frente com lingueta. Informe largura da frente, comprimento e altura.',
    h1: 'Faca de caixa triangular',
    lead: 'A embalagem de fatia: base em triângulo, tampa presa e a frente larga fechando com lingueta.',
    secoes: [
      ['Como fecha', [
        'Uma das paredes compridas leva a tampa presa na aresta de cima. A outra tem uma aba que prende a tampa.',
        'A frente, o lado largo do triângulo, fecha com uma lingueta, como a tampa de uma caixa cartucho. As pontas têm orelhas que ficam por dentro.',
      ]],
      ['Medidas', [
        'A largura da frente é o lado largo do triângulo. O comprimento vai da frente até a ponta.',
        'No exemplo, uma fatia de 120 mm de frente e 170 mm de comprimento, com 45 mm de altura, dá uma faca de 250,9 × 311,9 mm.',
      ]],
    ],
  },
  piramide: {
    title: 'Faca de caixa pirâmide, sem cola | Desdobra',
    description: 'Faca de caixa pirâmide: base quadrada e quatro faces que se fecham no topo com uma fita pelos furos. Sem cola. Informe o lado da base e a altura.',
    h1: 'Faca de caixa pirâmide',
    lead: 'Uma caixa de presente em forma de pirâmide, fechada com fita: as quatro faces sobem da base e se encontram na ponta.',
    secoes: [
      ['Montagem', [
        'A faca é uma cruz: a base quadrada no meio e um triângulo em cada lado. Cada triângulo tem um furo de 5 mm perto da ponta.',
        'Passe uma fita pelos quatro furos e dê o laço. Não leva cola.',
      ]],
      ['Medidas', [
        'Informe o lado da base e a altura da pirâmide pronta. O gerador calcula a inclinação exata das faces a partir dessas duas medidas.',
        'No exemplo, base de 90 mm e altura de 110 mm dão uma faca quadrada de 320,4 mm de lado.',
      ]],
    ],
  },
  poligonal: {
    title: 'Faca de caixa hexagonal ou octogonal | Desdobra',
    description: 'Faca de caixa poligonal de 6 ou 8 lados, com fundo colado e tampa de lingueta. Informe o número de lados, a largura de cada lado e a altura e baixe grátis.',
    h1: 'Faca de caixa hexagonal ou octogonal',
    lead: 'Um prisma de 6 ou 8 lados, para doces, velas e presentes. O fundo é colado e a tampa fecha com lingueta.',
    secoes: [
      ['Fundo e tampa', [
        'O fundo é um polígono inteiro preso a uma das faces. Nas outras faces há abas de cola, que seguram o fundo por baixo.',
        'A tampa também é um polígono, com uma lingueta no lado oposto à dobra, que entra na caixa para fechar.',
      ]],
      ['Medidas', [
        'Escolha 6 ou 8 lados e informe a largura de cada lado e a altura. Todos os lados têm a mesma largura.',
        'No exemplo, um hexágono de 40 mm de lado e 100 mm de altura dá uma faca de 260 × 250,7 mm.',
      ]],
    ],
  },
  travesseiro: {
    title: 'Faca de caixa travesseiro (pillow box) | Desdobra',
    description: 'Faca de caixa travesseiro: duas faces com pontas curvas que se fecham por pressão e uma aba de cola na lateral. Informe largura, comprimento e altura da curva.',
    h1: 'Faca de caixa travesseiro',
    lead: 'A caixa em forma de almofada, para bijuterias, cartões e lembrancinhas. As pontas curvas se fecham apertando com os dedos.',
    secoes: [
      ['Vincos curvos', [
        'Em cada ponta há um vinco em arco. Ao empurrar as abas para dentro, elas dobram pela curva e a caixa fecha por pressão, sem cola nas pontas.',
        'A lateral leva uma aba de cola que forma o tubo.',
      ]],
      ['A altura da curva', [
        'Quanto maior a altura da curva, mais estufada fica a caixa. O gerador aceita até 45% da largura.',
        'No exemplo, 90 mm de largura, 150 mm de comprimento e 18 mm de curva dão uma faca de 193,5 × 186 mm.',
      ]],
    ],
  },
  envelope: {
    title: 'Faca de envelope tipo carteira sob medida | Desdobra',
    description: 'Faca de envelope tipo carteira: fundo e laterais colados e aba de fechar no topo. Informe a largura e a altura do que vai dentro e baixe em PDF, SVG ou DXF.',
    h1: 'Faca de envelope tipo carteira',
    lead: 'Envelope para convite, cartão ou certificado, do tamanho exato do que vai dentro.',
    secoes: [
      ['Abas', [
        'O fundo e as laterais são colados, formando o bolso. A aba de cima fica livre, para fechar.',
        'A aba de baixo ocupa cerca de 72% da altura e a de cima cerca de 40%.',
      ]],
      ['Medidas', [
        'Informe a largura e a altura do cartão. O gerador soma 1 mm em cada medida para o cartão entrar.',
        'O exemplo, de 162 × 114 mm, é o tamanho C6, que recebe uma folha A4 dobrada em quatro.',
      ]],
    ],
  },
  cone: {
    title: 'Planificação de tronco de cone para copo, vaso ou cúpula | Desdobra',
    description: 'Gere a planificação de um tronco de cone: informe o diâmetro maior, o diâmetro menor e a altura. Serve para copo de papel, vaso, cúpula e porta-objetos.',
    h1: 'Planificação de tronco de cone',
    lead: 'A parede de um copo de papel, de um vaso ou de uma cúpula de luminária: um arco calculado a partir dos dois diâmetros e da altura.',
    secoes: [
      ['O arco', [
        'Um tronco de cone aberto vira um pedaço de coroa circular. O gerador calcula os dois raios e o ângulo do arco para que, enrolado, ele tenha exatamente os diâmetros informados.',
        'Com o diâmetro menor igual a zero, sai um cone inteiro, com ponta.',
      ]],
      ['Aba de cola', [
        'Numa das pontas do arco fica a aba de cola, com largura de 4 a 30 mm. Ela é recuada nas extremidades para não aparecer na borda.',
        'Se o cone for raso demais, o arco chega perto de uma volta inteira e não cabe numa peça só. Nesse caso o gerador pede uma altura maior.',
      ]],
    ],
  },
  squeeze: {
    title: 'Gabarito de squeeze de alumínio para sublimação | Desdobra',
    description: 'Gabarito de squeeze de alumínio: informe o diâmetro e a altura da área de impressão e baixe o retângulo da arte em tamanho real, em PDF, SVG ou DXF.',
    h1: 'Gabarito de squeeze de alumínio',
    lead: 'O retângulo da arte do squeeze, do tamanho exato do corpo reto, entre o fundo e o ombro.',
    ...reto('do squeeze', 'Meça só o corpo reto: o ombro que afina para o bico e o fundo arredondado ficam de fora. No exemplo, 66 mm de diâmetro dão 207,3 mm de volta.', 'Meça a altura do fundo até onde o ombro começa a afinar; no exemplo, são 150 mm. A emenda da arte fica nas pontas, do lado de trás.'),
  },
  garrafa: {
    title: 'Gabarito de garrafa térmica para personalizar | Desdobra',
    description: 'Gabarito de garrafa térmica de inox: informe o diâmetro e a altura do corpo reto e baixe a área de impressão em tamanho real, com a guia do centro.',
    h1: 'Gabarito de garrafa térmica',
    lead: 'A área de impressão da garrafa térmica, no tamanho do corpo reto, para montar a arte sem esticar nem cortar.',
    ...reto('da garrafa', 'A tampa de rosca não entra. No exemplo, uma garrafa de 72 mm de diâmetro tem 226,2 mm de volta e 180 mm de área de impressão.', 'Se a garrafa tiver frisos ou anéis no corpo, meça só a parte lisa. A emenda da arte fica nas pontas, atrás.'),
  },
  'copo-termico': {
    title: 'Gabarito de copo térmico com tampa | Desdobra',
    description: 'Gabarito de copo térmico de inox com tampa e canudo: informe o diâmetro e a altura do corpo e baixe a área de impressão em PDF, SVG ou DXF.',
    h1: 'Gabarito de copo térmico',
    lead: 'A arte do copo térmico de inox no tamanho exato do corpo, sem contar a tampa.',
    ...reto('do copo', 'A tampa e o canudo ficam de fora; meça só o corpo do copo. No exemplo, 75 mm de diâmetro dão 235,6 mm de volta.', 'Para a arte dar a volta inteira, deixe a emenda nas pontas do gabarito, que ficam do lado de trás do copo.'),
  },
  'long-drink': {
    title: 'Gabarito de copo long drink | Desdobra',
    description: 'Gabarito de copo long drink reto, de acrílico ou de vidro: informe o diâmetro e a altura da área de impressão e baixe o gabarito em tamanho real.',
    h1: 'Gabarito de copo long drink',
    lead: 'Para copo reto, de acrílico ou de vidro. Se o copo afina no fundo, use o gabarito de copo cônico.',
    ...reto('do copo', 'Confira se o copo é mesmo reto, medindo o diâmetro em cima e embaixo. No exemplo, 60 mm de diâmetro dão 188,5 mm de volta.', 'Em copo transparente, a arte aparece também pelo lado oposto. Leve isso em conta ao posicionar textos perto das pontas.'),
  },
  'copo-conico': {
    title: 'Gabarito de copo cônico para sublimação | Desdobra',
    description: 'Gabarito de copo cônico: a arte de copo que afina para o fundo é um arco, não um retângulo. Informe os diâmetros da boca e do fundo e a altura e baixe grátis.',
    h1: 'Gabarito de copo cônico',
    lead: 'Copo que afina para o fundo pede arte em arco. Com um retângulo, o desenho fica torto depois de aplicado.',
    secoes: [
      ['Por que é um arco', [
        'Um copo cônico aberto vira um pedaço de coroa circular. O gerador calcula os dois raios e o ângulo do arco a partir dos diâmetros da boca e do fundo e da altura.',
        'Monte a arte por cima do gabarito no seu programa, sem mudar o tamanho da página.',
      ]],
      ['Medidas', [
        'Meça o diâmetro da boca, o do fundo e a altura da área de impressão. O fundo precisa ter pelo menos 2 mm a menos que a boca.',
        'No exemplo, 90 mm na boca, 64 mm no fundo e 105 mm de altura: a volta é de 282,7 mm na boca e 201,1 mm no fundo.',
      ]],
    ],
  },
  lata: {
    title: 'Gabarito de latinha de alumínio | Desdobra',
    description: 'Gabarito de latinha de alumínio tipo refrigerante: informe o diâmetro e a altura do corpo reto e baixe a área de impressão em tamanho real.',
    h1: 'Gabarito de latinha',
    lead: 'A área de impressão da lata tipo refrigerante, só no corpo reto.',
    ...reto('da lata', 'As partes que afinam em cima e embaixo ficam de fora. No exemplo, 66 mm de diâmetro dão 207,3 mm de volta e 100 mm de altura.', 'A lata do exemplo tem o mesmo diâmetro do squeeze do exemplo, 66 mm, mas a área de impressão é mais baixa: 100 mm.'),
  },
};
