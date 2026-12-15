// 02 — Analiz: zəngdə göndərilən iki şəkil kəsilmədən analiz masasına uçur,
// qızılı skan keçir, bədən nöqtələrinə qeydlər çıxır. Rəqəm yoxdur — yalnız nəyə baxıldığı.
import * as THREE from 'three';
import { canvasTexture, flatMaterial, imageTexture, texMaterial, shadowPlane, phase, lerp, PAL } from './util.js';
import { CARD, slots } from './zeng.js';

const PHOTO_H = 1.0;
export const GAP = 0.15;
// u, v: şəklin sol-yuxarı küncündən (0..1). p = bədən nöqtəsi, c = qeydin yeri.
const NOTES = [
  [
    { t: 'Çiyin xətti', p: [0.74, 0.41], c: [0.70, 0.31] },
    { t: 'Sinə', p: [0.42, 0.52], c: [0.28, 0.45] },
    { t: 'Qol', p: [0.17, 0.62], c: [0.24, 0.71] },
    { t: 'Bel · yağ yığımı', p: [0.52, 0.74], c: [0.52, 0.86] },
  ],
  [
    { t: 'Postur', p: [0.5, 0.30], c: [0.68, 0.22] },
    { t: 'Kürək eni', p: [0.27, 0.52], c: [0.31, 0.43] },
    { t: 'Bel', p: [0.6, 0.74], c: [0.70, 0.85] },
  ],
];
// Skan və qeydlərin scroll aralıqları: [ön, arxa]
const SCAN = [[0.32, 0.37], [0.45, 0.49]];
const NOTE_START = [0.335, 0.46];

function chip(text) {
  const font = '500 44px Onest', h = 96, padX = 40;
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = font;
  const w = Math.ceil(probe.measureText(text).width) + padX * 2 + 34;
  const ct = canvasTexture(w, h, (ctx) => {
    ctx.fillStyle = PAL.card; ctx.beginPath(); ctx.roundRect(3, 3, w - 6, h - 6, h / 2); ctx.fill();
    ctx.strokeStyle = 'rgba(22,20,15,.1)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = PAL.gold; ctx.beginPath(); ctx.arc(padX + 4, h / 2, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PAL.ink; ctx.font = font; ctx.textBaseline = 'middle'; ctx.fillText(text, padX + 30, h / 2 + 2);
  });
  const ph = 0.07;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(ph * w / h, ph), texMaterial(ct.tex, { transparent: true }));
  const sh = shadowPlane(ph * w / h, ph, 0.16);
  sh.position.set(0.004, -0.012, -0.006);
  m.add(sh);
  return m;
}

function buildNote(photo, note, w, h) {
  const at = (u, v, z) => new THREE.Vector3((u - 0.5) * w, (0.5 - v) * h, z);
  const p0 = at(...note.p, 0.01), p1 = at(...note.c, 0.01);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.014, 24), flatMaterial(PAL.gold, { transparent: true }));
  dot.position.copy(p0);
  const lineGeo = new THREE.PlaneGeometry(1, 0.004); lineGeo.translate(0.5, 0, 0);
  const line = new THREE.Mesh(lineGeo, flatMaterial(PAL.goldDeep, { transparent: true }));
  line.position.copy(p0);
  line.rotation.z = Math.atan2(p1.y - p0.y, p1.x - p0.x);
  const len = p0.distanceTo(p1);
  const label = chip(note.t);
  label.position.copy(p1);
  photo.add(dot, line, label);
  return (f, depth) => {
    dot.scale.setScalar(Math.max(f, 1e-3));
    line.scale.x = Math.max(len * f, 1e-3);
    label.position.z = 0.02 + depth * f;               // qeydlər şəkildən önə çıxır (dərinlik)
    [dot, line, label].forEach((m) => { m.visible = f > 0; m.material.uniforms.opacity.value = f; });
    label.children[0].material.uniforms.opacity.value = 0.16 * f;
  };
}

export function buildAnaliz(scene, origin, images, zeng) {
  const photos = images.map((img, i) => {
    const w = PHOTO_H * img.width / img.height;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, PHOTO_H),
      texMaterial(imageTexture(img), { size: [w, PHOTO_H], radius: 0.035 }));
    mesh.add(shadowPlane(w, PHOTO_H, 0.24));
    mesh.visible = false;
    scene.add(mesh);
    const notes = NOTES[i].map((n) => buildNote(mesh, n, w, PHOTO_H));
    const target = origin.clone().add(new THREE.Vector3((i === 0 ? -1 : 1) * (w + GAP) / 2, 0, 0));
    return { mesh, notes, w, target };
  });

  const a = new THREE.Vector3(), b = new THREE.Vector3();
  function update(p, t, aspect) {
    const sl = slots(aspect);
    const phone = zeng.screenWorld();
    photos.forEach((ph, i) => {
      const out = phase(p, 0.1 + 0.02 * i, 0.16 + 0.02 * i);   // telefondan zəng səhnəsindəki yerinə
      const go = phase(p, 0.2, 0.265);                          // analiz masasına (kameradan qabaq)
      const leave = phase(p, 0.5, 0.555);                       // qapı kimi açılır → plana yol
      const slot = zeng.origin.clone().add(sl[i].pos);
      const s1 = CARD.w / ph.w;
      a.lerpVectors(phone, slot, out);
      a.z += Math.sin(Math.PI * out) * 0.35;
      b.lerpVectors(a, ph.target, go);
      b.y += Math.sin(Math.PI * go) * 0.25;
      b.x += (i === 0 ? -1 : 1) * leave * 1.6;
      const live = out;                                            // stansiyada da dayanmır: yüngül nəfəs
      b.y += Math.sin(t * 0.9 + i * 1.7) * 0.01 * live;
      ph.mesh.position.copy(b);
      ph.mesh.rotation.y = lerp(sl[i].rotY * out, 0, go) + (i === 0 ? 1 : -1) * leave * 0.9 + Math.sin(t * 0.5 + i) * 0.045 * live;
      ph.mesh.rotation.x = Math.sin(t * 0.7 + i * 2.1) * 0.02 * live;
      ph.mesh.scale.setScalar(lerp(lerp(0.12 * s1, s1, out), 1, go));
      ph.mesh.visible = out > 0;
      const sc = phase(p, ...SCAN[i]);
      ph.mesh.material.uniforms.scan.value = sc > 0 ? sc : -1;
      ph.mesh.material.uniforms.shimmer.value = sc >= 1 && leave < 1 ? ((t * 0.28 + i * 0.5) % 1.4) - 0.2 : -1;
      ph.notes.forEach((set, j) => set(phase(p, NOTE_START[i] + 0.01 * j, NOTE_START[i] + 0.01 * j + 0.025), 0.03 + 0.02 * j));
    });
  }

  return { update, photos: photos.map((ph) => ({ target: ph.target, w: ph.w, h: PHOTO_H })) };
}
