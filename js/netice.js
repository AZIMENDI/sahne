// 08 — Nəticə: Ceyhunun saytdakı nəticə şəkilləri (client16 = öndən, client17 = arxadan).
// Hər biri iki üzlü kart: önü "Əvvəl", 3D çevrilir → arxası "2 ay sonra". Çevriləndə qızılı parıltı keçir.
// Bilinən faktlar yalnız bunlardır: 2 ay, −9 kq (başqa rəqəm yazmırıq).
import * as THREE from 'three';
import { canvasTexture, chip, texMaterial, shadowPlane, phase, PAL } from './util.js';

export const CARD = { w: 0.75, h: 1.1 };
const PX = { w: 600, h: 880, pad: 22 };
const GAP = 0.18;
const ON_TOP = 5;                // divarın şəffaf əksindən sonra çəkilsin (kartın üstünə düşməsin)
const SHADOW = new THREE.Vector3(0.015, -0.035, -0.012);

function drawCard(ctx, W, H, img, label, after) {
  ctx.fillStyle = PAL.card; ctx.beginPath(); ctx.roundRect(2, 2, W - 4, H - 4, 22); ctx.fill();
  const pw = W - PX.pad * 2, ph = pw * 4 / 3;
  const k = Math.max(pw / img.width, ph / img.height);
  const dw = img.width * k, dh = img.height * k;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(PX.pad, PX.pad, pw, ph, 12); ctx.clip();
  ctx.drawImage(img, PX.pad + (pw - dw) / 2, PX.pad + (ph - dh) / 2, dw, dh);
  ctx.restore();
  const y = PX.pad + ph + (H - PX.pad - ph) / 2 + 4;
  if (after) { ctx.fillStyle = PAL.gold; ctx.beginPath(); ctx.arc(PX.pad + 12, y, 8, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = after ? PAL.goldDeep : PAL.inkSoft; ctx.font = '500 34px Onest'; ctx.letterSpacing = '6px';
  ctx.textBaseline = 'middle'; ctx.fillText(label, PX.pad + (after ? 34 : 2), y); ctx.letterSpacing = '0px';
}

function face(img, label, after) {
  const ct = canvasTexture(PX.w, PX.h, (c, w, h) => drawCard(c, w, h, img, label, after));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(CARD.w, CARD.h), texMaterial(ct.tex, { transparent: true }));
  m.renderOrder = ON_TOP;
  return m;
}

/**
 * @param pairs  [[öncə, sonra] öndən, [öncə, sonra] arxadan] — yüklənmiş şəkillər
 * update(x, t): x = 08 seqmentinin daxilində 0..1
 */
export function buildNetice(scene, origin, pairs, timing) {
  const group = new THREE.Group();
  group.position.copy(origin);
  group.visible = false;
  scene.add(group);

  const cards = pairs.map(([before, after], i) => {
    const pivot = new THREE.Group();
    pivot.position.set((i ? 1 : -1) * (CARD.w + GAP) / 2, 0, 0);
    const front = face(before, 'ƏVVƏL', false), back = face(after, '2 AY SONRA', true);
    front.position.z = 0.003;
    back.rotation.y = Math.PI; back.position.z = -0.003;
    // kölgə kartla dönmür (yoxsa çevriləndə arxa üzün qarşısına keçir)
    const sh = shadowPlane(CARD.w, CARD.h, 0.2);
    sh.renderOrder = ON_TOP - 1;
    pivot.add(front, back);
    group.add(pivot, sh);
    return { pivot, front, back, sh, home: pivot.position.clone() };
  });

  const badges = ['2 ay', '−9 kq'].map((txt, i) => {
    const m = chip(txt, 0.16);
    m.renderOrder = ON_TOP;
    m.position.set((i ? 1 : -1) * 0.34, CARD.h / 2 + 0.2, 0.05);
    m.visible = false;
    group.add(m);
    return m;
  });

  function update(x, t) {
    group.visible = x > 0;
    if (!group.visible) return;
    cards.forEach((c, i) => {
      const rise = phase(x, 0.02 + i * 0.05, 0.14 + i * 0.05);
      const flip = phase(x, ...timing.flip[i]);
      const inv = 1 - rise;
      c.pivot.position.copy(c.home);
      c.pivot.position.y += -inv * 1.5 + Math.sin(Math.PI * flip) * 0.12 + Math.sin(t * 0.8 + i) * 0.01;
      c.pivot.position.z += Math.sin(Math.PI * flip) * 0.25;
      c.pivot.rotation.set(-inv * 0.6 + Math.sin(t * 0.6 + i) * 0.02, flip * Math.PI + Math.sin(t * 0.5 + i) * 0.03, inv * (i ? -0.2 : 0.2));
      // çevrilmə anında qızılı parıltı üzdən keçir
      const glint = flip > 0.05 && flip < 1 ? 1 - flip : -1;
      c.front.material.uniforms.shimmer.value = glint;
      c.back.material.uniforms.shimmer.value = glint;
      c.sh.visible = rise > 0.05;
      c.sh.position.copy(c.pivot.position).add(SHADOW);
      c.sh.material.uniforms.opacity.value = 0.2 * (1 - Math.sin(Math.PI * flip) * 0.6);
    });
    badges.forEach((m, i) => {
      const a = phase(x, timing.badges[0] + i * 0.03, timing.badges[1] + i * 0.03);
      m.visible = a > 0;
      m.material.uniforms.opacity.value = a;
      m.position.y = CARD.h / 2 + 0.2 + (1 - a) * 0.1 + Math.sin(t * 0.9 + i) * 0.01;
      m.scale.setScalar(0.8 + 0.2 * a);
    });
  }

  /** Kartın mərkəzi (dünya): kamera üçün */
  const cardCenter = (i) => cards[i].home.clone().add(origin);

  /** 09 keçidi: kartın "sonra" üzünün ekrandakı yeri (mərkəz, en, hündürlük px, dönmə dərəcə) */
  const P = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  function screenRect(i, camera, W, H) {
    const m = cards[i].back;
    m.updateWorldMatrix(true, false);
    const px = (v, x, y) => { v.set(x, y, 0); m.localToWorld(v).project(camera); v.set((v.x + 1) / 2 * W, (1 - v.y) / 2 * H, 0); return v; };
    let l = px(P[0], -CARD.w / 2, 0), r = px(P[1], CARD.w / 2, 0);
    if (r.x < l.x) [l, r] = [r, l];
    const t = px(P[2], 0, CARD.h / 2), b = px(P[3], 0, -CARD.h / 2);
    return { x: (l.x + r.x) / 2, y: (t.y + b.y) / 2, w: l.distanceTo(r), h: t.distanceTo(b),
      rot: Math.atan2(r.y - l.y, r.x - l.x) * 180 / Math.PI };
  }
  /** 09 keçidi: kart DOM-a keçəndə 3D nüsxəsi sönür (v: 0 görünür, 1 yox) */
  function hide(i, v) {
    const c = cards[i];
    c.back.material.uniforms.opacity.value = 1 - v;
    c.front.material.uniforms.opacity.value = 1 - v;
    c.sh.visible = c.sh.visible && v < 0.99;
  }
  return { update, cardCenter, screenRect, hide, center: origin.clone(), span: CARD.w * 2 + GAP };
}
