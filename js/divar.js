// 05 — Video divarı: qövs şəklində 16×12 ekran, 3 mozaika videosu + ön ekran videosu.
// Hər ekranın kafeli media/meta.js-dədir (atlas.py: eyni çəkilişin hissələri bir-birindən uzaq).
import * as THREE from 'three';
import { flatMaterial, texMaterial, fovFromHorizontal } from './util.js';

const SCREEN = { w: 1.6, h: 0.9 }, GAP = 0.14;

// Videolar ilk ekranda yüklənmir (A5): preload="none", stansiyadan bir az əvvəl arm() yükləyir,
// yalnız divar/panel kadrdadırsa oynayır (setPlaying).
function makeVideo(src) {
  const v = document.createElement('video');
  v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true;
  v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
  v.preload = 'none'; v.crossOrigin = 'anonymous'; v.src = src;
  return v;
}

function videoControl(videos) {
  let armed = false, playing = false;
  const play = () => videos.forEach((v) => v.play().catch(() => {}));   // iOS enerji rejimi rədd edə bilər
  /** yükləməyə başla (oynatmadan) */
  const arm = () => {
    if (armed) return;
    armed = true;
    videos.forEach((v) => { v.preload = 'auto'; v.load(); });
  };
  /** on: kadrdadır → oynat; yoxsa dayandır. Yalnız dəyişəndə toxunur. */
  const setPlaying = (on) => {
    if (on) arm();
    if (on === playing) return;
    playing = on;
    if (on) play(); else videos.forEach((v) => v.pause());
  };
  /** toxunuşla yenidən cəhd (iOS: istifadəçi jesti lazımdır) */
  const retry = () => { if (playing) play(); };
  return { arm, setPlaying, retry };
}

function videoTexture(v) {
  const t = new THREE.VideoTexture(v);
  t.colorSpace = THREE.NoColorSpace;          // sRGB dəyərləri olduğu kimi çıxır
  t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false;
  return t;
}

export function buildWall(scene, meta, mediaBase) {
  const { cols, rows } = meta;
  const radius = cols * (SCREEN.w + GAP) / 2.5;           // ~145° qövs
  const rowY = (r) => 0.75 + r * (SCREEN.h + GAP);
  const angleOf = (c) => (c - (cols - 1) / 2) * (SCREEN.w + GAP) / radius;

  const atlasVideos = Array.from({ length: meta.atlases }, (_, i) => makeVideo(`${mediaBase}/atlas${i}.mp4`));
  const heroVideo = makeVideo(`${mediaBase}/hero3.mp4`);
  const atlasTex = atlasVideos.map(videoTexture);
  const heroTex = videoTexture(heroVideo);

  const tileRect = (index) => {
    const per = meta.gridCols * meta.gridRows;
    const k = index % per, c = k % meta.gridCols, r = Math.floor(k / meta.gridCols);
    return { atlas: Math.floor(index / per),
      rect: [c / meta.gridCols, 1 - (r + 1) / meta.gridRows, 1 / meta.gridCols, 1 / meta.gridRows] };
  };

  const group = new THREE.Group();
  const screenGeo = new THREE.PlaneGeometry(SCREEN.w, SCREEN.h);
  const frameGeo = new THREE.PlaneGeometry(SCREEN.w + 0.05, SCREEN.h + 0.05);
  const frameMat = flatMaterial(new THREE.Color(0.17, 0.16, 0.145));   // qrafit çərçivə
  let heroPos = null, heroAngle = 0;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const a = angleOf(col);
      const pos = new THREE.Vector3(radius * Math.sin(a), rowY(row), -radius * Math.cos(a));
      const isHero = col === meta.hero[0] && row === meta.hero[1];
      let mat;
      if (isHero) {
        mat = texMaterial(heroTex);
        heroPos = pos.clone(); heroAngle = a;
      } else {
        const t = tileRect(meta.layout[row * cols + col]);
        mat = texMaterial(atlasTex[t.atlas], { rect: t.rect });
      }
      const s = new THREE.Mesh(screenGeo, mat);
      s.position.copy(pos); s.rotation.y = -a;
      const f = new THREE.Mesh(frameGeo, frameMat);
      f.position.copy(pos).add(new THREE.Vector3(Math.sin(a), 0, -Math.cos(a)).multiplyScalar(0.015));
      f.rotation.y = -a;
      group.add(s, f);
    }
  }
  scene.add(group);
  // Döşəmədə zəif əks: öz (şəffaf) materialları ilə, krem döşəməyə yumşaq düşür
  const mirror = group.clone();
  mirror.scale.y = -1;
  const mirrorFrame = flatMaterial(new THREE.Color(0.17, 0.16, 0.145), { transparent: true });
  mirrorFrame.uniforms.opacity.value = 0.16;
  mirror.traverse((o) => {
    if (!o.isMesh) return;
    const u = o.material.uniforms;
    if (!u.map) { o.material = mirrorFrame; return; }
    const r = u.rect.value;
    o.material = texMaterial(u.map.value, { rect: [r.x, r.y, r.z, r.w], transparent: true });
    o.material.uniforms.opacity.value = 0.16;
  });
  scene.add(mirror);

  /** h: 0 = görünür, 1 = dumanda tam gizli (plan stansiyasının arxasını təmiz saxlayır). */
  const mats = new Set();
  [group, mirror].forEach((g) => g.traverse((o) => o.isMesh && mats.add(o.material)));
  const setHaze = (h) => {
    mats.forEach((m) => { m.uniforms.haze.value = h; });
    group.visible = mirror.visible = h < 0.999;
  };

  /** Kamera açarları: qəhrəman ekranı yaxından → bir az geri → bütün divar. */
  const keys = (aspect) => {
    const inward = new THREE.Vector3(-Math.sin(heroAngle), 0, Math.cos(heroAngle));
    const fov0 = fovFromHorizontal(48.5, aspect);
    const vf = THREE.MathUtils.degToRad(fov0), hf = 2 * Math.atan(Math.tan(vf / 2) * aspect);
    const d0 = Math.max((SCREEN.w / 2 * 1.06) / Math.tan(hf / 2), (SCREEN.h / 2 * 1.25) / Math.tan(vf / 2));
    const mid = rowY((rows - 1) / 2);
    return [
      { pos: heroPos.clone().addScaledVector(inward, d0), look: heroPos.clone(), fov: fov0 },
      { pos: heroPos.clone().addScaledVector(inward, d0 + 0.35), look: heroPos.clone(), fov: fov0 },
      { pos: new THREE.Vector3(0, 0.62 * mid, -0.1 * radius), look: new THREE.Vector3(0, mid, -radius),
        fov: fovFromHorizontal(69, aspect) },
    ];
  };

  const videos = [...atlasVideos, heroVideo];
  return { videos, atlasTex, keys, setHaze, ...videoControl(videos) };
}
