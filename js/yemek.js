// 04b — Çeşid: paneldəki 70 alternativ yemək (real şəkillər, img/yemek_atlas.webp) kütlə kartlarının
// sonundan çıxıb spiral şəklində göyə qalxır və yavaş fırlanır. Kamera spiralın yanınca yuxarı qalxır.
import * as THREE from 'three';
import { imageTexture, texMaterial, phase } from './util.js';

const COLS = 10, ROWS = 7, N = 70;
const PER_TURN = 14, RADIUS = 1.45, RISE = 0.078, SIZE = 0.62, Y0 = 0.6;

/**
 * @param origin  spiralın oxunun altı
 * @param from    yeməklərin uçub çıxdığı nöqtə (son dieta kartı)
 * @param timing  { out: [a, b], exit: [a, b] } — yeni zaman xəttində
 */
export function buildYemek(scene, origin, from, atlasImg, timing) {
  const tex = imageTexture(atlasImg);
  const geo = new THREE.PlaneGeometry(SIZE, SIZE);
  const group = new THREE.Group();
  group.position.copy(origin);
  scene.add(group);
  const start = from.clone().sub(origin);
  const dishes = Array.from({ length: N }, (_, i) => {
    const c = i % COLS, r = Math.floor(i / COLS);
    const m = new THREE.Mesh(geo, texMaterial(tex, { rect: [c / COLS, 1 - (r + 1) / ROWS, 1 / COLS, 1 / ROWS], transparent: true }));
    m.visible = false;
    group.add(m);
    return m;
  });
  const slot = new THREE.Vector3();
  const span = timing.out[1] - timing.out[0];

  function update(p, t, camera) {
    const exit = phase(p, ...timing.exit);
    dishes.forEach((m, i) => {
      const a0 = timing.out[0] + span * 0.8 * i / N;
      const f = phase(p, a0, a0 + span * 0.2);
      const ang = i * Math.PI * 2 / PER_TURN + t * 0.12;
      slot.set(Math.cos(ang) * RADIUS, Y0 + i * RISE + Math.sin(t * 0.8 + i) * 0.03, Math.sin(ang) * RADIUS);
      m.position.lerpVectors(start, slot, f);
      m.position.y += Math.sin(Math.PI * f) * 0.4 + exit * (2 + i * 0.03);
      m.quaternion.copy(camera.quaternion);              // həmişə kameraya baxır
      m.scale.setScalar(Math.max(1e-3, (0.25 + 0.75 * f) * (1 - exit)));
      m.visible = f > 0 && exit < 1;
    });
  }

  return { update, at: (y) => origin.clone().add(new THREE.Vector3(0, Y0 + y * N * RISE, 0)), height: N * RISE };
}
