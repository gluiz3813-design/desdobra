# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Designers e agências** (principal): criam a arte de embalagens e precisam da faca certa, em escala, para montar o arquivo e conferir a arte na caixa antes de mandar para a gráfica.
- **Pequenas marcas** (principal): donos de negócio que querem a própria embalagem e muitas vezes ainda não sabem o que é uma faca; precisam entender o processo e chegar a um arquivo que a gráfica aceite.
- Gráficas e clientes da Dayall usam também, mas não são o foco da página inicial (confirmado pelo usuário em 2026-11-12).

## Product Purpose

Desdobra é um gerador gratuito de facas (dielines) para embalagens, da Dayall. A pessoa escolhe um dos 19 modelos, digita as medidas e baixa a faca em PDF, SVG ou DXF em escala real, vê a caixa montada em 3D com a própria arte e pode compartilhar o 3D por link. Sucesso: a pessoa sai com um arquivo de faca correto e confiança para produzir; a Dayall ganha contato para arte e produção.

## Positioning

Ferramenta brasileira, em português, gratuita e sem cadastro, feita por uma agência que produz embalagens de verdade (Dayall). Os arquivos são gerados no navegador: nada é enviado a servidor. A faca da maleta foi reproduzida de uma faca real de cliente.

## Operating Context

- Uso no computador para montar arquivos (designers) e no celular para conhecer e testar (pequenas marcas).
- Arquivos saem para Illustrator, CorelDRAW, CAD de faca e gráficas.
- Fluxo: landing → gerador (modelo, medidas, arte, download) → página pública do 3D compartilhado.

## Capabilities and Constraints

- 19 modelos paramétricos (cartuchos, displays, sacola, transporte, tampa, alça, gaveta, triangular, pirâmide, poligonal, travesseiro, envelope, cone, maleta). Geometria validada por script (107 casos); não deve mudar em trabalhos de design.
- Exporta PDF (camadas), SVG e DXF R12 1:1; camadas faca, vinco, serrilha.
- 3D com three.js; modelos curvos (cone) sem 3D.
- Arte do usuário (PDF/PNG/JPG) fica só no navegador e não vai no link compartilhado.
- Site estático Vite (index, gerador, 3d, 404), CSP rígida (só recursos do próprio site), publicado na Vercel em desdobra.dayall.com.br.

## Brand Commitments

- Nome Desdobra, "por Dayall". Logo: símbolo "D" de dois painéis unidos por um vinco tracejado, em quadrado vermelho arredondado (arquivos em `marca/`).
- Vermelho Dayall #ff0019, preto, creme; fontes Space Grotesk e DM Sans (auto-hospedadas).
- Tom pt-BR direto, sem promessas de números. Manter o aviso "faça uma prova em papel antes de produzir a faca de aço".
- O usuário acha que o site atual tem "cara de IA": visual genérico, textos com cara de marketing pronto, estrutura de página previsível e caixas/animações que não parecem papel de verdade (2026-11-12).

## Evidence on Hand

- Contatos reais: WhatsApp da Dayall (wa.me/5511950272722), dayall.com.br, pdfall.dayall.com.br.
- Faca real da maleta (cliente) usada como referência; logos Dayall em `public/`.
- Não há depoimentos, números de uso, clientes citáveis nem fotos de produção: não inventar.

## Product Principles

1. A faca certa vem antes de tudo: nada no design pode sugerir precisão que o arquivo não tem.
2. Mostrar o objeto real (faca, vinco, papel dobrado) em vez de falar sobre ele.
3. Simples para quem nunca viu uma faca, completo para quem monta arquivo todo dia.
4. Gratuito e privado de verdade: sem cadastro, arquivos não saem do computador.

## Accessibility & Inclusion

Contraste AA, foco visível, respeito a prefers-reduced-motion, uso em 390 px sem rolagem lateral.
