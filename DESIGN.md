# Desdobra: sistema visual

Mundo: **bancada de precisão**. A faca é o objeto central e dá para editá-la com a mão. Tudo em volta é instrumento calmo: réguas, cotas, ficha técnica.

Decidido em 2026-11-12. Substitui o visual "rótulo de mercado" (amarelo, letra slab, molduras), que foi publicado e recusado pelo usuário. Não voltar a ele.

## Cores
| Token | Valor | Uso |
|---|---|---|
| `--bg` | #f3f4f5 | fundo da página (cinza-claro frio) |
| `--surface` | #ffffff | folha, cartões, topo, seções de destaque |
| `--ink` | #0f1112 | texto e traço de corte |
| `--muted` | #545a62 | texto secundário (AA sobre bg e surface) |
| `--line` / `--line-strong` | #dde0e4 / #bfc4ca | divisões, réguas |
| `--red` | #e1001a | botão principal com texto branco |
| `--brand` | #ff0019 | puxadores, cursores, estado ativo, barra da dobra |
| `--vinco` | #1763c2 | vinco tracejado (a mesma cor dos arquivos exportados) |

O vermelho é só acento. Não usar creme, degradê nem brilho colorido.

## Letra
Uma família só, **Instrument Sans Variable** (auto-hospedada), com números tabulares em tudo que é medida.
- Títulos: peso 600, entreletra de -0.028em.
- Corpo: 17px.
- A hierarquia vem de tamanho e peso.

## Componentes
- **Folha da faca:**
  - Branca, raio 16px e uma sombra só, com deslocamento e desfoque.
  - Malha de 10 mm.
  - Réguas com o zero no canto da faca.
  - Rodapé com o tamanho aberto e a legenda de corte e vinco.
- **Puxadores:**
  - Pontos vermelhos com borda branca nas bordas do painel da frente: L, P e H.
  - Arrasto com o mouse ou o dedo; setas do teclado (Shift soma 10).
  - Têm `role=slider`.
- **Painéis:** ao passar o mouse ou tocar, o painel acende em azul claro e uma dica escura mostra o nome e a medida.
- **Seletor de modelo:** segmentado, com raio 11px e o item ativo em branco elevado.
- **Campos de medida:** cartão branco com número grande e régua de trilho fino e cursor vermelho.
- **Botões:** raio 10px nas variantes vermelha, escura e neutra. No hover sobem 1px.

## Movimento
- **Abertura:** a faca é traçada como numa plotter (1,5s, ease-out exponencial); depois aparecem os vincos e os puxadores, que pulsam duas vezes.
- **Troca de modelo:** as linhas somem em 160ms e a nova faca é traçada.
- **Ficha técnica:** os números deslizam até o novo valor (420ms).
- **Rolagem:** a caixa dobra em 3D, com uma barra de progresso vermelha.

Tudo desliga com `prefers-reduced-motion`.

## Páginas
- `index.html` + `src/bancada.css`: a bancada completa.
- `404.html` + `src/notfound.css`: mesmas cores e mesmo topo.
- `gerador.html` e `3d.html`:
  - mesma fonte;
  - topo branco com a logo positiva;
  - fundo #f3f4f5.

## Regras
- Não mexer na geometria das facas.
- Nada de rótulo acima de títulos, cartões iguais em grade, texto em degradê, sombra deslocada sem desfoque ou ilustração decorativa.
- Manter o aviso de prova em papel.
