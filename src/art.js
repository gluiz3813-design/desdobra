// Lê a arte enviada (PDF ou imagem) e devolve um canvas para o desenho 2D e a caixa 3D.
// O arquivo fica no navegador; só uma cópia em JPEG sai, se a pessoa compartilhar o 3D (main.js).
const MAX_SIDE = 3000;
const PT_TO_MM = 25.4 / 72;
const MAX_BYTES = 60 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 120e6;
const TIMEOUT_MS = 45000;

// Erro com mensagem pronta para mostrar na tela.
export class ArtError extends Error {}

const withTimeout = (promise, onTimeout) => new Promise((resolve, reject) => {
  const id = setTimeout(() => { onTimeout?.(); reject(new ArtError('A leitura demorou demais. Exporte a arte num arquivo mais leve.')); }, TIMEOUT_MS);
  promise.then((v) => { clearTimeout(id); resolve(v); }, (e) => { clearTimeout(id); reject(e); });
});

// Confere o tipo pelo conteúdo do arquivo, não pelo nome.
async function sniff(file) {
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const s = String.fromCharCode(...b);
  if (s.startsWith('%PDF-')) return 'pdf';
  if (b[0] === 0x89 && s.slice(1, 4) === 'PNG') return 'image';
  if (b[0] === 0xff && b[1] === 0xd8) return 'image';
  if (s.startsWith('RIFF') && s.slice(8, 12) === 'WEBP') return 'image';
  return null;
}

async function fromPDF(file) {
  const pdfjs = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  // Sem execução de script do PDF, sem formulários XFA e sem buscar nada fora do arquivo.
  const task = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    isEvalSupported: false, enableXfa: false, disableAutoFetch: true, disableStream: true, stopAtErrors: false,
  });
  try {
    return await withTimeout(renderFirstPage(task), () => task.destroy());
  } catch (err) {
    task.destroy();
    if (err && err.name === 'PasswordException') throw new ArtError('Este PDF tem senha. Exporte a arte de novo sem proteção por senha.');
    if (err && err.name === 'InvalidPDFException') throw new ArtError('Este PDF está danificado ou incompleto. Exporte a arte de novo.');
    throw err;
  }
}

async function renderFirstPage(task) {
  const doc = await task.promise;
  const page = await doc.getPage(1);
  const base = page.getViewport({ scale: 1 });
  const scale = Math.min(MAX_SIDE / Math.max(base.width, base.height), 4);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // intent 'print' desenha sem esperar quadros de animação, então funciona com a aba em segundo plano
  await page.render({ canvas, canvasContext: ctx, viewport, intent: 'print' }).promise;
  const pages = doc.numPages;
  task.destroy();
  return { canvas, mmW: base.width * PT_TO_MM, mmH: base.height * PT_TO_MM, pages };
}

async function fromImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const w = img.naturalWidth, h = img.naturalHeight;
    if (!w || !h) throw new ArtError('Não foi possível ler esta imagem.');
    if (w * h > MAX_IMAGE_PIXELS) throw new ArtError('A imagem é grande demais. Exporte com no máximo 10.000 pixels de lado.');
    const k = Math.min(1, MAX_SIDE / Math.max(w, h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * k);
    canvas.height = Math.round(h * k);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return { canvas, mmW: null, mmH: null, pages: 1 };
  } finally {
    URL.revokeObjectURL(url);
  }
}

const mm = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

// PDFs que chegam com uma moldura a mais ou a menos em volta, igual dos quatro lados: exportados
// com sangria, ou só a prancheta sem a margem do gabarito. O centro da arte é o centro do
// gabarito, então ela volta para o lugar certo sem esticar.
function recenter(art, page) {
  if (!page || !art.mmW) return art;
  const dx = art.mmW - page.w, dy = art.mmH - page.h;
  if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) return art;
  if (Math.abs(dx - dy) > 1 || dx < -2 * page.margin - 1 || dx > 30) return art;
  const k = Math.min(art.canvas.width / art.mmW, MAX_SIDE / Math.max(page.w, page.h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(page.w * k);
  canvas.height = Math.round(page.h * k);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(art.canvas, (-dx / 2) * k, (-dy / 2) * k, art.mmW * k, art.mmH * k);
  const note = dx > 0
    ? `O PDF veio com ${mm(dx / 2)} mm a mais em volta (sangria); essa sobra foi descontada.`
    : `O PDF veio ${mm(-dx / 2)} mm menor de cada lado que a página do gabarito; a arte foi centralizada sem esticar.`;
  return { ...art, canvas, mmW: page.w, mmH: page.h, note };
}

// page (opcional): { w, h, margin } da página do gabarito em mm, para acertar PDFs com sangria.
export async function loadArt(file, page) {
  if (file.size > MAX_BYTES) throw new ArtError('O arquivo passa de 60 MB. Exporte a arte num arquivo mais leve.');
  const kind = await sniff(file);
  if (!kind) throw new ArtError('Este arquivo não é um PDF, PNG, JPG ou WebP válido.');
  const art = recenter(kind === 'pdf' ? await fromPDF(file) : await withTimeout(fromImage(file)), page);
  const blob = await new Promise((res) => art.canvas.toBlob(res, 'image/jpeg', 0.92));
  if (!blob) throw new ArtError('Não foi possível preparar a arte para exibição.');
  const name = file.name.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 80);
  return { ...art, name, url: URL.createObjectURL(blob) };
}

// Compara a arte com a página do gabarito (faca + margem). Devolve um aviso ou null.
export function artMismatch(art, pageW, pageH) {
  const f = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  if (art.mmW) {
    const rotated = Math.abs(art.mmW - pageH) <= 1 && Math.abs(art.mmH - pageW) <= 1 && Math.abs(pageW - pageH) > 1;
    if (rotated) return `A arte está deitada e o gabarito em pé (ou o contrário): ${f(art.mmW)} × ${f(art.mmH)} mm contra ${f(pageW)} × ${f(pageH)} mm. Gire a página da arte 90° e exporte de novo.`;
    if (Math.abs(art.mmW - pageW) > 1 || Math.abs(art.mmH - pageH) > 1) {
      return `A arte tem ${f(art.mmW)} × ${f(art.mmH)} mm e o gabarito atual tem ${f(pageW)} × ${f(pageH)} mm. Ela foi esticada para caber; baixe o gabarito de novo e refaça a arte nesse tamanho.`;
    }
    return null;
  }
  const ra = art.canvas.width / art.canvas.height, rp = pageW / pageH;
  if (Math.abs(ra / rp - 1) > 0.01) {
    return 'A proporção da imagem é diferente da do gabarito atual. Ela foi esticada para caber; exporte a arte no tamanho exato da página do gabarito.';
  }
  return null;
}
