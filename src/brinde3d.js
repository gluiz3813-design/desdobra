// Visualizador 3D das peças curvas: brindes (canecas, garrafas, copos, latas, roupas)
// e as caixas de papel que não se montam só com dobras retas (tronco de cone, travesseiro).
// As peças são geradas aqui mesmo, a partir das medidas: nada de modelo pronto baixado.
// A arte enviada (a página inteira do gabarito, com margem) vira a textura da área de impressão,
// com cada ponto do produto apontando para o mesmo ponto do gabarito.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { templatePoint, garmentOutline } from './brindes.js';

const SEG = 160; // divisões em volta: suficiente para a arte não serrilhar no contorno

// opts.interactive = false: sem arrastar com o mouse (vitrine da página inicial, que gira sozinha).
export function createBrindeViewer(container, margin = 10, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power', failIfMajorPerformanceCaveat: Boolean(opts.strict) });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, opts.dpr ?? 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  // reflexos de estúdio gerados no próprio navegador (sem baixar imagem de ambiente)
  const pmrem = new THREE.PMREMGenerator(renderer);
  // ambiente pequeno: os reflexos são suaves de qualquer jeito e ele fica pronto bem mais rápido
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04, 0.1, 100, { size: 128 }).texture;
  pmrem.dispose();
  scene.environmentIntensity = 0.9;
  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(0.6, 1, 0.9);
  scene.add(key);

  const camera = new THREE.PerspectiveCamera(30, 1, 1, 20000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = false;
  controls.enabled = opts.interactive !== false;

  const root = new THREE.Group();
  scene.add(root);

  // sombra suave no chão
  const sc = document.createElement('canvas');
  sc.width = sc.height = 128;
  const sg = sc.getContext('2d');
  const grad = sg.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.32)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sg.fillStyle = grad;
  sg.fillRect(0, 0, 128, 128);
  const shadowTex = new THREE.CanvasTexture(sc);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.2;
  scene.add(shadow);

  let queued = false, compiling = 0;
  // enquanto os shaders de um produto novo compilam em paralelo, a tela mantém o quadro anterior
  const draw = () => { queued = false; if (!compiling) renderer.render(scene, camera); };
  const render = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  controls.addEventListener('change', render);

  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const portrait = (w / h < 1) !== (camera.aspect < 1);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (portrait && size.H) resetCamera(); // virou de deitado para em pé (ou o contrário): reenquadra
    render();
  }
  new ResizeObserver(resize).observe(container);

  // a área de impressão: branca até receber a arte
  const printMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  let texture = null;
  let size = { w: 0, h: 0, H: 100, R: 50 };
  const disposables = [];

  // Materiais ficam guardados entre um produto e outro: descartar e recriar obrigaria o navegador
  // a recompilar os shaders, o que trava a tela por um instante a cada troca.
  const mats = new Map();
  const mat = (o) => {
    if (o.alphaMap) { const m = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, ...o }); disposables.push(m); return m; }
    const key = JSON.stringify(o, (k, v) => (v && v.isColor ? v.getHex() : v));
    if (!mats.has(key)) mats.set(key, new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, ...o }));
    return mats.get(key);
  };
  const geo = (g) => { disposables.push(g); return g; };
  const add = (g, m, y = 0) => { const mesh = new THREE.Mesh(geo(g), m); mesh.position.y = y; root.add(mesh); return mesh; };
  // sólido de revolução a partir de um perfil [raio, altura]
  const lathe = (pts, m, seg = 96) => add(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), m);

  // Faixa impressa: cilindro ou tronco de cone com a arte mapeada pelo gabarito.
  function printBand(model, p, built, y0, rBot, rTop, hh) {
    const g = geo(new THREE.CylinderGeometry(rTop, rBot, hh, SEG, 8, true, -Math.PI, Math.PI * 2));
    const uv = g.attributes.uv;
    const pageW = built.w + 2 * margin, pageH = built.h + 2 * margin;
    for (let i = 0; i < uv.count; i++) {
      const [x, y] = templatePoint(model, p, uv.getX(i), uv.getY(i));
      uv.setXY(i, (x + built.ox + margin) / pageW, 1 - (y + built.oy + margin) / pageH);
    }
    const mesh = new THREE.Mesh(g, printMat);
    mesh.position.y = y0 + hh / 2;
    root.add(mesh);
  }

  // ---------- as formas ----------
  const SHAPES = {
    caneca(model, p, built) {
      const r = p.D / 2, H = p.H, b = p.b, wall = Math.max(3.5, r * 0.08);
      const white = mat({ color: 0xffffff, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 });
      printMat.roughness = 0.2; printMat.clearcoat = 1;
      printBand(model, p, built, b, r, r, H - 2 * b);
      // bordas sem impressão, boca arredondada, parede interna e fundo
      lathe([[0, 0], [r - 3, 0], [r - 0.6, 0.6], [r, 3], [r, b + 0.01]], white);
      lathe([[r, H - b - 0.01], [r, H - 1.5], [r - 0.8, H], [r - wall + 0.8, H], [r - wall, H - 1.5], [r - wall, 7], [0, 7]], white);
      // alça em C, atrás (do lado do começo e do fim do gabarito)
      const hr = H * 0.29, tube = Math.max(4.5, H * 0.055);
      const handle = add(new THREE.TorusGeometry(hr, tube, 20, 48, Math.PI), white);
      // o arco nasce no plano XY; gira para ficar em pé, saindo para trás da caneca
      handle.rotation.set(0, Math.PI / 2, -Math.PI / 2);
      handle.scale.set(1, 0.85, 1);
      handle.position.set(0, H * 0.5, -r + 1.5);
      size = { H, R: r + hr * 0.85 + tube, yaw: 0.9 }; // de lado o bastante para a alça aparecer
    },
    squeeze(model, p, built) {
      const r = p.D / 2, H = p.H, base = 7, sh = r * 0.9, neck = r * 0.42;
      const body = mat({ color: 0xffffff, roughness: 0.32, metalness: 0.15, clearcoat: 0.5 });
      const cap = mat({ color: 0x222428, roughness: 0.55 });
      printMat.roughness = 0.3; printMat.clearcoat = 0.5;
      lathe([[0, 0], [r - 5, 0], [r - 1, 1.5], [r, 5], [r, base + 0.01]], body);
      printBand(model, p, built, base, r, r, H);
      const y1 = base + H;
      lathe([[r, y1 - 0.01], [r, y1 + 2], [r * 0.9, y1 + sh * 0.45], [neck * 1.25, y1 + sh * 0.85], [neck, y1 + sh], [neck, y1 + sh + 6]], body);
      const yc = y1 + sh + 6;
      lathe([[0, yc], [neck + 2.5, yc], [neck + 3, yc + 2], [neck + 3, yc + 14], [neck * 0.7, yc + 18], [neck * 0.45, yc + 19], [neck * 0.45, yc + 28], [0, yc + 29]], cap);
      // argola para o mosquetão
      const ring = add(new THREE.TorusGeometry(neck * 0.75, 2, 12, 40), cap);
      ring.position.set(0, yc + 16, -(neck + 3 + neck * 0.5));
      size = { H: yc + 29, R: r };
    },
    garrafa(model, p, built) {
      const r = p.D / 2, H = p.H, base = 6, sh = r * 0.5, neck = r * 0.78;
      const steel = mat({ color: 0xffffff, roughness: 0.28, metalness: 0.1, clearcoat: 0.6 });
      const cap = mat({ color: 0x9aa0a6, roughness: 0.25, metalness: 1 });
      printMat.roughness = 0.28; printMat.clearcoat = 0.6;
      lathe([[0, 0], [r - 4, 0], [r - 1, 1.2], [r, 4], [r, base + 0.01]], steel);
      printBand(model, p, built, base, r, r, H);
      const y1 = base + H;
      lathe([[r, y1 - 0.01], [r, y1 + 1.5], [r * 0.93, y1 + sh * 0.6], [neck, y1 + sh], [neck, y1 + sh + 4]], steel);
      const yc = y1 + sh + 4;
      lathe([[0, yc], [neck + 1, yc], [neck + 1.5, yc + 1.5], [neck + 1.5, yc + r * 0.75], [neck, yc + r * 0.8], [0, yc + r * 0.8]], cap);
      size = { H: yc + r * 0.8, R: r };
    },
    tumbler(model, p, built) {
      const r = p.D / 2, H = p.H, base = 5;
      const steel = mat({ color: 0xffffff, roughness: 0.3, clearcoat: 0.5 });
      const lid = mat({ color: 0x2b2d31, roughness: 0.4 });
      const straw = mat({ color: 0xff3b30, roughness: 0.35, clearcoat: 0.4 });
      printMat.roughness = 0.3; printMat.clearcoat = 0.5;
      lathe([[0, 0], [r - 4, 0], [r - 1, 1.2], [r, 4], [r, base + 0.01]], steel);
      printBand(model, p, built, base, r, r, H);
      const y1 = base + H;
      lathe([[r, y1 - 0.01], [r, y1 + 3]], steel);
      lathe([[0, y1 + 2], [r + 0.8, y1 + 2], [r + 1.2, y1 + 4], [r + 1.2, y1 + 13], [r - 2, y1 + 16], [0, y1 + 16]], lid);
      const s = add(new THREE.CylinderGeometry(3.2, 3.2, H * 0.55, 20), straw);
      s.position.set(r * 0.35, y1 + 16 + H * 0.2, 0);
      s.rotation.z = -0.12;
      size = { H: y1 + 16 + H * 0.45, R: r };
    },
    copo(model, p, built) {
      const a = model.area(p);
      const rTop = a.tipo === 'cone' ? a.r1 : a.r, rBot = a.tipo === 'cone' ? a.r2 : a.r, H = a.h;
      const base = 8, lip = 4, wall = 2;
      const plastic = mat({ color: 0xffffff, roughness: 0.22, clearcoat: 0.8, side: THREE.DoubleSide });
      printMat.roughness = 0.22; printMat.clearcoat = 0.8;
      lathe([[0, 0], [rBot - 2, 0], [rBot, 2], [rBot, base + 0.01]], plastic);
      // inclinação da parede, para a borda e o fundo seguirem o cone
      const k = (rTop - rBot) / H;
      printBand(model, p, built, base, rBot, rTop, H);
      lathe([[rTop + k * 0.01, base + H - 0.01], [rTop + k * lip, base + H + lip], [rTop + k * lip - wall, base + H + lip],
        [rBot + k * 2 - wall, base + 2], [0, base + 2]], plastic);
      size = { H: base + H + lip, R: rTop };
    },
    lata(model, p, built) {
      const r = p.D / 2, H = p.H, bot = 9, top = 11;
      const alu = mat({ color: 0xd6d9dc, roughness: 0.28, metalness: 1 });
      printMat.roughness = 0.35; printMat.clearcoat = 0.7;
      lathe([[0, 3], [r * 0.7, 0.5], [r * 0.82, 0], [r * 0.88, 1], [r, bot - 1], [r, bot + 0.01]], alu);
      printBand(model, p, built, bot, r, r, H);
      const y1 = bot + H;
      lathe([[r, y1 - 0.01], [r, y1 + 1], [r * 0.84, y1 + top - 1], [r * 0.86, y1 + top], [r * 0.82, y1 + top + 0.6], [r * 0.78, y1 + top - 1.5], [0, y1 + top - 1.5]], alu);
      const tab = add(new THREE.CapsuleGeometry(r * 0.12, r * 0.35, 6, 12), alu);
      tab.rotation.set(Math.PI / 2, 0, Math.PI / 2);
      tab.scale.set(1, 1, 0.12);
      tab.position.set(0, y1 + top - 1.2, r * 0.25);
      size = { H: y1 + top, R: r };
    },
  };

  // ---------- vestuário ----------
  // Frente e costas são duas malhas finas presas pela borda e estufadas no meio, como a peça
  // vestida num manequim invisível. A malha é uma grade; o contorno da peça vem de uma máscara.
  const inside = (pts, x, y) => {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  const edgeDist = (pts, x, y) => {
    let m = Infinity;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [ax, ay] = pts[j], [bx, by] = pts[i], dx = bx - ax, dy = by - ay;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      m = Math.min(m, Math.hypot(x - ax - t * dx, y - ay - t * dy));
    }
    return m;
  };

  function maskTexture(pts, built) {
    const pageW = built.w + 2 * margin, pageH = built.h + 2 * margin, k = 1024 / Math.max(pageW, pageH);
    const c = document.createElement('canvas');
    c.width = Math.round(pageW * k); c.height = Math.round(pageH * k);
    const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#fff'; g.beginPath();
    pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo']((x + built.ox + margin) * k, (y + built.oy + margin) * k));
    g.fill();
    const t = new THREE.CanvasTexture(c);
    disposables.push(t);
    return t;
  }

  // Volume da peça: o tronco tem seção arredondada (como um peito), as mangas estufam pela
  // distância até a borda, e tudo volta a zero nas costuras (ombro, lateral, barra), onde
  // frente e costas se encontram. Cores por vértice escurecem as dobras e as laterais.
  function garmentPanel(pts, built, sign, W, H, L, cx) {
    const nx = 140, ny = Math.round((nx * H) / W);
    const pageW = built.w + 2 * margin, pageH = built.h + 2 * margin;
    const chest = L * (sign > 0 ? 0.13 : 0.11), sleeve = L * 0.06;
    const seam = L * 0.07, sleeveSoft = L * 0.12;
    const smooth = (t) => t * t * (3 - 2 * t);
    const pos = [], uv = [], col = [], idx = [];
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) {
        const x = (i / nx) * W, y = (j / ny) * H;
        let z = 0, shade = 1;
        if (inside(pts, x, y)) {
          const d = edgeDist(pts, x, y), u = (x - cx) / (L / 2);
          const zs = sleeve * smooth(Math.min(d / sleeveSoft, 1));
          let zt = 0;
          if (Math.abs(u) < 1) {
            const round = Math.sqrt(1 - u * u);
            const waist = 0.9 + 0.1 * Math.sin(Math.PI * Math.min(y / H, 1)); // peito e barriga um pouco mais cheios
            zt = chest * round * waist * smooth(Math.min(d / seam, 1));
          }
          const f = smooth(Math.min(d / seam, 1));
          // dobras: leves no peito, mais fundas perto da barra e saindo das cavas
          const fold = L * 0.007 * (0.35 + 0.65 * (y / H)) * Math.sin(x / (L * 0.09) + y / (L * 0.33)) * Math.sin(y / (L * 0.17))
            + L * 0.004 * Math.sin((x - cx) / (L * 0.05) - y / (L * 0.06)) * Math.max(0, 1 - Math.abs(Math.abs(u) - 0.85) * 4);
          z = Math.max(zt, zs) + fold * f;
          shade = (0.8 + 0.2 * f) * (Math.abs(u) < 1 ? 1 - 0.1 * u * u : 0.93) + fold / (L * 0.05);
        }
        pos.push(x - W / 2, H - y, sign * z);
        uv.push((x + built.ox + margin) / pageW, 1 - (y + built.oy + margin) / pageH);
        col.push(shade, shade, shade);
      }
    }
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
        if (sign > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
      }
    }
    const g = geo(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  // ribana da gola: um tubo fino seguindo o decote
  function rib(pts, W, H, z, r, material) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x - W / 2, H - y, z)));
    add(new THREE.TubeGeometry(curve, 64, r, 10, false), material);
  }

  function garment3d(model, p, built) {
    const front = garmentOutline(model, p), back = garmentOutline(model, p, true);
    const xs = front.map((q) => q[0]);
    const W = Math.max(...xs) - Math.min(...xs), H = p.H, L = p.L, cx = W / 2;
    const fabric = { roughness: 0.95, sheen: 0.35, sheenRoughness: 0.8, sheenColor: new THREE.Color(0xffffff) };
    Object.assign(printMat, fabric, { alphaMap: maskTexture(front, built), alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true });
    root.add(new THREE.Mesh(garmentPanel(front, built, 1, W, H, L, cx), printMat));
    // costas: branca por fora e um pouco mais escura por dentro (o que se vê pela gola)
    const backGeo = garmentPanel(back, built, -1, W, H, L, cx), backMask = maskTexture(back, built);
    root.add(new THREE.Mesh(backGeo, mat({ color: 0xf3f3f3, ...fabric, alphaMap: backMask, alphaTest: 0.5, vertexColors: true, side: THREE.FrontSide })));
    root.add(new THREE.Mesh(backGeo, mat({ color: 0xc9c9c9, ...fabric, alphaMap: backMask, alphaTest: 0.5, side: THREE.BackSide })));
    const ribMat = mat({ color: 0xf2f2f2, ...fabric });
    rib(front.slice(-25), W, H, L * 0.004, L * 0.011, ribMat);
    rib(back.slice(-25), W, H, -L * 0.004, L * 0.011, ribMat);
    size = { H, R: W / 2, yaw: 0.42, noShadow: true, lift: 0.06, aim: 0.5, env: 0.6 }; // tecido: menos reflexo, câmera quase na altura do peito
  }
  SHAPES.camiseta = garment3d;
  SHAPES.regata = garment3d;

  // ---------- caixas de papel com superfície curva ----------
  // Tronco de cone de papel: a boca menor em cima, a arte por fora e o verso do papel por dentro.
  SHAPES['cone-papel'] = (model, p, built) => {
    Object.assign(printMat, { roughness: 0.7, clearcoat: 0 });
    printBand(model, p, built, 0, p.D1 / 2, p.D2 / 2, p.H);
    const inner = add(new THREE.CylinderGeometry(p.D2 / 2, p.D1 / 2, p.H, 96, 1, true), mat({ color: 0xd9c7a8, roughness: 0.95, side: THREE.BackSide }));
    inner.position.y = p.H / 2;
    size = { H: p.H, R: p.D1 * 0.65 }; // um pouco mais de folga: a base larga encosta na borda
  };

  // Caixa travesseiro: as duas faces estufam e as pontas curvas dobram para dentro até se encontrarem.
  SHAPES.travesseiro = (model, p, built) => {
    const A = p.L, C = p.H, s = p.curva, R = (A * A / 4 + s * s) / (2 * s), B = s;
    const pageW = built.w + 2 * margin, pageH = built.h + 2 * margin;
    Object.assign(printMat, { roughness: 0.6, clearcoat: 0.2, side: THREE.DoubleSide });
    const nx = 60, ny = 90;
    for (const panel of [0, 1]) {
      const pos = [], uv = [], idx = [];
      for (let i = 0; i <= nx; i++) {
        const xl = (i / nx) * A, dx = xl - A / 2, q = Math.sqrt(Math.max(0, R * R - dx * dx));
        const eTop = -s + R - q, cTop = s - R + q, cBot = C - s + R - q, eBot = C + s - R + q;
        const zb = (panel ? -1 : 1) * B * Math.sin((Math.PI * xl) / A);
        for (let j = 0; j <= ny; j++) {
          const y = eTop + (j / ny) * (eBot - eTop);
          let Y, Z = zb;
          const flap = (t, tmax) => { const dz = tmax > 1e-6 ? zb * (t / tmax) : zb; return [Math.sqrt(Math.max(0, t * t - dz * dz)), zb - dz]; };
          if (y < cTop) { const [rise, z] = flap(cTop - y, cTop - eTop); Y = C / 2 - cTop + rise; Z = z; }
          else if (y > cBot) { const [rise, z] = flap(y - cBot, eBot - cBot); Y = C / 2 - cBot - rise; Z = z; }
          else Y = C / 2 - y;
          const X = panel ? A / 2 - xl : xl - A / 2;
          pos.push(X, Y, Z);
          uv.push((xl + panel * A + built.ox + margin) / pageW, 1 - (y + built.oy + margin) / pageH);
        }
      }
      for (let i = 0; i < nx; i++) {
        for (let j = 0; j < ny; j++) {
          const a = i * (ny + 1) + j, b = a + 1, c = a + ny + 1, d = c + 1;
          idx.push(a, b, c, b, d, c);
        }
      }
      const g = geo(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, printMat);
      m.position.y = C / 2 + s;
      root.add(m);
    }
    size = { H: C + 2 * s, R: A / 2 };
  };

  function clear() {
    root.clear();
    for (const d of disposables.splice(0)) d.dispose();
  }

  // Monta o produto nas medidas pedidas. built = build(model, p) (gabarito já encostado em 0,0).
  function setProduct(model, p, built) {
    clear();
    // volta a área de impressão ao padrão; cada forma ajusta o acabamento dela
    Object.assign(printMat, { clearcoat: 0, roughness: 0.3, sheen: 0, alphaMap: null, alphaTest: 0, side: THREE.FrontSide, vertexColors: false });
    printMat.needsUpdate = true;
    SHAPES[model.forma](model, p, built);
    shadow.visible = !size.noShadow;
    scene.environmentIntensity = size.env ?? 0.9;
    shadow.scale.set(size.R * 3.6, size.R * 3.6, 1);
    resetCamera();
    prepare();
  }

  // Compila os shaders fora da linha principal (quando o navegador permite) antes de desenhar.
  function prepare() {
    if (!renderer.compileAsync) return;
    compiling++;
    renderer.compileAsync(scene, camera).catch(() => {}).finally(() => { compiling--; render(); });
  }

  function setArt(canvas) {
    if (texture) texture.dispose();
    texture = null;
    if (canvas) {
      texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    }
    const hadMap = Boolean(printMat.map);
    printMat.map = texture;
    // ter ou não ter arte muda o shader; trocar uma arte por outra, não
    if (hadMap !== Boolean(texture)) { printMat.needsUpdate = true; prepare(); }
    render();
  }

  // de frente, um pouco de cima e de lado, para ver a arte e a forma ao mesmo tempo
  function resetCamera() {
    // tela em pé (celular) tem menos ângulo na horizontal: afasta para a peça caber na largura
    const narrow = Math.max(1, 1.1 / camera.aspect);
    const H = size.H, dist = Math.max(H * 2.6, size.R * 5 * narrow), yaw = size.yaw ?? 0.42;
    controls.target.set(0, H * (size.aim ?? 0.42), 0);
    camera.position.set(Math.sin(yaw) * dist * 0.97, H * (size.aim ?? 0.42) + dist * (size.lift ?? 0.2), Math.cos(yaw) * dist * 0.97);
    camera.near = dist / 100; camera.far = dist * 20;
    camera.updateProjectionMatrix();
    controls.update();
    render();
  }

  function snapshot() {
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/png');
  }

  // gira a peça em volta do próprio eixo (em radianos), sem mexer na câmera
  function setSpin(a) {
    root.rotation.y = a;
    render();
  }

  resize();
  return { canvas: renderer.domElement, setProduct, setArt, setSpin, resetCamera, resize, snapshot };
}
