// Gera os arquivos de marca do site em public/: node scripts/gerar-marca.mjs
import fs from 'node:fs';
import { WORDMARK, STACKED, BRAND_RED } from '../src/brand.js';

const logo = (L, fill, pad = 0) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${L.w + 2 * pad}" height="${L.h + 2 * pad}" viewBox="${-pad} ${-pad} ${L.w + 2 * pad} ${L.h + 2 * pad}" role="img" aria-label="Dayall">` +
  L.paths.map((d) => `<path fill-rule="evenodd" fill="${fill}" d="${d}"/>`).join('') + '</svg>\n';

// Símbolo do Desdobra: uma faca de caixa em miniatura, com tampa arredondada,
// abas laterais, aba de cola inclinada e vincos tracejados.
const OUTLINE = 'M17 26V17Q17 12 22 12H32Q37 12 37 17V26L39.5 18H48.5L51 26V50L48.5 57H39.5L37 50H17L10 46V30Z';
const FOLDS = 'M17 26V50M37 26V50M17 26H51M37 50H51';
const symbol = (tile, ink) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64" role="img" aria-label="Desdobra">` +
  `<rect width="64" height="64" rx="14" fill="${tile}"/>` +
  `<path d="${OUTLINE}" fill="none" stroke="${ink}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>` +
  `<path d="${FOLDS}" fill="none" stroke="${ink}" stroke-width="1.7" stroke-linecap="round" stroke-dasharray="2.2 3"/></svg>
`;

fs.mkdirSync('public', { recursive: true });
fs.writeFileSync('public/dayall-branco.svg', logo(WORDMARK, '#ffffff'));
fs.writeFileSync('public/dayall-preto.svg', logo(WORDMARK, '#111111'));
fs.writeFileSync('public/dayall-vermelho.svg', logo(WORDMARK, BRAND_RED));
fs.writeFileSync('public/dayall-empilhada-branco.svg', logo(STACKED, '#ffffff'));
// símbolo, favicon e logos do Desdobra vêm da pasta marca/ (arquivos finais do cliente)
console.log('marca gerada em public/:', fs.readdirSync('public').join(', '));
