// 05 — Sonsuz video divarı: ekranlar kadrın hər tərəfindən kənara çıxır və sıra-sıra axır, heç yerdə sonu görünmür.
// Aydınlıq: ön ekran öz videosu; onun ətrafı (kamera yaxından keçir) 4K mənbədən ayrıca mozaika; uzaqdakılar 3 mozaika.
// Düzülüş media/divar-duzulus.js-dədir (proses-3d/divar_aydin.py: eyni çəkilişin hissələri bir-birindən uzaq).
import * as THREE from 'three';
import { instancedScreens, fovFromHorizontal, motion } from './util.js';

const SCREEN = { w: 1.6, h: 0.9 }, GAP = 0.14, BORDER = 0.025;
const AROUND = { cols: 12, rows: 18 };                    // ön ekrandan hər tərəfə neçə ekran (dik telefon ekranı da dolsun)
const REPEAT_SHIFT = 5;                                   // düzülüş təkrarlananda sütun sürüşməsi: eyni videolar üst-üstə düşmür
const PRIME_MS = 1500;                                    // video işə düşməsə (iPhone enerji rejimi) bundan çox gözləmə
const DRIFT = { reach: 4, period: 75 };                   // sıraların axını: ən çox neçə ekran, bir dövr (s)

// Videolar ilk ekranda yüklənmir (A5): preload="none", stansiyadan bir az əvvəl arm() yükləyir,
// yalnız divar/panel kadrdadırsa oynayır (setPlaying).
function makeVideo(src) {
  const v = document.createElement('video');
  v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true;
  v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
  v.preload = 'none'; v.crossOrigin = 'anonymous'; v.src = src;
  return v;
}

/** near: yalnız divarda lazım olanlar (laptop ekranı yalnız uzaq mozaikaları işlədir) */
function videoControl(far, near) {
  const videos = [...far, ...near];
  let armed = false, active = [];
  const play = (list) => list.forEach((v) => v.play().catch(() => {}));   // iOS enerji rejimi rədd edə bilər
  /** yükləməyə başla (oynatmadan) */
  const arm = () => {
    if (armed) return;
    armed = true;
    videos.filter((v) => !v.src.startsWith('blob:')).forEach((v) => { v.preload = 'auto'; v.load(); });   // blob: yukle.js artıq açıb
  };
  const hero = near.slice(-1);
  const LISTS = { wall: videos, laptop: far, panel: hero };
  /** 'wall': hamısı, 'laptop': uzaq mozaikalar, 'panel': yalnız telefondakı video (divar dumandadır), null: dayandır. */
  const setPlaying = (mode) => {
    const want = LISTS[mode] || [];
    if (want === active || (!want.length && !active.length)) return;
    if (want.length) arm();
    active.filter((v) => !want.includes(v)).forEach((v) => v.pause());
    play(want.filter((v) => !active.includes(v)));
    active = want;
  };
  /** Pərdə arxasında: hər video bir-bir işə düşür ki, dekoder hazır olsun; rest() sonra başa qaytarıb dayandırır. */
  const prime = async () => {
    for (const v of videos) await Promise.race([v.play().catch(() => {}), new Promise((ok) => setTimeout(ok, PRIME_MS))]);
  };
  const rest = () => videos.filter((v) => !active.includes(v)).forEach((v) => { v.pause(); v.currentTime = 0; });
  /** toxunuşla yenidən cəhd (iOS: istifadəçi jesti lazımdır) */
  const retry = () => play(active);
  return { arm, setPlaying, retry, prime, rest };
}

/**
 * Video teksturu növbə ilə yenilənir: beş böyük video eyni kadrda GPU-ya getsə, həmin kadr gecikir.
 * THREE.VideoTexture bunu idarə etməyə qoymur, ona görə adi teksturdur və needsUpdate-i yalnız növbə qoyur.
 */
const UPLOADS_PER_FRAME = 2;
const queue = [], polled = [];                            // polled: requestVideoFrameCallback olmayan köhnə brauzer
function uploadNext() {
  polled.forEach(([v, ready]) => { if (!v.paused) ready(); });
  queue.splice(0, UPLOADS_PER_FRAME).forEach((t) => { t.needsUpdate = true; });
}
function trackFrames(v, t) {
  const ready = () => { if (v.readyState >= 2 && !queue.includes(t)) queue.push(t); };
  if (!v.requestVideoFrameCallback) { polled.push([v, ready]); v.addEventListener('loadeddata', ready); return; }
  const next = () => { ready(); v.requestVideoFrameCallback(next); };
  v.requestVideoFrameCallback(next);
}

function videoTexture(v) {
  const t = new THREE.Texture(v);
  t.isVideoTexture = true; t.update = () => {};           // three.js-in video yolu (hazır yaddaşa yazır), vaxtı isə bizim növbə seçir
  trackFrames(v, t);
  t.colorSpace = THREE.NoColorSpace;          // sRGB dəyərləri olduğu kimi çıxır
  t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false;
  return t;
}

export function buildWall(scene, meta, mediaBase) {
  const [heroCol, heroRow] = meta.hero;
  const pitch = { x: SCREEN.w + GAP, y: SCREEN.h + GAP };
  const radius = meta.cols * pitch.x / 2.5;
  const step = pitch.x / radius;                          // qonşu sütunlar arası bucaq
  const rowY = (r) => 0.75 + r * pitch.y;
  const angleOf = (c) => (c - (meta.cols - 1) / 2) * step;
  const heroAngle = angleOf(heroCol);
  const heroPos = new THREE.Vector3(radius * Math.sin(heroAngle), rowY(heroRow), -radius * Math.cos(heroAngle));

  // Telefon: bütün uzaq kliplər bir yüngül videoda (ekranda hər biri ≤ 160 px), yaxındakılar isə aydın mozaikada
  const kind = innerWidth < innerHeight ? 'phone' : 'desk';
  const near = meta.near[kind], far = meta.far[kind];
  const farVideos = far.atlases.map((f) => makeVideo(`${mediaBase}/${f}`));
  const nearVideo = makeVideo(`${mediaBase}/${near.src}`);
  const heroVideo = makeVideo(`${mediaBase}/${meta.heroSrc}`);
  const atlasTex = farVideos.map(videoTexture);

  const mod = (a, n) => ((a % n) + n) % n;
  /** Düzülüş hər tərəfə təkrarlanır; ön ekranın təkrarları adi klip göstərir. */
  const clipAt = (c, r) => {
    const col = mod(c + REPEAT_SHIFT * Math.floor(r / meta.rows), meta.cols);
    const i = meta.layout[mod(r, meta.rows) * meta.cols + col];
    return i < 0 ? meta.layout[mod(r + 5, meta.rows) * meta.cols + col] : i;
  };
  const screenAt = (c, r) => ({ angle: angleOf(c), y: rowY(r), dir: mod(r, 2) ? -1 : 1 });
  const px = (x, y, w, h, W, H) => [(x + 1) / W, 1 - (y + h - 1) / H, (w - 2) / W, (h - 2) / H];   // 1 px içəri: qonşu kafel sızmır
  const per = far.gridCols * far.gridRows;
  const farRect = (i) => {
    const k = i % per, w = far.w / far.gridCols, h = far.h / far.gridRows;
    return px((k % far.gridCols) * w, Math.floor(k / far.gridCols) * h, w, h, far.w, far.h);
  };
  /** Klipin videosu və oradakı yeri (laptop ekranındakı kiçik şəkillər üçün) */
  const clipTex = (i) => ({ tex: atlasTex[Math.floor(i / per)], rect: farRect(i) });

  const group = new THREE.Group(), mats = [];
  const addScreens = (tex, list) => {
    if (!list.length) return null;
    const mesh = instancedScreens(tex, list, { w: SCREEN.w, h: SCREEN.h, border: BORDER, radius });
    mats.push(mesh.material); group.add(mesh);
    return mesh;
  };
  const farScreens = (cells) => atlasTex.forEach((tex, a) => {
    addScreens(tex, cells.filter(([c, r]) => Math.floor(clipAt(c, r) / per) === a)
      .map(([c, r]) => ({ ...screenAt(c, r), rect: farRect(clipAt(c, r)) })));
  });

  const nearCells = new Set(near.tiles.map(([c, r]) => `${c},${r}`));
  const cells = [];
  for (let r = heroRow - AROUND.rows; r <= heroRow + AROUND.rows; r++) {
    for (let c = heroCol - AROUND.cols; c <= heroCol + AROUND.cols; c++) {
      if (!(c === heroCol && r === heroRow) && !nearCells.has(`${c},${r}`)) cells.push([c, r]);
    }
  }
  farScreens(cells);
  const heroTex = videoTexture(heroVideo);
  addScreens(heroTex, [{ ...screenAt(heroCol, heroRow), rect: [0, 0, 1, 1] }]);
  const nearMesh = addScreens(videoTexture(nearVideo),
    near.tiles.map(([c, r, x, y, w, h]) => ({ ...screenAt(c, r), rect: px(x, y, w, h, near.w, near.h) })));
  // Cihaz böyük videonu aça bilmirsə, həmin ekranlar boş qalmır: uzaq mozaikadan göstərilir
  nearVideo.addEventListener('error', () => {
    if (!nearMesh.visible) return;
    nearMesh.visible = false;
    farScreens(near.tiles.map(([c, r]) => [c, r]));
  });
  scene.add(group);

  /** h: 0 = görünür, 1 = dumanda tam gizli (plan stansiyasının arxasını təmiz saxlayır). */
  const setHaze = (h) => {
    mats.forEach((m) => { m.uniforms.haze.value = h; });
    group.visible = h < 0.999;
  };

  /** Axın: qonşu sıralar əks tərəfə sürüşür. on 0..1: yaxın planda dayanır, kamera uzaqlaşanda açılır. */
  let flow = 0;
  const update = (on, dt) => {
    uploadNext();
    if (on > 0 && !motion.reduce) flow += dt; else flow = 0;
    const shift = on * DRIFT.reach * step * Math.sin(flow * 2 * Math.PI / DRIFT.period);
    mats.forEach((m) => { m.uniforms.shift.value = shift; });
  };

  /** Kamera açarları: ön ekran yaxından → düz geri → ətrafı açılır → hər tərəf video. */
  const keys = (aspect) => {
    const inward = new THREE.Vector3(-Math.sin(heroAngle), 0, Math.cos(heroAngle));
    const fov0 = fovFromHorizontal(48.5, aspect);
    const vf = THREE.MathUtils.degToRad(fov0), hf = 2 * Math.atan(Math.tan(vf / 2) * aspect);
    const d0 = Math.max((SCREEN.w / 2 * 1.06) / Math.tan(hf / 2), (SCREEN.h / 2 * 1.25) / Math.tan(vf / 2));
    const back = (d, rise) => ({ pos: heroPos.clone().addScaledVector(inward, d).add(new THREE.Vector3(0, rise, 0)),
      look: heroPos.clone().add(new THREE.Vector3(0, rise, 0)), fov: fovFromHorizontal(69, aspect) });
    const far = aspect < 1 ? 0.95 : 1.1;
    return [
      { pos: heroPos.clone().addScaledVector(inward, d0), look: heroPos.clone(), fov: fov0 },
      { pos: heroPos.clone().addScaledVector(inward, d0 + 0.35), look: heroPos.clone(), fov: fov0 },
      back(far * radius, 0.3), back((far + 0.12) * radius, 0.5),
    ];
  };

  const nearList = [nearVideo, heroVideo];
  return { videos: [...farVideos, ...nearList], clipTex, heroTex, keys, setHaze, update, ...videoControl(farVideos, nearList) };
}
