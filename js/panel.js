// 06 — Panel: tələbənin telefonu, canlı. Ekran canvas-da çəkilir (panel-ekran.js):
// ana səhifə → "Pull A" kartına toxunuş → məşq ekranı → videoya toxunuş: video ekrandan 3D çıxıb oynayır →
// setlər bir-bir "SETİ BİTİR" → hər setdən sonra istirahət pəncərəsi ekrandan qalxır, taymer sayır →
// "Pull A tamamlandı". Hər addımda qızılı 3D ikon ekrandan uçub telefonun yanında asılır.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { loadPhone, SCREEN_PX } from './telefon.js';
import { canvasTexture, lerp, phase, shadowMaterial, texMaterial } from './util.js';
import { BG, UI, drawHome, drawWorkout, drawRest, drawIcon } from './panel-ekran.js';

const ON_TOP = 6;
// 06 daxilində (0..1) vaxtlar
const T = {
  enter: [0, 0.08], exit: [0.92, 1],
  tapCard: 0.17, slide: [0.175, 0.21],
  tapPlay: 0.27, pop: [0.27, 0.32], unpop: [0.42, 0.47],
  sets: [0.5, 0.62, 0.74], finish: [0.78, 0.83],
};
const REST_PX = { w: 720, h: 560 };
// Telefonun yavaş dönməsi (x → yaw): ekran dəyişdikcə yan tərəfi görünür
const YAW = [[0, 0.3], [0.12, 0.12], [0.26, -0.05], [0.36, -0.22], [0.5, 0.1], [0.62, -0.12], [0.76, 0.08], [0.9, 0], [1, 0.4]];

function yawAt(x) {
  let i = 0;
  while (i < YAW.length - 2 && x > YAW[i + 1][0]) i++;
  const [x0, y0] = YAW[i], [x1, y1] = YAW[i + 1];
  return lerp(y0, y1, phase(x, x0, x1));
}

/** Toxunuş halqası: b = basılma anı */
function tapAt(x, b, px, py) {
  const on = phase(x, b - 0.03, b - 0.015) * (1 - phase(x, b + 0.004, b + 0.014));
  return on > 0 ? { x: px, y: py, on, press: phase(x, b - 0.015, b) } : null;
}

function screenState(x) {
  const done = T.sets.filter((b) => x >= b).length;
  const btn = UI.button, v = UI.video, tc = UI.todayCard;
  const tap = tapAt(x, T.tapCard, tc.x + tc.w - 78, tc.y + 132) || tapAt(x, T.tapPlay, v.x + v.w / 2, v.y + v.h / 2)
    || T.sets.map((b) => tapAt(x, b, btn.x + btn.w / 2, btn.y + btn.h / 2)).find(Boolean) || null;
  return { slide: phase(x, ...T.slide), done, tap, finished: phase(x, ...T.finish) };
}

function makeIcon(kind) {
  const S = 0.02, D = 0.005;
  const ct = canvasTexture(256, 256, (c, w, h) => drawIcon(c, w, h, kind));
  const g = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(S, S, D, 4, S * 0.22),
    new THREE.MeshStandardMaterial({ color: 0x1a1814, metalness: 0.7, roughness: 0.32 }));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(S, S), texMaterial(ct.tex, { transparent: true }));
  face.position.z = D / 2 + 0.0002;
  face.renderOrder = ON_TOP + 1;
  g.add(body, face);
  g.visible = false;
  return g;
}

/**
 * @param origin telefonun yeri; atlas hərəkət şəkilləri (img/hereket_atlas.jpg); hero divarın ön videosu
 * update(x, t): x = 06 seqmentinin daxilində 0..1
 */
export async function buildPanel(scene, origin, atlas, hero) {
  const W = SCREEN_PX.w, H = SCREEN_PX.h;
  const homeCv = document.createElement('canvas'), workCv = document.createElement('canvas');
  [homeCv, workCv].forEach((cv) => { cv.width = W; cv.height = H; });
  const draw = (c, st) => {
    if (st.slide < 1) drawHome(homeCv.getContext('2d'), W, H, { atlas, tap: st.slide === 0 ? st.tap : null });
    if (st.slide > 0) drawWorkout(workCv.getContext('2d'), W, H, { atlas, hero, done: st.done, tap: st.tap, finished: st.finished });
    c.fillStyle = BG; c.fillRect(0, 0, W, H);
    if (st.slide < 1) c.drawImage(homeCv, -st.slide * W * 0.3, 0);
    if (st.slide > 0) {
      c.fillStyle = `rgba(0,0,0,${(st.slide * 0.5 * (st.slide < 1)).toFixed(3)})`; c.fillRect(0, 0, W, H);
      c.drawImage(workCv, (1 - st.slide) * W, 0);
    }
  };
  const cv = canvasTexture(W, H, (c) => draw(c, screenState(0)));
  const { phone, screen } = await loadPhone('model/iphone.glb', cv.tex);
  const holder = new THREE.Group();
  holder.add(phone);
  const group = new THREE.Group();
  group.position.copy(origin);
  group.add(holder);
  group.visible = false;
  scene.add(group);

  // Ekranın öz koordinatı (canvas px → ekran müstəvisi). 3D hissələr ekrana bağlıdır, telefonla hərəkət edir.
  const { width: SW, height: SH } = screen.geometry.parameters;
  const kx = SW / W;
  const local = (px, py, z = 0) => new THREE.Vector3((px / W - 0.5) * SW, (0.5 - py / H) * SH, z);

  // Video: ekrandakı kiçik şəkil 3D çıxır, böyüyür, oynayır
  const v = UI.video;
  const heroTex = new THREE.VideoTexture(hero);
  heroTex.colorSpace = THREE.NoColorSpace;
  const vw = v.w * kx, vh = v.h * kx;
  const video = new THREE.Mesh(new THREE.PlaneGeometry(vw, vh), texMaterial(heroTex, { size: [vw, vh], radius: 26 * kx }));
  video.renderOrder = ON_TOP;
  const videoShadow = new THREE.Mesh(new THREE.PlaneGeometry(vw * 1.5, vh * 1.6), shadowMaterial(0.5));
  const videoHome = local(v.x + v.w / 2, v.y + v.h / 2, 0.0003);
  screen.add(video, videoShadow);

  // İstirahət pəncərəsi
  let restLeft = -1;
  const restCt = canvasTexture(REST_PX.w, REST_PX.h, (c, w, h) => drawRest(c, w, h, 90));
  const rw = 680 * kx, rh = rw * REST_PX.h / REST_PX.w;
  const rest = new THREE.Mesh(new THREE.PlaneGeometry(rw, rh), texMaterial(restCt.tex, { transparent: true }));
  rest.renderOrder = ON_TOP;
  const restShadow = new THREE.Mesh(new THREE.PlaneGeometry(rw * 1.4, rh * 1.4), shadowMaterial(0.55));
  const restHome = local(W / 2, H - 170 - REST_PX.h * 680 / 720 / 2, 0);
  screen.add(rest, restShadow);

  // 3D ikonlar: [növ, ekran nöqtəsi px, tərəf, çıxma anı]
  const rowY = (k) => UI.sets.y + k * UI.sets.rowH + 39;
  const ICONS = [
    ['calendar', [360, UI.week.y + 50], -1, 0.09], ['dumbbell', [606, UI.todayCard.y + 132], 1, 0.12],
    ['play', [360, v.y + v.h / 2], -1, 0.27],
    ...T.sets.map((b, k) => ['check', [634, rowY(k)], 1, b + 0.002]),
    ['timer', [360, 1100], -1, T.sets[0] + 0.03], ['trophy', [360, 640], 1, T.finish[0] + 0.02],
  ].map(([kind, [px, py], side, at], i) => {
    const m = makeIcon(kind);
    screen.add(m);
    return { m, from: local(px, py, 0.001), to: new THREE.Vector3(side * (SW / 2 - 0.008), (0.5 - py / H) * SH + 0.01, 0.038), at, side, i };
  });

  function updateVideo(x, t) {
    const out = phase(x, ...T.pop) * (1 - phase(x, ...T.unpop));
    video.visible = videoShadow.visible = out > 0.001;
    if (!video.visible) return;
    const centre = local(W / 2, H * 0.42, 0);
    video.position.lerpVectors(videoHome, centre, out).setZ(0.0003 + out * 0.03);
    video.scale.setScalar(1 + out * 0.6);
    video.rotation.set(Math.sin(t * 0.7) * 0.03 * out, -0.18 * out, 0);
    videoShadow.position.copy(video.position).setZ(0.0002).add(new THREE.Vector3(0.002 * out, -0.004 * out, 0));
    videoShadow.scale.setScalar(1 + out * 0.5);
    videoShadow.material.uniforms.opacity.value = 0.5 * out;
  }

  function updateRest(x, t) {
    const k = T.sets.findIndex((b, i) => i < 2 && x > b + 0.008 && x < b + 0.115);
    const o = k < 0 ? 0 : phase(x, T.sets[k] + 0.01, T.sets[k] + 0.03) * (1 - phase(x, T.sets[k] + 0.095, T.sets[k] + 0.112));
    rest.visible = restShadow.visible = o > 0.001;
    if (!rest.visible) return;
    const left = Math.max(3, Math.round(90 - phase(x, T.sets[k] + 0.03, T.sets[k] + 0.095) * 87));
    if (left !== restLeft) { restLeft = left; restCt.redraw((c, w, h) => drawRest(c, w, h, left)); }
    rest.position.copy(restHome).add(new THREE.Vector3(0, -(1 - o) * 0.02, 0.0004 + o * 0.016));
    rest.rotation.set(-0.12 * o + Math.sin(t * 0.8) * 0.02 * o, 0.1 * o, 0);
    rest.scale.setScalar(0.85 + 0.15 * o);
    rest.material.uniforms.opacity.value = o;
    restShadow.position.copy(rest.position).setZ(0.0002).add(new THREE.Vector3(0.002, -0.004, 0));
    restShadow.material.uniforms.opacity.value = 0.55 * o;
  }

  function updateIcons(x, t) {
    ICONS.forEach(({ m, from, to, at, side, i }) => {
      const fly = phase(x, at, at + 0.028), gone = phase(x, at + 0.12, at + 0.15);
      m.visible = fly > 0 && gone < 1;
      if (!m.visible) return;
      m.position.lerpVectors(from, to, fly);
      m.position.z += Math.sin(Math.PI * fly) * 0.02 - gone * 0.02;
      m.position.y += Math.sin(t * 1.1 + i) * 0.0015 * fly;
      const s = Math.max(1e-3, fly * (1 + 0.25 * Math.sin(Math.PI * fly)) * (1 - gone));
      m.scale.setScalar(s);
      m.rotation.set(Math.sin(t * 0.9 + i) * 0.12, -side * 0.35 + (1 - fly) * Math.PI * 2 * side + Math.sin(t * 0.7 + i) * 0.1, 0);
    });
  }

  let key = '';
  function update(x, t) {
    group.visible = x > 0 && x < 1;
    if (!group.visible) return;
    const st = screenState(x);
    const k = JSON.stringify([Math.round(st.slide * 30), st.done, Math.round(st.finished * 20),
      st.tap && [Math.round(st.tap.on * 10), Math.round(st.tap.press * 10), st.tap.y]]);
    if (k !== key) { key = k; cv.redraw((c) => draw(c, st)); }
    const enter = phase(x, ...T.enter), exit = phase(x, ...T.exit), inv = 1 - enter;
    holder.position.set(exit * 0.5, -inv * 1.4 - exit * 1.6 + Math.sin(t * 1.0) * 0.01, inv * 0.25 - exit * 0.4);
    holder.rotation.set(-inv * 0.7 + exit * 0.5 + Math.sin(t * 0.8) * 0.015, yawAt(x) - inv * 0.5 + Math.sin(t * 0.5) * 0.03, inv * 0.15);
    updateVideo(x, t);
    updateRest(x, t);
    updateIcons(x, t);
  }

  /** Kamera açarları üçün: telefonu sakit pozaya qoyur, ekran nöqtəsinin dünya yerini verir */
  function at(px, py) {
    holder.position.set(0, 0, 0); holder.rotation.set(0, 0, 0);
    group.updateMatrixWorld(true);
    return screen.localToWorld(local(px, py, 0));
  }
  const worldW = SW * phone.scale.x, worldH = SH * phone.scale.x;
  return { update, at, size: { W, H }, w: worldW, h: worldH, center: origin.clone() };
}
