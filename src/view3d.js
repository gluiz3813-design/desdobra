// Visualizador 3D: dobra as faces da faca pelas dobradiças, de 0 (aberta) a 1 (montada).
// A faca é desenhada vista pelo lado impresso, então as dobras vão para trás do desenho
// e a arte fica do lado de fora da caixa, sem espelhar.
//
// Desempenho: a cena só é redesenhada uma vez por quadro, por mais que o estado mude;
// modelos e texturas com chave ficam guardados para não serem refeitos a cada troca.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const FOLD_SIGN = -1;
const MAX_CACHED = 24;

// opts.artUp: folha com o lado impresso para cima (a caixa se forma por baixo, a arte fica sempre à vista).
// opts.interactive === false: sem giro nem zoom pelo usuário (a página controla a cena).
export function createViewer(container, colors, margin = 10, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power', failIfMajorPerformanceCaveat: Boolean(opts.strict) });
  // opts.dpr: teto de resolução (a página inicial usa 1, que já fica nítido e pesa bem menos)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, opts.dpr ?? 1.5));
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 1, 20000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = false;
  if (opts.interactive === false) {
    controls.enabled = false;
    renderer.domElement.style.touchAction = 'auto';
  }

  scene.add(new THREE.HemisphereLight(0xfff4e6, 0x9a938a, 1.7)); // luz de cima levemente quente
  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  sun.position.set(opts.artUp ? 0.5 : -0.5, 1, opts.artUp ? 0.7 : -0.7);
  scene.add(sun);

  // A folha fica deitada; as dobras sobem.
  // Modelos "em pé" (sacola) ficam com a folha vertical: a boca para cima e o fundo no chão.
  const sheet = new THREE.Group();
  const lyingX = opts.artUp ? -Math.PI / 2 : Math.PI / 2;
  sheet.rotation.x = lyingX;
  const pivot = new THREE.Group();
  pivot.add(sheet);
  scene.add(pivot);

  // sombra suave no chão, para a caixa não parecer flutuando
  const sc = document.createElement('canvas');
  sc.width = sc.height = 128;
  const sg = sc.getContext('2d');
  const grad = sg.createRadialGradient(64, 64, 6, 64, 64, 64);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.26)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sg.fillStyle = grad;
  sg.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.6;
  pivot.add(shadow);

  const outside = new THREE.MeshStandardMaterial({ color: colors.outside, roughness: 0.8, side: THREE.FrontSide });
  const inside = new THREE.MeshStandardMaterial({ color: colors.inside, roughness: 0.95, side: THREE.BackSide });
  const edge = new THREE.LineBasicMaterial({ color: colors.edge });

  const models = new Map();   // chave -> modelo montado
  const textures = new Map(); // chave -> textura da arte
  let active = null;          // modelo em cena
  let loose = null;           // modelo sem chave (descartado na próxima troca)
  let texture = null, looseTexture = null;
  let progress = 0;

  // ---------- redesenho: no máximo um por quadro ----------
  let queued = false, compiling = 0;
  const draw = () => { queued = false; if (!compiling) renderer.render(scene, camera); };
  // Shaders novos compilam em paralelo (quando o navegador permite), sem travar a página;
  // enquanto isso a tela mantém o quadro anterior.
  const prepare = () => {
    if (!renderer.compileAsync) return;
    compiling++;
    renderer.compileAsync(scene, camera).catch(() => {}).finally(() => { compiling--; render(); });
  };
  const render = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  controls.addEventListener('change', render);

  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    render();
  }
  new ResizeObserver(resize).observe(container);

  function disposeModel(m) {
    for (const p of m.parts) { p.geo.dispose(); p.line.geometry.dispose(); }
    for (const mat of m.mats) mat.dispose();
  }

  function buildModel(fold, w, h, upright) {
    const m = { fold, upright, span: Math.max(w, h), parts: [], mats: [], outsideMats: [], container: new THREE.Group() };
    const pageW = w + 2 * margin, pageH = h + 2 * margin;
    const P = (p) => new THREE.Vector2(p[0] - w / 2, -(p[1] - h / 2));
    fold.faces.forEach((face, i) => {
      const shape = new THREE.Shape(face.poly.map(P));
      for (const hole of face.holes) shape.holes.push(new THREE.Path(hole.map(P)));
      const geo = new THREE.ShapeGeometry(shape);
      // UV = posição do ponto na página do gabarito (faca + margem)
      const pos = geo.attributes.position, uv = geo.attributes.uv;
      for (let k = 0; k < pos.count; k++) {
        const fx = pos.getX(k) + w / 2, fy = h / 2 - pos.getY(k);
        uv.setXY(k, (fx + margin) / pageW, 1 - (fy + margin) / pageH);
      }
      // Todas as faces (e todos os modelos) usam os mesmos dois materiais. Material próprio por face
      // era descartado a cada troca de modelo e obrigava o navegador a recompilar tudo: era a travada.
      const mk = (base) => base;
      const out = outside;
      const group = new THREE.Group();
      group.matrixAutoUpdate = false;
      // `layer` recebe a espessura virtual da face (ver stackLayers)
      const layer = new THREE.Group();
      group.add(layer);
      layer.add(new THREE.Mesh(geo, out), new THREE.Mesh(geo, mk(inside)));
      const loops = [face.poly, ...face.holes].flatMap((poly) => {
        const pts = [];
        for (let k = 0; k < poly.length; k++) {
          const a = P(poly[k]), b = P(poly[(k + 1) % poly.length]);
          pts.push(new THREE.Vector3(a.x, a.y, 0), new THREE.Vector3(b.x, b.y, 0));
        }
        return pts;
      });
      const line = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(loops), edge);
      layer.add(line);
      m.container.add(group);
      let hinge = null;
      if (face.hinge) {
        const a = new THREE.Vector3(P(face.hinge.a).x, P(face.hinge.a).y, 0);
        const b = new THREE.Vector3(P(face.hinge.b).x, P(face.hinge.b).y, 0);
        hinge = { a, axis: b.clone().sub(a).normalize(), angle: (face.hinge.angle * Math.PI) / 180, seq: face.hinge.seq || 0 };
      }
      m.parts.push({ group, layer, geo, line, parent: face.parent, hinge, pts: face.poly.map(P) });
    });
    m.stages = Math.max(0, ...m.parts.map((p) => (p.hinge ? p.hinge.seq : 0)));
    stackLayers(m);
    return m;
  }

  // Abas que se sobrepõem na caixa montada (aba de cola, fundos, tampas) ficariam no mesmo plano
  // e a placa de vídeo alternaria qual desenha, fazendo o lado de fora "piscar" por cima.
  // Cada face ganha uma espessura virtual de papel: quanto mais longe da base na sequência de
  // dobras, mais para dentro da caixa ela fica. O deslocamento é fixo e quase invisível na folha aberta.
  const cv = new THREE.Vector3(), nv = new THREE.Vector3(), center = new THREE.Vector3();
  function stackLayers(m) {
    const step = m.span * 0.0015;
    const depth = new Array(m.parts.length).fill(0);
    // abas com etapa (seq) dobram depois e ficam por cima das que dobraram antes
    for (const i of m.fold.order) { const p = m.parts[i]; depth[i] = p.parent < 0 ? 0 : depth[p.parent] + 1 + (p.hinge ? p.hinge.seq * 2 : 0); }
    // centro da peça quase montada: em dobras de 180° (envelope) a peça fechada fica plana e o
    // centro cairia no próprio plano; um pouco antes do fim ele aponta para o lado das abas
    placeParts(m, 0.9);
    center.set(0, 0, 0);
    let n = 0;
    for (const p of m.parts) for (const q of p.pts) { center.add(cv.set(q.x, q.y, 0).applyMatrix4(p.group.matrix)); n++; }
    if (n) center.divideScalar(n);
    placeParts(m, 1);
    const lo = new THREE.Vector3(Infinity, Infinity, Infinity), hi = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
    for (const p of m.parts) for (const q of p.pts) {
      cv.set(q.x, q.y, 0).applyMatrix4(p.group.matrix);
      lo.min(cv); hi.max(cv);
    }
    // tamanho da peça montada (eixos da folha), para enquadrar a câmera
    m.closed = n ? hi.sub(lo) : new THREE.Vector3(m.span, m.span, m.span);
    m.parts.forEach((p, i) => {
      const q = p.pts[0];
      cv.set(q.x, q.y, 0).applyMatrix4(p.group.matrix);
      nv.set(0, 0, 1).transformDirection(p.group.matrix);
      const toCenter = Math.sign(nv.dot(center.clone().sub(cv))) || -1;
      p.layer.position.z = toCenter * depth[i] * step;
    });
  }

  const T1 = new THREE.Matrix4(), R = new THREE.Matrix4(), T2 = new THREE.Matrix4();
  function placeParts(m, k) {
    const parts = m.parts;
    for (const i of m.fold.order) {
      const p = parts[i];
      if (p.parent < 0 || !p.hinge) { p.group.matrix.identity(); continue; }
      T1.makeTranslation(p.hinge.a.x, p.hinge.a.y, 0);
      // com etapas, cada uma dobra na sua vez: a etapa 0 primeiro, a última por cima
      const kk = m.stages ? Math.max(0, Math.min(1, k * (m.stages + 1) - p.hinge.seq)) : k;
      R.makeRotationAxis(p.hinge.axis, FOLD_SIGN * p.hinge.angle * kk);
      T2.makeTranslation(-p.hinge.a.x, -p.hinge.a.y, 0);
      p.group.matrix.copy(parts[p.parent].group.matrix).multiply(T1).multiply(R).multiply(T2);
    }
  }

  function applyTexture() {
    const had = Boolean(outside.map);
    outside.map = texture;
    outside.color.set(texture ? 0xffffff : colors.outside);
    if (had !== Boolean(texture)) outside.needsUpdate = true; // só recompila quando passa a ter (ou deixa de ter) arte
  }

  // Põe um modelo em cena. Com `key`, o modelo montado fica guardado para a próxima vez.
  // place.upright: a peça fica em pé (folha vertical), como uma sacola apoiada no fundo.
  function setModel(fold, w, h, key, place = {}) {
    const upright = Boolean(place.upright);
    let m = key ? models.get(key) : null;
    if (m && m.upright !== upright) { disposeModel(m); models.delete(key); m = null; }
    if (!m) {
      m = buildModel(fold, w, h, upright);
      if (key) {
        if (models.size >= MAX_CACHED) { const old = models.keys().next().value; disposeModel(models.get(old)); models.delete(old); }
        models.set(key, m);
      }
    }
    if (loose && loose !== m) { disposeModel(loose); loose = null; }
    if (!key) loose = m;
    sheet.clear();
    sheet.position.set(0, 0, 0);
    sheet.rotation.x = m.upright ? 0 : lyingX;
    sun.position.set(m.upright ? 0.6 : opts.artUp ? 0.5 : -0.5, 1, m.upright ? 0.8 : opts.artUp ? 0.7 : -0.7);
    sheet.add(m.container);
    active = m;
    applyTexture();
    setProgress(progress); // posiciona a peça antes de apontar a câmera para ela
    resetCamera();
    prepare();
  }

  // Arte impressa no lado de fora (canvas) ou null para papel em branco.
  // Com `key`, a textura fica guardada e não é reenviada à placa de vídeo na próxima troca.
  function setArt(canvas, key) {
    if (looseTexture) { looseTexture.dispose(); looseTexture = null; }
    texture = null;
    if (canvas) {
      texture = key ? textures.get(key) : null;
      if (!texture) {
        texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        if (key) {
          if (textures.size >= MAX_CACHED) { const old = textures.keys().next().value; textures.get(old).dispose(); textures.delete(old); }
          textures.set(key, texture);
        } else looseTexture = texture;
      }
    }
    applyTexture();
    prepare();
  }

  const probe = new THREE.Vector3();
  // apoia a peça no chão e a centra no palco; a sombra fica do tamanho dela
  function ground() {
    let min = Infinity, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const p of active.parts) {
      for (const q of p.pts) {
        probe.set(q.x, q.y, 0).applyMatrix4(p.group.matrix).applyEuler(sheet.rotation);
        probe.x += sheet.position.x; probe.z += sheet.position.z;
        if (probe.y < min) min = probe.y;
        if (probe.x < x0) x0 = probe.x; if (probe.x > x1) x1 = probe.x;
        if (probe.z < z0) z0 = probe.z; if (probe.z > z1) z1 = probe.z;
      }
    }
    if (!Number.isFinite(min)) return;
    sheet.position.set(sheet.position.x - (x0 + x1) / 2, -min, sheet.position.z - (z0 + z1) / 2);
    shadow.scale.set((x1 - x0) * 1.45 + active.span * 0.1, (z1 - z0) * 1.45 + active.span * 0.1, 1);
  }

  function setProgress(k) {
    progress = k;
    if (!active) return;
    placeParts(active, k);
    ground();
    render();
  }

  // Gira a cena inteira em torno do eixo vertical e a inclina (radianos).
  function setSpin(yaw, tilt = 0) {
    pivot.rotation.set(tilt, yaw, 0);
    render();
  }

  function resetCamera() {
    const span = active ? active.span : 100;
    if (active && active.upright) {
      // de frente e um pouco de cima, enquadrando a peça montada (a folha aberta pode passar das bordas)
      const c = active.closed, tall = c.y, size = Math.max(c.x, c.y, c.z);
      const dist = Math.max(size * 2.6, span * 1.15);
      controls.target.set(0, tall * 0.5, 0);
      camera.position.set(dist * 0.3, tall * 0.5 + dist * 0.22, dist * 0.93);
    } else if (opts.artUp) {
      controls.target.set(0, span * 0.1, 0);
      camera.position.set(0, span * 1.75, span * 0.9);
    } else {
      // a folha fica com o topo do desenho voltado para a câmera,
      // então olhamos pelo outro lado para a arte ler em pé
      controls.target.set(0, span * 0.12, 0);
      camera.position.set(-span * 0.75, span * 1.1, -span * 1.35);
    }
    camera.near = span / 100; camera.far = span * 40;
    camera.updateProjectionMatrix();
    controls.update();
    render();
  }

  // Imagem do que está na tela (desenha na hora, sem esperar o próximo quadro).
  function snapshot() {
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/png');
  }

  resize();
  return { setModel, setArt, setProgress, setSpin, resetCamera, resize, snapshot };
}
