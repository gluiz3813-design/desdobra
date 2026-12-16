// Dobra cada modelo a 100% e mede a caixa resultante, para conferir a montagem 3D sem tela.
import * as THREE from 'three';
import { MODELS, defaults, build } from '../src/models.js';
import { buildFold } from '../src/fold.js';

export function foldedBox(items, k = 1) {
  const fold = buildFold(items);
  const M = [];
  const box = new THREE.Box3();
  for (const i of fold.order) {
    const f = fold.faces[i];
    const m = new THREE.Matrix4();
    if (f.parent >= 0 && f.hinge) {
      const a = new THREE.Vector3(f.hinge.a[0], -f.hinge.a[1], 0), b = new THREE.Vector3(f.hinge.b[0], -f.hinge.b[1], 0);
      m.copy(M[f.parent])
        .multiply(new THREE.Matrix4().makeTranslation(a.x, a.y, 0))
        .multiply(new THREE.Matrix4().makeRotationAxis(b.clone().sub(a).normalize(), (f.hinge.angle * Math.PI / 180) * k))
        .multiply(new THREE.Matrix4().makeTranslation(-a.x, -a.y, 0));
    }
    M[i] = m;
    for (const p of f.poly) box.expandByPoint(new THREE.Vector3(p[0], -p[1], 0).applyMatrix4(m));
  }
  return { box, faces: fold.faces.length };
}

for (const m of MODELS) {
  const p = defaults(m);
  const { d } = build(m, p);
  const { box } = foldedBox(d.items);
  const s = box.getSize(new THREE.Vector3());
  const medidas = m.params.filter((q) => q.k !== 't').map((q) => `${q.k}=${p[q.k]}`).join(' ');
  console.log(`${m.id.padEnd(20)} ${medidas.padEnd(38)} montada: ${s.x.toFixed(1)} x ${s.y.toFixed(1)} x ${s.z.toFixed(1)}  (z de ${box.min.z.toFixed(1)} a ${box.max.z.toFixed(1)})`);
}
