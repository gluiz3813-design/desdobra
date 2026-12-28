# Desdobra: gerador de facas de corte

Ferramenta web que gera a **faca de corte** (planificação) de caixas e embalagens a partir das medidas, pronta para exportar e mandar para produção.

**No ar:** https://desdobra.dayall.com.br · Produto da **Dayall** (© 2026)

## O que faz
- Modelos de caixas e embalagens parametrizados: você digita as medidas e a faca é recalculada na hora.
- Prévia 2D da planificação e prévia 3D da dobra.
- Exporta o arquivo para corte e impressão.

## Tecnologias
JavaScript (ES modules) · Vite · pdf.js · Vercel (hospedagem e Blob)

## Rodar localmente
```bash
npm install
npm run dev
```

## Estrutura
- `src/`: geometria (`geo.js`, `fold.js`), exportação (`export.js`) e interface.
- `modelos/`: definições dos modelos de embalagem.
- `scripts/`: geração das páginas de modelos no build.
