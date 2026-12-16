# Manual de identidade da Desdobra

A Desdobra é o gerador gratuito de facas de embalagem e gabaritos de brindes da Dayall. A marca é o próprio nome, com o lado direito do D aberto como uma aba de caixa. Essa aba é o único gesto da identidade: tudo em volta fica neutro, preciso e fácil de ler.

## Nome

- Escreva **Desdobra**, só com a inicial maiúscula. Nunca DESDOBRA nem desdobra.
- Trate no feminino: "a Desdobra", "na Desdobra", "pela Desdobra".
- Ao citar a empresa: **Desdobra, por Dayall**. Use esse texto também como descrição (`alt`) da logo.
- O nome digitado em texto corrido não substitui a logo, e a logo não entra no meio de uma frase.

## Logo

Use sempre os arquivos prontos. Nunca redesenhe, digite com outra fonte ou gere a logo por IA.

| Versão | Arquivo | Quando usar |
| --- | --- | --- |
| Principal | `desdobra-principal.svg` | Fundo branco ou `bg`. É a escolha padrão. |
| Negativa | `desdobra-negativo.svg` | Fundo `ink` ou foto escura. |
| Sobre vermelho | `desdobra-sobre-vermelho.svg` | Fundo `brand`. A aba fica em `ink`. |
| Uma cor, preta | `desdobra-preto.svg` | Carimbo, nota, gravação, impressão em 1 cor. |
| Uma cor, branca | `desdobra-branco.svg` | O mesmo, sobre fundo escuro. |
| Com assinatura | `desdobra-por-dayall-principal.svg` e `desdobra-por-dayall-negativo.svg` | Rodapé, propostas e peças em que a Dayall precisa aparecer. |
| Símbolo | `desdobra-simbolo-*.svg` | Só onde o nome não cabe ou já aparece ao lado. |

- **Área livre:** metade da altura da logo em todos os lados. Nada entra nesse espaço.
- **Tamanho mínimo:** logo com 120 px ou 25 mm de largura. Com assinatura, 200 px ou 45 mm. Símbolo, 16 px ou 5 mm.
- **Proporção:** 7,2 por 1. Com assinatura, 4,6 por 1. Defina só a altura ou só a largura.
- Abaixo do tamanho mínimo, troque a logo pelo símbolo. Muito pequena, a aba pode ser lida como uma letra a mais.

Nunca faça isto com a logo:

- esticar, inclinar, girar ou contornar;
- mudar a cor das letras, ou pintar a aba com outra cor além das versões prontas;
- tirar, mover ou animar a aba separada do D;
- aplicar sombra, degradê ou brilho;
- colocar a versão principal sobre vermelho, foto ou fundo escuro.

## Ícone

O ícone é o símbolo em branco, com a aba vermelha, sobre um quadrado `ink`. Essa versão é a do favicon e do app porque o D e a aba continuam separados em 16 px. As versões sobre vermelho e sobre branco servem para redes sociais e materiais, nunca para o favicon.

## Cores

A identidade é neutra com um vermelho só. O vermelho marca a aba da logo e a ação principal; se tudo fica vermelho, nada se destaca.

| Token | Valor | Uso |
| --- | --- | --- |
| `brand` | #FF0019 | Aba da logo, ícone, blocos grandes. |
| `red` | #E1001A | Botão principal e texto vermelho. |
| `red-hover` | #B80015 | Botão principal com o mouse em cima ou pressionado. |
| `ink` | #0F1112 | Letras da logo, títulos, texto, fundos escuros. |
| `muted` | #545A62 | Texto de apoio. |
| `bg` | #F3F4F5 | Fundo da página. |
| `surface` | #FFFFFF | Cartões, cabeçalho, campos. |
| `line` | #DDE0E4 | Bordas e divisões. |
| `line-strong` | #BFC4CA | Trilho de controles e texto de apoio sobre `ink`. |
| `grid` | #E9ECEF | Malha da prancheta. |
| `vinco` | #1763C2 | Linha de vinco. |
| `serrilha` | #C96A00 | Linha de serrilha. |

- **Os dois vermelhos têm papéis diferentes.** Branco sobre `brand` tem contraste de 3,99 e não serve para texto pequeno. Branco sobre `red` tem 4,98 e passa. Botão e texto usam sempre `red`.
- Proporção de referência numa peça: cerca de 70% de fundo claro, 20% de `ink` e 10% de vermelho.
- Azul e laranja só existem no desenho técnico. Não use como cor de destaque.

Para impressão, parta de C0 M100 Y90 K0 no vermelho e K100 no preto, e aprove em prova. Esses valores são uma sugestão, não uma conversão oficial. A referência Pantone ainda não foi definida: não invente uma.

## Tipografia

Use **Instrument Sans** em tudo. É a fonte que o site já carrega, é variável e tem licença aberta (SIL OFL). Não adicione uma segunda família.

| Estilo | Tamanho e linha | Peso | Uso |
| --- | --- | --- | --- |
| `display` | 44 px, 1,04 | 600 | Título de página e de seção, com espaçamento de -0,028em. |
| `title` | 25 px, 1,2 | 600 | Título de bloco, com espaçamento de -0,012em. |
| `body` | 17 px, 1,55 | 400 | Texto corrido. |
| `lead` | 16 px, 1,55 | 400 | Apoio logo abaixo do título, em `muted`. |
| `nav` | 15 px, 1,55 | 500 | Menu, rodapé e legendas. |
| `button` | 16,5 px, 1 | 600 | Botão principal. |

- Alinhe à esquerda. Centralize só uma chamada curta de fechamento.
- Destaque com peso 600, não com itálico, caixa alta ou cor.
- Nas medidas, use vírgula decimal e espaço antes da unidade: 259,4 × 240,8 mm. O sinal é ×, não a letra x.

## Forma e espaço

- Raios: `radius-sm` 8 px em opções internas, `radius-md` 10 px em botões, `radius-lg` 12 px em cartões de medida e `radius-xl` 16 px em painéis.
- Botão tem canto de 10 px em todas as páginas. Não use botão em formato de pílula.
- A margem lateral da página vai de 16 a 56 px, conforme a tela. O cabeçalho tem 60 px de altura.
- Separe com borda de 1 px em `line` ou com espaço. A sombra é reservada ao botão principal e aos painéis em destaque.

## Linhas do desenho técnico

Estas linhas fazem parte da identidade e têm significado fixo:

- **Corte:** `ink`, contínua.
- **Vinco:** `vinco`, tracejada em 7 por 4.
- **Serrilha:** `serrilha`, pontilhada.

A diferença aparece na cor e também no traço, para funcionar em preto e branco. Na tela, o vermelho nunca representa uma linha da faca: ele marca os pontos que a pessoa pode arrastar.

## A aba como elemento gráfico

Em capas, posts e imagens de compartilhamento, a aba pode aparecer grande, saindo da borda da peça.

- Use uma aba por peça, em `brand`, sempre abrindo para a direita.
- Mantenha o lado esquerdo menor, com cantos arredondados, e o direito maior.
- Deixe a logo e o texto fora dela.

## Voz

Fale como quem trabalha em gráfica e explica sem enrolar.

- Trate por "você", com frases curtas e verbo no começo: "Escolha o modelo", "Ajuste as medidas", "Baixe a faca".
- Use os termos do ofício: faca, vinco, serrilha, medidas internas, faca aberta, peças por folha.
- Em brindes, o arquivo é **gabarito**, nunca faca.
- Diga o número e a unidade em vez de adjetivo: "em escala 1:1" vale mais que "super preciso".
- Avise o limite com clareza: "Faça uma prova em papel antes de produzir a faca de aço."
- Sem emoji, exclamação em série ou promessa que a ferramenta não cumpre.

Frases que já são da marca: "A faca da sua caixa, na medida." e "Grátis, sem cadastro."

## Como aplicar no site

Esta parte é para o agente que vai editar o código de https://desdobra.dayall.com.br. Os nomes e valores atuais foram lidos no site no ar: confirme no código antes de mudar.

### Limites

- Mude só a identidade visual. Não altere cálculo das facas, layout, textos, rotas nem arquivos exportados.
- A arte de exemplo nas caixas em 3D mostra a marca Dayall. Deixe como está.
- Não publique sem aprovação. Entregue uma prévia primeiro.

### 1. Logo

- A logo atual é `/logo-desdobra.svg`, com 220 × 64, e aparece no cabeçalho e no rodapé. A nova tem outra proporção, então ajuste os atributos `width` e `height` junto.
- **Cabeçalho:** `logo/desdobra-principal.svg` com 22 px de altura (158 px de largura). Até 520 px de tela, use 20 px de altura (144 px de largura).
- **Rodapé:** `logo/desdobra-por-dayall-principal.svg` com 200 px de largura.
- Mantenha `alt="Desdobra, por Dayall"` e o link do cabeçalho para a home.
- Salve com nomes novos, como `/logo-desdobra-2.svg`, para ninguém ver a versão antiga guardada no navegador.

### 2. Favicon e ícones

Copie os arquivos de `icones/` para a raiz pública e use no `<head>` de todas as páginas:

```html
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="theme-color" content="#FFFFFF">
```

Se existir ou for criado um manifesto, use `icon-192.png`, `icon-512.png` e `icon-maskable-512.png` (este com `"purpose": "maskable"`).

### 3. Imagem de compartilhamento

Troque `/og.png` por `social/og.png`, que tem o mesmo tamanho (1200 × 630). Use um nome novo e atualize `og:image`, porque WhatsApp e redes sociais guardam a imagem antiga.

### 4. Uma paleta só

A home e o gerador usam hoje paletas diferentes: cinza frio na home, cinza quente no gerador. A oficial é a da home. No gerador, troque:

| Variável no gerador | Hoje | Novo |
| --- | --- | --- |
| `--surface-2` | #e9e6e0 | #e9ecef |
| `--line` | #dcd8d0 | #dde0e4 |
| `--text` | #171717 | #0f1112 |
| `--muted` | #645f58 | #545a62 |
| `--red-dark` | #cf0015 | #b80015 |
| `--bar` | #111111 | #0f1112 |
| `--faca` | #171717 | #0f1112 |
| `--red-btn` | #e00017 | #e1001a |
| `--red-btn-hover` | #b80013 | #b80015 |

`--bg`, `--surface`, `--red`, `--vinco` e `--serrilha` já estão corretas. Se for simples, faça as duas páginas lerem o mesmo `tokens.css`.

Os botões do gerador têm canto de 999 px. Passe para 10 px, como na home.

### 5. Conferência

- Páginas: `/`, `/gerador`, `/3d` e a de erro 404.
- Larguras: 390, 1366 e 1920 px. Em 390 px, a logo e o botão "Abrir o gerador" precisam caber na mesma linha.
- Busque no projeto por `logo-desdobra`, pelas cores antigas da tabela e por qualquer SVG do quadrado vermelho com o D, e troque o que sobrar.
- Confirme que o PDF, o SVG e o DXF de um cartucho 80 × 40 × 120 mm saem iguais aos de antes.
- Entregue imagens da home e do gerador, no computador e no celular, com a lista de arquivos alterados.

## Arquivos do pacote

| Pasta | Conteúdo |
| --- | --- |
| `logo/` | Logo em cinco versões de cor e duas com "por Dayall", em SVG. |
| `simbolo/` | O D com a aba em cinco versões de cor, em SVG. |
| `icones/` | Favicon, ícones de celular e de app, em SVG, PNG e ICO. |
| `social/` | Imagem de compartilhamento (1200 × 630) e foto de perfil (1080 × 1080). |
| `tokens.css` e `tokens.json` | Cores, fontes, raios e medidas para o código. |

As letras da logo já estão convertidas em curvas, então nenhum arquivo depende de fonte instalada.
