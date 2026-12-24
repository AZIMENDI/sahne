// "Səni məqsədə necə çatdırırıq?" — bir davamlı 3D dünya. Kamera stansiyadan stansiyaya kəsilmədən uçur:
// 01 Zəng (z≈40) → 02 Analiz (z≈30) → laptop (z≈21.6): 03 Plan ekranda qurulur, kartlar ekrandan çıxır →
// 04 Qidalanma ekranda qurulur, 46 dieta ekrandan uçub sıraya düzülür (z≈15→3) → 05 Video divarı (qövs, mərkəz 0) →
// 06 Panel: divarın qarşısında telefon (z≈−3.4) → 07 Nəticə: iki üzlü əvvəl/sonra kartları (z≈−5.2) →
// 07 · Azimandi Team: Ceyhunun kartı 3D-dən DOM-a keçib komanda sırasına oturur, kadr mürəkkəbə batır (komanda.js).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clamp, fitDistance, lerp, loadImage, phase, smooth, setStyle, motion, PAL, FOG } from './util.js';
import { pacer, pixelRatio, onQuality } from './kadr.js';
import { buildWall } from './divar.js';
import { buildZeng, CARD, slots } from './zeng.js';
import { buildAnaliz } from './analiz.js';
import { buildPlan, DAY } from './plan.js';
import { buildDieta } from './dieta.js';
import { buildYemek } from './yemek.js';
import { buildLaptop, preloadLaptop } from './laptop.js';
import { preloadPhone } from './telefon.js';
import { buildEkran } from './ekran.js';
import { buildPanel } from './panel.js';
import { buildNetice } from './netice.js';
import { buildKomanda } from './komanda.js';

window.__sahneBoot = true;              // index.html: modul yüklənməsə (CDN) → body.no3d (A6)

const MEDIA = 'media';
const S1 = new THREE.Vector3(0, 1.6, 40);
const S2 = new THREE.Vector3(0, 1.7, 30);
const LAP = new THREE.Vector3(0, 1.0, 21.6);          // laptopun gövdəsi
const S3 = new THREE.Vector3(0, 1.75, 22.6);          // plan kartlarının sırası (laptopun qarşısında)
const S4 = new THREE.Vector3(-0.6, 1.7, 15.5);
const P6 = new THREE.Vector3(0, 1.9, -3.4);           // 06: telefon divarın qarşısında
const R8 = new THREE.Vector3(0, 1.75, -5.2);          // 07: nəticə kartları
// Zaman xətti (svh ilə): 01–02 (köhnə [0, SPLIT]) | 03 Plan | 04 Qidalanma | 05 (köhnə [SPLIT, 1]) | 06 Panel | 07 Nəticə | Team.
// 01–02 və 05 "köhnə vaxt"da yazılıb; yazısız keçidlər sıxılır (L5): WARP = [köhnə o, svh], stansiyalar öz yerini saxlayır.
const SPLIT = 0.56;
const WARP_A = [[0, 0], [0.08, 80], [0.2, 250], [0.32, 350], [0.5, 580], [0.56, 630]];   // zəng · fayllar · yol (sıxıldı) · analiz · laptopa uçuş (sıxıldı)
const WARP_B = [[0.56, 0], [0.575, 30], [0.62, 100], [0.68, 210], [0.92, 410], [1, 530]];   // yaxınlaşma · qəhrəman ekran · geri çəkilmə (sıxıldı) · divar
const SVH = { a: WARP_A.at(-1)[1], plan: 560, diet: 660, yem: 220, b: WARP_B.at(-1)[1], pan: 600, res: 520, team: 480 };
const TOTAL = Object.values(SVH).reduce((s, v) => s + v, 0);    // .scene hündürlüyü buradan qoyulur
const A1 = SVH.a / TOTAL, P1 = (SVH.a + SVH.plan) / TOTAL, D1 = (SVH.a + SVH.plan + SVH.diet) / TOTAL;
const Y1 = (SVH.a + SVH.plan + SVH.diet + SVH.yem) / TOTAL;
const B1 = (SVH.a + SVH.plan + SVH.diet + SVH.yem + SVH.b) / TOTAL, Q1 = B1 + SVH.pan / TOTAL;
/** hissə-hissə xətti: knots [[x, y]…] üzrə col i → col j */
const warp = (pts, x, i, j) => {
  let k = 1;
  while (k < pts.length - 1 && x > pts[k][i]) k++;
  const a = pts[k - 1], b = pts[k];
  return a[j] + (b[j] - a[j]) * clamp((x - a[i]) / (b[i] - a[i]), 0, 1);
};
const toOld = (p) => (p < A1 ? warp(WARP_A, p * TOTAL, 1, 0) : p < Y1 ? SPLIT : p < B1 ? warp(WARP_B, (p - Y1) * TOTAL, 1, 0) : 1);
const toNew = (o) => (o <= SPLIT ? warp(WARP_A, o, 0, 1) / TOTAL : Y1 + warp(WARP_B, o, 0, 1) / TOTAL);
const ql = (x) => B1 + x * (Q1 - B1), qlIn = (p) => (p - B1) / (Q1 - B1);     // 06 daxilində 0..1
const R1 = Q1 + SVH.res / TOTAL;
const rl = (x) => Q1 + x * (R1 - Q1), rlIn = (p) => (p - Q1) / (R1 - Q1);      // 07 daxilində 0..1
const tl = (x) => R1 + x * (1 - R1), tlIn = (p) => clamp((p - R1) / (1 - R1), 0, 1);   // Team daxilində 0..1
const NETICE = { flip: [[0.3, 0.42], [0.56, 0.68]], badges: [0.8, 0.9] };
const pl = (x) => A1 + x * (P1 - A1);                    // 03 daxilində 0..1
const plIn = (p) => (p - A1) / (P1 - A1);
const dl = (x) => P1 + x * (D1 - P1);                    // 04 daxilində 0..1
// laptop: qapaq açılır → ekran yanır → panel yüklənir → 03 plan → 04 qidalanma (ekran.js-in vaxtları)
const LID = [pl(0.02), pl(0.12)], LIGHT = [pl(0.095), pl(0.13)];
const LAP_IN = [toNew(0.52), pl(0.06)];                  // laptop 02-dən çıxanda əyilmiş halda qalxıb düzəlir (L2)
const SCREEN = { boot: [pl(0.11), 0], plan: [pl(0.17), pl(0.62)], diet: [dl(0.02), dl(0.5)] };
const yl = (x) => D1 + x * (Y1 - D1);                    // 04b (70 yemək) daxilində 0..1
const WALL_FLOW = [toNew(0.78), toNew(0.92)];              // kamera uzaqlaşanda ekran sıraları axmağa başlayır
const VIDEO_ARM = dl(0.4);                               // videolar divardan ~6 ekran əvvəl yüklənir (A5)
// Yazı blokları: [görünməyə başlayır, tam, sönməyə başlayır, yox] — ardıcıl bloklar arası ≤ ~40svh yazısız
const COPY = [
  { id: 'c01', r: [0, 0.02, 0.2, 0.24].map(toNew) },
  { id: 'c02', r: [0.255, 0.285, 0.52, 0.56].map(toNew) },
  { id: 'c03', r: [0.01, 0.06, 0.91, 0.97].map(pl) },
  { id: 'c04a', r: [0, 0.05, 0.5, 0.56].map(dl) },
  { id: 'c04', r: [0.58, 0.64, 0.94, 1].map(dl) },
  { id: 'c04b', r: [0.06, 0.18, 0.9, 1].map(yl) },
  { id: 'c05a', r: [0.566, 0.59, 0.8, 0.84].map(toNew) },
  { id: 'c05b', r: [toNew(0.84), toNew(0.88), ql(0.02), ql(0.07)] },
  { id: 'c06', r: [0.1, 0.16, 0.91, 0.98].map(ql) },
  { id: 'c08a', r: [0, 0.06, 0.7, 0.76].map(rl) },
  { id: 'c08b', r: [rl(0.8), rl(0.86), tl(0.03), tl(0.1)] },
];
// Kamera açarlarının scroll yerləri (keys() ilə eyni sıra; 01 telefonla başlayır, uzaq açar yoxdur)
const KEY_P = [...[0.08, 0.2, 0.27, 0.32, 0.4, 0.46, 0.52].map(toNew), ...[0.07, 0.14, 0.22, 0.5, 0.6, 0.72, 0.79, 0.84, 0.95].map(pl),
  ...[0.06, 0.4, 0.53, 0.64, 0.82, 0.95].map(dl), ...[0.3, 0.8].map(yl), ...[0.575, 0.62, 0.68, 0.92, 1].map(toNew),
  ...[0.06, 0.13, 0.25, 0.36, 0.52, 0.64, 0.76, 0.86].map(ql), ...[0.1, 0.24, 0.42, 0.5, 0.68, 0.84, 1].map(rl), tl(0.3)];

const TALL_X = { lib: 620, slot: 1190 };                // portret laptop kadrlarının mərkəzi (ekran canvas px, L15)
const FONTS = ['400 40px Onest', '500 40px Onest', '600 40px Onest'];
const IMAGES = ['img/ceyhun_on.jpg', 'img/ceyhun_arxa.jpg', 'img/yemek_atlas.webp', 'img/hereket_atlas.jpg', 'img/netice_on_sonra.jpg', 'img/netice_arxa_sonra.jpg'];
const PHONE_GLB = 'model/iphone.glb';

const sceneEl = document.getElementById('scene');
sceneEl.style.height = TOTAL + (CSS.supports('height', '1svh') ? 'svh' : 'vh');   // index.html-dəki ehtiyat dəyərlə eyni

let renderer = null;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(FOG.color, FOG.near, FOG.far);
const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 300);

/** Krem fon: yuxarı açıq, üfüqdə isti bej (kameranı izləyən böyük kürə). */
function addSky() {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(PAL.sky) }, hor: { value: FOG.color } },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 top, hor; varying vec3 vD;
      void main(){ gl_FragColor = vec4(mix(hor, top, smoothstep(-0.05, 0.45, vD.y)), 1.0); }`,
  }));
  sky.renderOrder = -10;
  scene.add(sky);
  return sky;
}

function addFloor() {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { cam: { value: new THREE.Vector3() }, col: { value: new THREE.Color(PAL.floor) }, hor: { value: FOG.color }, op: { value: 1 } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vW; uniform vec3 cam, col, hor; uniform float op;
      void main(){ float d = length(vW - cam);
        vec3 c = mix(col, hor, clamp((d - ${FOG.near.toFixed(1)}) / ${(FOG.far - FOG.near).toFixed(1)}, 0.0, 1.0));
        gl_FragColor = vec4(c, 0.82 * op); }`,
  }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.002;
  scene.add(floor);
  return floor;
}

function addLights() {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.62;                       // kino-isiq: pulsuz ambient az — kölgə formanı göstərsin
  const key = new THREE.DirectionalLight(0xffeed6, 2.6);
  key.position.set(-3, 6, 48);
  scene.add(key, new THREE.HemisphereLight(0xfffaf0, 0xcfc1a6, 0.42));
}

/** Bütün yol boyu zəif isti toz: kamera hərəkət edəndə dərinlik (parallaks) hiss olunur. */
function addDust(count = 700) {
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 22;
    pos[i * 3 + 1] = 0.2 + Math.random() * 9;
    pos[i * 3 + 2] = -14 + Math.random() * 64;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { pr: { value: 1 } },
    vertexShader: `uniform float pr; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); float d = -mv.z;
        vA = smoothstep(0.4, 2.5, d) * (1.0 - smoothstep(8.0, 26.0, d));
        gl_PointSize = clamp(3.0 * pr * (6.0 / d), 1.0, 9.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA;
      void main(){ float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(0.72, 0.58, 0.28, (1.0 - smoothstep(0.15, 0.5, r)) * vA * 0.3); }`,
  });
  scene.add(new THREE.Points(geo, mat));
  return mat;
}

/** Kamera açarları (ekran nisbətinə görə): telefon → kartlar → yol → ön şəkil → arxa şəkil → plan → divar. */
function keys(aspect, wall, analiz, plan, dieta, yemek, ekran, netice, panel) {
  const fov = aspect < 1 ? 52 : 40;
  const vf = THREE.MathUtils.degToRad(fov);
  const shot = (center, w, h, fillW, fillH, lift, extra = 0) => {
    const d = fitDistance(w, h, fillW, fillH, fov, aspect) + extra;
    const visH = 2 * d * Math.tan(vf / 2);
    return { pos: center.clone().add(new THREE.Vector3(0, -lift * visH, d)), look: center.clone().add(new THREE.Vector3(0, -lift * visH, 0)), fov };
  };
  const sl = slots(aspect);
  const spanX = Math.abs(sl[1].pos.x) * 2 + CARD.w, spanY = sl[0].pos.y - sl[3].pos.y + CARD.h;
  const midY = (sl[0].pos.y + sl[3].pos.y) / 2;
  const phone = shot(S1, 0.5, 1.04, 0.8, 0.58, 0.17);
  const cards = shot(S1.clone().add(new THREE.Vector3(0, midY, -0.45)), spanX, spanY, 0.92, 0.6, 0.16);
  cards.pos.x += 0.12;
  const [fr, bk] = analiz.photos;
  const both = aspect >= 1;
  const frontShot = both ? shot(S2, fr.w * 2 + 0.15, 1, 0.8, 0.56, 0.18) : shot(fr.target, fr.w, 1, 0.9, 0.55, 0.2);
  const backShot = both ? shot(S2, fr.w * 2 + 0.15, 1, 0.8, 0.56, 0.18, -0.25) : shot(bk.target, bk.w, 1, 0.9, 0.55, 0.2);
  // Dayanacaqda da kamera yavaş irəliləyir + bir az yana sürüşür (kadr donmur)
  const push = (k, dz) => ({ ...k, pos: k.pos.clone().add(new THREE.Vector3(dz * 0.35, 0, -dz)) });
  const road = { pos: new THREE.Vector3(0, 2.3, 37.2), look: S2.clone(), fov };   // masanı uzaqdan görür
  // 03/04 laptop: uzaqdan açılış → yan tərəfə dolanma → ekrana yaxın (bir az yandan: 3D) → Göndər
  const scr = ekran.at(ekran.size.CW / 2, ekran.size.CH / 2);
  const lapWide = { pos: LAP.clone().add(new THREE.Vector3(-1.5, 1.0, 2.4)), look: LAP.clone().add(new THREE.Vector3(0, 0.35, 0)), fov };
  const lapOrbit = { pos: LAP.clone().add(new THREE.Vector3(0.8, 0.75, 1.7)), look: scr.clone(), fov };
  // ekranın bir hissəsinə yaxın (cx: canvas x), bir az yandan baxış (dx). Portretdə kadr bir sütuna mərkəzlənir, az kiçilir (L15):
  // ya kitabxana (x 36–640) tam, ya da gün/öğün sütunu (706–1674, "2050 kkal" və Göndər daxil) tam görünür.
  const tall = aspect < 1;
  const work = (cx, dx) => {
    const x = tall ? (cx < ekran.size.CW / 2 ? TALL_X.lib : TALL_X.slot) : cx;
    const s = shot(ekran.at(x, 560), ekran.w * (tall ? 0.64 : 0.58), ekran.h * 0.7, tall ? 0.95 : 0.98, 0.48, 0.17);
    s.pos.x += dx * (tall ? 0.6 : 1); s.pos.y += 0.06;
    return s;
  };
  const send = { pos: scr.clone().add(new THREE.Vector3(0.35, 0.35, 1.9)), look: scr.clone().add(new THREE.Vector3(0.1, 0.15, 0)), fov };
  // 04: dietalar ekrandan uçur — kamera yuxarıdan-arxadan laptopu və axını birlikdə görür
  const away = { pos: scr.clone().add(new THREE.Vector3(1.3, 1.1, 2.4)), look: scr.clone().add(new THREE.Vector3(-0.4, 0.4, -2.8)), fov };
  // 03: dəstəyə baxış → 1-ci gündən 7-ci günə qədər kartların yanından keçid (bir az yandan: dərinlik)
  const stackShot = shot(S3, DAY.w * 1.6, DAY.h * 1.25, 0.8, 0.5, 0.12);
  const day = (k) => { const s = shot(plan.cardCenter(k), DAY.w, DAY.h, 0.72, 0.44, 0.2); s.pos.x -= 0.3; return s; };
  // 04: birinci kartların yanından başlayır → peak week → kütlənin sonu (kamera sıranın sağında)
  const along = (i, drop = 0.5) => ({ pos: dieta.top(i).add(new THREE.Vector3(1.75, 0.2, 0.8)), look: dieta.top(Math.min(i + 2, dieta.count - 1)).add(new THREE.Vector3(0, -drop, 0)), fov });
  // 04b: yeməklərin spiralı — kamera kənardan aşağıdan yuxarı qalxır
  const crane = (y, lookY) => ({ pos: yemek.at(y).add(new THREE.Vector3(4.2, 0, 5.2)), look: yemek.at(lookY), fov });
  const [h0, h1, wide, wider] = wall.keys(aspect);
  // Divara yaxınlaşma: kamera qəhrəman ekranın qarşısından gəlir (divarın arxasına keçmir)
  const inward = h0.pos.clone().sub(h0.look).normalize();
  const approach = { pos: h0.look.clone().addScaledVector(inward, 6).add(new THREE.Vector3(0, 0.6, 0)), look: h0.look.clone(), fov: h0.fov };
  // 06: telefon yuxarıdan-yandan → sola → sağa dolanır (3D) → mərkəzdə yaxın
  const ph = (dx, dy, extra) => { const s = shot(P6, 0.5, 1.04, 0.8, 0.56, 0.13, extra); s.pos.x += dx; s.pos.y += dy; return s; };
  // telefon ekranının bir hissəsinə yaxın (py: canvas px), bir az yandan
  const near = (py, dx) => { const s = shot(panel.at(panel.size.W / 2, py), panel.w * 1.08, panel.h * 0.46, 0.96, 0.5, 0.17); s.pos.x += dx; return s; };
  // 07: iki kart → öndən kart (çevrilir) → arxadan kart (çevrilir) → ikisi birlikdə + çiplər
  const card = (i, extra = 0) => shot(netice.cardCenter(i), 0.75, 1.1, 0.86, 0.56, 0.16, extra);
  const pair = (extra = 0) => shot(R8.clone().add(new THREE.Vector3(0, 0.12, 0)), netice.span, 1.5, 0.92, 0.6, 0.15, extra);
  return [phone, cards, road, frontShot, push(frontShot, 0.3), backShot, push(backShot, 0.3), lapWide, lapOrbit, work(640, -0.16), work(1060, 0.12), send, stackShot, push(stackShot, 0.25), day(0), day(6),
    work(1080, 0.16), work(680, -0.1), away, along(0), along(31), along(42, 0.9), crane(0.15, 0.4), crane(0.75, 0.7), approach, h0, h1, wide, wider,
    ph(0.45, 0.3, 0.5), near(420, 0.12), near(820, -0.1), ph(0.38, 0.12, 0.05), near(1170, 0.12), ph(-0.3, 0.05, -0.05), near(1200, -0.1), ph(0, 0, -0.08),
    pair(0.6), card(0), card(0, -0.1), card(1), card(1, -0.1), pair(), pair(-0.2), pair(-0.32)];
}

function curveOf(points) {
  return new THREE.CatmullRomCurve3(points, false, 'centripetal');
}

/** Bütün yükləmələr eyni anda başlayır (A5): şriftlər, 6 şəkil, iPhone GLB (bir dəfə), MacBook GLB. */
async function loadAssets() {
  preloadPhone(PHONE_GLB).catch(() => {});                 // xəta sonra buildZeng-də tutulur
  preloadLaptop().catch(() => {});
  const [, imgs] = await Promise.all([Promise.all(FONTS.map((f) => document.fonts.load(f))), Promise.all(IMAGES.map(loadImage))]);
  return imgs;
}

/** Başlıq söz-söz açılır (fitonist kimi): hər söz öz span-ında */
function splitWords(h) {
  const walk = (node) => [...node.childNodes].forEach((n) => {
    if (n.nodeType === 3) {
      const frag = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.append(part); return; }
        const sp = document.createElement('span'); sp.className = 'w'; sp.textContent = part; frag.append(sp);
      });
      n.replaceWith(frag);
    } else walk(n);
  });
  walk(h);
  return [...h.querySelectorAll('.w')];
}

const copyState = (p, [a, b, c, d]) => (p < a || p > d ? 0 : p < b ? smooth((p - a) / (b - a)) : p > c ? 1 - smooth((p - c) / (d - c)) : 1);

/** Yazı bloku: söz-söz bulanıqdan açılır; azaldılmış hərəkətdə yalnız opacity. Dəyişməyibsə heç nə yazılmır. */
function makeCopy(c) {
  const el = document.getElementById(c.id);
  return { ...c, el, words: splitWords(el.querySelector('h3')), rest: [...el.querySelectorAll('small, p')], v: -1, pos: el.classList.contains('t') ? 't' : 'b' };
}
function renderCopy(b, v) {
  if (v === b.v) return;
  b.v = v;
  const on = v > 0, still = motion.reduce;
  setStyle(b.el, 'opacity', on ? '1' : '0');
  b.el.classList.toggle('live', on);                      // will-change yalnız aktiv blokda
  if (!on) return;
  setStyle(b.el, '--v', v.toFixed(3));
  const n = b.words.length;
  b.words.forEach((w, i) => {
    const wv = clamp(v * (1 + n * 0.14) - i * 0.14, 0, 1);
    setStyle(w, 'opacity', wv.toFixed(3));
    setStyle(w, 'transform', still ? 'none' : `translate3d(0, ${((1 - wv) * 0.45).toFixed(3)}em, 0)`);
    setStyle(w, 'filter', still || wv >= 0.999 ? 'none' : `blur(${((1 - wv) * 8).toFixed(2)}px)`);
  });
  const rv = clamp(v * 1.6 - 0.45, 0, 1);
  b.rest.forEach((e) => { setStyle(e, 'opacity', rv.toFixed(3)); setStyle(e, 'transform', still ? 'none' : `translate3d(0, ${((1 - rv) * 12).toFixed(1)}px, 0)`); });
}

/** WebGL və ya yükləmə alınmasa: yazılar oxunaqlı statik sütun kimi görünür (A6) */
function fallback(err) {
  document.body.classList.add('no3d');
  document.body.classList.remove('ready');
  sceneEl.style.height = '';                               // əvvəl/sonra şəkilləri index.html-də (.no3d-pair) hazırdır
  console.error('3D səhnə yüklənmədi, statik görünüş:', err);
}

async function buildWorld(canvas, imgs) {
  const [front, back, dishes, moves, frontAfter, backAfter] = imgs;
  const sky = addSky();
  const floor = addFloor();
  addLights();
  const dust = addDust();
  const wall = buildWall(scene, window.WALL_META, MEDIA);
  const zeng = await buildZeng(scene, S1, [front, back]);
  const analiz = buildAnaliz(scene, S2, [front, back], zeng);
  const laptop = await buildLaptop(scene, LAP);
  const ekran = buildEkran(laptop.mount, laptop, [moves, dishes], SCREEN, wall.clipTex);
  laptop.update(1, 0, 0);                                   // açıq qapaqla ekranın yeri (kartların mənbəyi)
  laptop.root.updateMatrixWorld(true);
  const screenAt = ekran.at(ekran.size.CW / 2, ekran.size.CH / 2);
  const plan = buildPlan(scene, S3, screenAt);
  const dieta = buildDieta(scene, S4, { rise: [dl(0.58), dl(0.76)], exit: [Y1 - 0.005, Y1 + 0.025], from: screenAt });
  const lastCard = dieta.top(dieta.count - 1);
  const yemek = buildYemek(scene, new THREE.Vector3(lastCard.x, 1.2, lastCard.z - 1.3), lastCard, dishes,
    { out: [dl(0.7), yl(0.55)], exit: [Y1 - 0.004, Y1 + 0.03] });
  const panel = await buildPanel(scene, P6, moves, wall.videos[wall.videos.length - 1], wall.heroTex);
  const netice = buildNetice(scene, R8, [[front, frontAfter], [back, backAfter]], NETICE);
  const komanda = buildKomanda(canvas.parentElement);
  return { sky, floor, dust, wall, zeng, analiz, laptop, ekran, plan, dieta, yemek, panel, netice, komanda };
}

/**
 * Səhnənin ortasında sonradan görünən obyektlər (laptop, panel, kartlar) də yükləmə pərdəsi arxasında hazırlanır:
 * three.js yalnız GÖRÜNƏN obyektlərin shader-ini yığır və teksturu ilk çəkilişdə GPU-ya yükləyir — scroll-da 0.3–0.5 san donma.
 * Burada hamısı müvəqqəti görünən edilir, shader-lər yığılır, teksturlar GPU-ya yüklənir, sonra əvvəlki hala qaytarılır.
 */
async function warmUp() {
  const hidden = [], textures = new Set();
  scene.traverse((o) => {
    if (!o.visible && !o.isLight) { hidden.push(o); o.visible = true; }   // işıq sayı dəyişməsin: shader-lər real halda yığılsın
    for (const m of [].concat(o.material || [])) {
      for (const v of Object.values(m)) if (v && v.isTexture) textures.add(v);
      for (const u of Object.values(m.uniforms || {})) if (u && u.value && u.value.isTexture) textures.add(u.value);
    }
  });
  try { await renderer.compileAsync(scene, camera); } catch (e) { console.warn('compileAsync', e); }
  hidden.forEach((o) => { o.visible = false; });
  for (const t of textures) {
    if (t.isVideoTexture || !t.image) continue;          // video kadrı hələ yoxdur: o öz vaxtında yüklənir
    try { renderer.initTexture(t); } catch (e) { console.warn('initTexture', e); }
  }
}

async function main() {
  const canvas = document.getElementById('cv');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });   // WebGL yoxdursa atır → fallback (heç nə yüklənmir)
  const assets = loadAssets();
  // Öz shader-lərimiz sRGB dəyəri verir (çevrilmə yox); yalnız telefonun PBR materialları çevrilir.
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  const W = await buildWorld(canvas, await assets);
  const { sky, floor, dust, wall, zeng, analiz, laptop, ekran, plan, dieta, yemek, panel, netice, komanda } = W;

  let K = null, posCurve = null, lookCurve = null;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const pr = pixelRatio();
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    dust.uniforms.pr.value = pr;
    camera.aspect = w / h;
    laptop.update(1, 0, 0);                                 // açarlar açıq qapağa görə
    laptop.root.updateMatrixWorld(true);
    K = keys(camera.aspect, wall, analiz, plan, dieta, yemek, ekran, netice, panel);
    posCurve = curveOf(K.map((k) => k.pos));
    lookCurve = curveOf(K.map((k) => k.look));
  }

  /** Scroll payı → əyri üzərində yer: açarlar arası yumşaq (dayanacaqlarda yavaşlayır). */
  const look = new THREE.Vector3();
  function setCamera(p, time) {
    let i = 0;
    while (i < KEY_P.length - 2 && p > KEY_P[i + 1]) i++;
    const lin = clamp((p - KEY_P[i]) / (KEY_P[i + 1] - KEY_P[i]), 0, 1);
    const t = lerp(lin, smooth(lin), 0.6);            // dayanacaqda tam dayanmır
    const u = (i + t) / (K.length - 1);
    camera.position.copy(posCurve.getPoint(u));
    const breathe = motion.reduce ? 0 : 1;             // əl kamerası kimi yüngül nəfəs (azaldılmış hərəkətdə yox)
    camera.position.x += Math.sin(time * 0.37) * 0.018 * breathe;
    camera.position.y += Math.sin(time * 0.29 + 1.3) * 0.012 * breathe;
    lookCurve.getPoint(u, look);
    camera.lookAt(look);
    camera.fov = lerp(K[i].fov, K[i + 1].fov, t);
    camera.updateProjectionMatrix();
    floor.material.uniforms.cam.value.copy(camera.position);
    sky.position.copy(camera.position);
  }

  const blocks = COPY.map(makeCopy);
  const scrims = { b: document.getElementById('scrimB'), t: document.getElementById('scrimT') };
  const progress = () => {
    const r = sceneEl.getBoundingClientRect();
    return clamp(-r.top / (r.height - innerHeight), 0, 1);
  };

  let cur = progress(), last = performance.now(), fromRect = null;   // fromRect: 3D kartın son ekran yeri (Team)
  function render3D(t, dt) {
    const old = toOld(cur);
    zeng.update(old, t, camera.aspect);
    analiz.update(old, t, camera.aspect);
    const light = phase(cur, ...LIGHT);
    laptop.update(phase(cur, ...LID), light, t, phase(cur, ...LAP_IN));
    ekran.update(cur, t, light);
    plan.update(plIn(cur), t);
    dieta.update(cur, t);
    yemek.update(cur, t, camera);
    panel.update(qlIn(cur), t);
    netice.update(rlIn(cur), t);
    // divar: 04-də gizli → 05-də açıq → 06–07-də dumanlı fon (önə çıxan telefon və kartlar)
    wall.setHaze(Math.max(1 - phase(cur, Y1 - 0.012, Y1 + 0.03), 0.75 * phase(cur, B1 - 0.004, ql(0.12)) + 0.13 * phase(cur, Q1, rl(0.1))));
    wall.update(phase(cur, WALL_FLOW[0], WALL_FLOW[1]), dt);
    // divar sonsuzdur: açıq olanda döşəmə yox olur ki, aşağıda da videolar davam etsin
    const op = 1 - phase(cur, Y1 - 0.012, Y1 + 0.03) * (1 - phase(cur, Q1, rl(0.1)));
    floor.material.uniforms.op.value = op; floor.visible = op > 0.001;
    setCamera(cur, t);
  }

  function renderCopies(p) {
    const sc = { b: 0, t: 0 };
    blocks.forEach((b) => {
      const v = copyState(p, b.r);
      renderCopy(b, v);
      sc[b.pos] = Math.max(sc[b.pos], v);
    });
    setStyle(scrims.b, 'opacity', sc.b.toFixed(3));
    setStyle(scrims.t, 'opacity', sc.t.toFixed(3));
  }

  /** Bir kadr. snap: hamarlamadan birbaşa scroll yerinə (səhnədən çıxanda son yazı) */
  function frame(now, snap = false) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const p = progress();
    cur = snap || motion.reduce ? p : cur + (p - cur) * (1 - Math.exp(-dt * 7));
    const u9 = tlIn(cur);
    const onLaptop = cur > SCREEN.boot[0] && cur < SCREEN.diet[0];   // ekrandakı hərəkət kiçik şəkilləri canlı video oynayır
    if (cur > VIDEO_ARM || cur > LAP_IN[0]) wall.arm();
    const onWall = cur > Y1 - 0.012 && u9 < komanda.T.dissolve[1];
    const onPanel = cur > ql(0.12);                      // telefon öndədir, divar 75% dumanda: dörd böyük video boşuna oxunmasın
    wall.setPlaying(snap ? null : onWall ? (onPanel ? 'panel' : 'wall') : onLaptop ? 'laptop' : null);   // laptop və ya divar/panel kadrda olanda
    if (u9 < komanda.T.dissolve[1] + 0.02) {             // Team-də 3D tam örtüləndən sonra çəkmirik
      const t = now / 1000;
      render3D(t, dt);
      netice.hide(0, phase(u9, ...komanda.T.swap));
      if (u9 > 0) {
        camera.updateMatrixWorld();
        fromRect = netice.screenRect(0, camera, canvas.clientWidth, canvas.clientHeight);
      }
      renderer.render(scene, camera);
    }
    komanda.update(u9, dt, fromRect, tlIn(p));
    renderCopies(p);
  }

  // Dövr yalnız səhnə ekrandadırsa işləyir (A9/M12); çıxanda son kadr yazılır, girəndə dt sıfırlanır.
  let running = false, raf = 0, inView = false;
  const due = pacer();
  const loop = (now) => { if (!running) return; if (due(now)) frame(now); raf = requestAnimationFrame(loop); };
  const start = () => {
    if (running || !inView || document.hidden) return;
    running = true; last = performance.now(); raf = requestAnimationFrame(loop);
  };
  const stop = () => { running = false; cancelAnimationFrame(raf); };
  new IntersectionObserver((entries) => {
    inView = entries.at(-1).isIntersecting;
    if (inView) { start(); return; }
    stop();
    frame(performance.now(), true);
    wall.setPlaying(null);
  }, { rootMargin: '0px 0px -1px 0px' }).observe(sceneEl);   // yalnız toxunan kənar sayılmır (hero tam ekrandadırsa dövr dayanır)
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));

  addEventListener('resize', resize);
  onQuality(resize);
  addEventListener('touchstart', wall.retry, { passive: true });   // iOS enerji rejimi: jestlə yenidən oynat
  resize();
  // Shader-lər arxa planda yığılır (KHR_parallel_shader_compile): ilk kadr bütün səhifəni 1–2 san dondurmur
  await warmUp();
  frame(performance.now(), true);                          // ilk kadr (səhnə hələ aşağıdadırsa da hazır olsun)
  document.body.classList.add('ready');
  /** Pərdə arxasında bütün səhnələr bir dəfə çəkilir: şeyder, şəkil və video ilk istifadədə 0.1–0.4 san ilişmə verirdi. */
  async function prewarm() {
    const STOPS = 60, keep = cur;
    await wall.prime();
    for (let i = 0; i <= STOPS; i++) {
      cur = i / STOPS;
      render3D(performance.now() / 1000, 0);
      renderer.render(scene, camera);
      await new Promise((ok) => setTimeout(ok, 0));        // rAF deyil: arxa vərəqdə də bitsin
    }
    cur = keep;
    wall.rest();
    frame(performance.now(), true);
  }
  window.__sahne = { renderer, prewarm, videos: wall.videos, phase, copy: COPY, TOTAL, P: { A1, P1, D1, Y1, B1, Q1, R1 } };
}

main().catch(fallback);
