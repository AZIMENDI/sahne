// "Səni məqsədə necə çatdırırıq?" dönüşüm bölməsi (hero90 prototipindən köçürülüb, igloo.inc analizi: proses-3d/hero90/REFERANS_ANALIZ.md).
// Kök adam (model/kok.glb) çatlayır, içindən qızılı işıq çıxır, parçaları buluda dönür; buluddan bodybuilder (model/body-model.glb) yığılır.
// Ekranda yalnız başlıq və etiketlər var (yazı paneli, irəliləmə xətti, gün sayğacı yoxdur).
// Bölmə ekrandan çıxanda render dayanır; modellər bölməyə yaxınlaşanda yüklənir (3D səhnə ilə GPU-nu bölüşməsin).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { pacer, pixelRatio, onQuality } from './kadr.js';

const FEET = -1.0;                 // zəminin hündürlüyü
const FAT_H = 1.86, BB_H = 2.3;    // bodybuilder-in qolu yuxarıdadır, ona görə hündürü odur
const T = {                        // scroll payları
  crack: [0.05, 0.16],             // çatlar açılır, içindən işıq
  brk: [0.13, 0.56],                // kök parçalar dağılıb buluda dönür
  build: [0.28, 0.86],             // bodybuilder parçaları yığılır
  tags: [0.16, 0.35],
};
const GOLD = new THREE.Color('#E9C46A');
// Divar/duman rəngi xətti fəzada verilir: ACES tonlamasından sonra ekranda saytın kremi (#EAE1D0) çıxsın.
// Əvvəl '#EDE6D9' tonlamadan sonra soyuq boz (223,220,216) görünürdü — palitra ilə tutmurdu.
const BG = new THREE.Color().setRGB(1.221, 0.8954, 0.5361, THREE.LinearSRGBColorSpace);

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ── Parçalama: Voronoi (təsadüfi üçbucaq mərkəzləri toxum). Hər üçbucaq öz parçasının atributlarını daşıyır.
function shatter(src, count, seed) {
  const rnd = rng(seed);
  const idx = src.index ? src.index.array : null;
  const P = src.attributes.position, Nn = src.attributes.normal, UV = src.attributes.uv;
  const T3 = idx ? idx.length : P.count, TRI = T3 / 3;
  const vi = (i) => (idx ? idx[i] : i);
  const C = new Float32Array(TRI * 3);
  for (let t = 0; t < TRI; t++) for (let k = 0; k < 3; k++) {
    const v = vi(t * 3 + k);
    C[t * 3] += P.getX(v) / 3; C[t * 3 + 1] += P.getY(v) / 3; C[t * 3 + 2] += P.getZ(v) / 3;
  }
  src.computeBoundingBox();
  const bb = src.boundingBox, H = bb.max.y - bb.min.y, mid = bb.getCenter(new THREE.Vector3());
  const S = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) { const t = (rnd() * TRI) | 0; S.set(C.subarray(t * 3, t * 3 + 3), i * 3); }
  const own = new Uint16Array(TRI), cnt = new Float32Array(count), cen = new Float32Array(count * 3);
  for (let t = 0; t < TRI; t++) {
    let best = 0, bd = Infinity;
    const x = C[t * 3], y = C[t * 3 + 1], z = C[t * 3 + 2];
    for (let i = 0; i < count; i++) {
      const dx = x - S[i * 3], dy = (y - S[i * 3 + 1]) * 0.8, dz = z - S[i * 3 + 2];
      const d = dx * dx + dy * dy + dz * dz;
      if (d < bd) { bd = d; best = i; }
    }
    own[t] = best; cnt[best]++;
    cen[best * 3] += x; cen[best * 3 + 1] += y; cen[best * 3 + 2] += z;
  }
  const dir = new Float32Array(count * 3), axis = new Float32Array(count * 3), meta = new Float32Array(count * 2), hgt = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const n = Math.max(1, cnt[i]);
    const cx = cen[i * 3] /= n, cy = cen[i * 3 + 1] /= n, cz = cen[i * 3 + 2] /= n;
    const out = new THREE.Vector3(cx - mid.x, 0, cz - mid.z).normalize();
    const r = new THREE.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).multiplyScalar(0.7);
    const d = out.add(r).add(new THREE.Vector3(0, rnd() * 0.6 - 0.1, 0)).normalize()
      .multiplyScalar(0.45 + rnd() * 0.75 + (rnd() < 0.1 ? 0.6 : 0));   // bəziləri kameranın yanından keçir
    dir.set([d.x, d.y, d.z], i * 3);
    axis.set([rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1], i * 3);
    hgt[i] = (cy - bb.min.y) / H;
    meta.set([clamp(hgt[i] * 0.72 + rnd() * 0.28), rnd() * 2 - 1], i * 2);
  }
  const V = TRI * 3, g = new THREE.BufferGeometry();
  const f = (n) => new Float32Array(V * n);
  const pos = f(3), nor = f(3), uv = UV ? f(2) : null, aC = f(3), aD = f(3), aX = f(3), aS = f(2);
  for (let t = 0; t < TRI; t++) {
    const s = own[t];
    for (let k = 0; k < 3; k++) {
      const v = vi(t * 3 + k), o = t * 3 + k;
      pos.set([P.getX(v), P.getY(v), P.getZ(v)], o * 3);
      nor.set([Nn.getX(v), Nn.getY(v), Nn.getZ(v)], o * 3);
      if (uv) uv.set([UV.getX(v), UV.getY(v)], o * 2);
      aC.set(cen.subarray(s * 3, s * 3 + 3), o * 3); aD.set(dir.subarray(s * 3, s * 3 + 3), o * 3);
      aX.set(axis.subarray(s * 3, s * 3 + 3), o * 3); aS.set(meta.subarray(s * 2, s * 2 + 2), o * 2);
    }
  }
  const A = (a, n) => new THREE.BufferAttribute(a, n);
  g.setAttribute('position', A(pos, 3)); g.setAttribute('normal', A(nor, 3));
  if (uv) g.setAttribute('uv', A(uv, 2));
  g.setAttribute('aC', A(aC, 3)); g.setAttribute('aD', A(aD, 3)); g.setAttribute('aX', A(aX, 3)); g.setAttribute('aS', A(aS, 2));
  g.computeBoundingSphere();
  return { geo: g, H, shards: { cen, dir, meta, hgt, count } };
}

// Şeyderdəki parça hərəkəti JS-də də lazımdır (etiketlər parçanı izləyir) — eyni düstur.
function shardK(p, delay, isBreak) {
  const sP = clamp((p - delay * 0.6) / 0.4);
  return isBreak ? sP * sP : Math.pow(1 - sP, 3);
}

// BREAK: 0 → bütöv, 1 → dağılıb yox olur. BUILD: 0 → dağınıq və görünməz, 1 → yerində.
function shardMaterial(base, u, isBreak) {
  base.side = THREE.DoubleSide;
  base.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = `attribute vec3 aC; attribute vec3 aD; attribute vec3 aX; attribute vec2 aS;
uniform float uP; uniform float uT; uniform float uSpread; uniform float uCrack; varying float vK;
mat3 rotAx(vec3 a, float g) { a = normalize(a + vec3(1e-4)); float s = sin(g), c = cos(g), oc = 1.0 - c;
  return mat3(oc*a.x*a.x + c, oc*a.x*a.y + a.z*s, oc*a.z*a.x - a.y*s,
              oc*a.x*a.y - a.z*s, oc*a.y*a.y + c, oc*a.y*a.z + a.x*s,
              oc*a.z*a.x + a.y*s, oc*a.y*a.z - a.x*s, oc*a.z*a.z + c); }
` + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
  float sP = clamp((uP - aS.x * 0.6) / 0.4, 0.0, 1.0);
  float sK = ${isBreak ? 'sP * sP' : 'pow(1.0 - sP, 3.0)'};
  float sSize = 1.0 - 0.95 * smoothstep(0.9, 1.0, sK);
  mat3 sR = rotAx(aX, aS.y * sK * 5.0 + aS.y * uT * 0.3 * sK);
  objectNormal = sR * objectNormal;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  vec3 sRel = sR * (transformed - aC) * sSize;
  transformed = aC + sRel + aD * (sK * uSpread + uCrack * 0.028 * uSpread)
    + vec3(0.0, sin(uT * 0.8 + aS.x * 31.0) * 0.02 * uSpread * sK, 0.0);
  vK = sK;`);
    sh.fragmentShader = 'varying float vK;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
  { // isti monoxrom: göy köynək də palitraya girsin; dağıldıqca qızılıya dönür
    float l = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
    diffuseColor.rgb = mix(vec3(l) * vec3(1.06, 0.97, 0.84), diffuseColor.rgb, 0.28);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.6, 0.48, 0.28), smoothstep(0.04, 0.45, vK));
  }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  totalEmissiveRadiance += vec3(0.95, 0.72, 0.28) * smoothstep(0.0, 0.5, vK) * 0.55;`);
  };
  return base;
}

// ── Renderer, səhnə, işıq (kino-isiq: buludlu high-key + içəridən practical qızılı işıq + rim)
const sec = document.getElementById('dnSec');
const canvas = document.getElementById('dnGl');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { console.error('dönüşüm: WebGL açılmadı', e); }
if (!renderer) throw new Error('dönüşüm: WebGL yoxdur');   // bölmə başlıq ilə qalır
renderer.setPixelRatio(pixelRatio());
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;

const scene = new THREE.Scene();
scene.background = BG.clone();
scene.fog = new THREE.FogExp2(BG, 0.03);   // az duman: personaj kontrastını itirməsin, uzaq toz yenə itir
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.32;   // HDRI yalnız rəngli doldurma

const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 80); // ≈52 mm: igloo kimi yarı-tele

scene.add(new THREE.HemisphereLight('#FFF4E2', '#B9A88A', 0.5));          // səma: zəif doldurma, kölgə formanı göstərsin
const key = new THREE.DirectionalLight('#FFE3BC', 2.7); key.position.set(-5, 5.5, 2.2); scene.add(key);   // açar: yan-yuxarı, isti (~4000K) — əzələ relyefi
const rim = new THREE.DirectionalLight('#FFE9C8', 3.4); rim.position.set(3.5, 3.2, -5); scene.add(rim);   // rim: arxadan, siluet kənarı
const kick = new THREE.DirectionalLight('#F3CF86', 1.6); kick.position.set(-3.5, 1.2, -4.5); scene.add(kick); // ikinci kənar: qızılı, kölgə tərəfi
const core = new THREE.PointLight('#F2C462', 0, 4.5, 1.6); core.position.set(0, 0, 0); scene.add(core); // çatdan çıxan işıq

// Toz qatları və zəmin üçün yumşaq disk
function softDot() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.45, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const DOT = softDot();
function dust(n, box, size, opacity, color, seed) {
  const r = rng(seed), p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) p.set([box[0] + r() * (box[1] - box[0]), box[2] + r() * (box[3] - box[2]), box[4] + r() * (box[5] - box[4])], i * 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ size, map: DOT, color, transparent: true, opacity, depthWrite: false }));
  scene.add(pts); return pts;
}
const dustFar = dust(700, [-8, 8, -1, 6, -14, -1.5], 0.035, 0.4, '#B8923A', 7);
const dustNear = dust(24, [-1.8, 1.8, -1.6, 2.6, 2.6, 5.2], 0.6, 0.14, '#C9A64A', 11);

// Zəmin: krem, dumanda itir. Altında qızılı işıq ləkəsi və kontakt kölgəsi.
const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 64), new THREE.MeshStandardMaterial({ color: '#D8CCB6', roughness: 0.9 }));
floor.rotation.x = -Math.PI / 2; floor.position.y = FEET; scene.add(floor);
const decal = (size, color, blending, op) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]),
    new THREE.MeshBasicMaterial({ map: DOT, color, transparent: true, opacity: op, depthWrite: false, blending, toneMapped: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = FEET + 0.004; scene.add(m); return m;
};
const shadow = decal([1.6, 1.2], '#4A3920', THREE.NormalBlending, 0.5);
const glow = decal([3.4, 3.4], '#E8B850', THREE.AdditiveBlending, 0);

// ── Modellər
const uFat = { uP: { value: 0 }, uT: { value: 0 }, uSpread: { value: 1 }, uCrack: { value: 0 } };
const uBB = { uP: { value: 0 }, uT: uFat.uT, uSpread: { value: 1 }, uCrack: { value: 0 } };
let fat = null, bb = null, coreMesh = null, fatShards = null;

function fit(obj, height) {
  const holder = new THREE.Group(); holder.add(obj);
  const box = new THREE.Box3().setFromObject(holder), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  obj.position.sub(new THREE.Vector3(c.x, box.min.y, c.z));
  holder.scale.setScalar(height / size.y);
  holder.position.y = FEET;
  scene.add(holder); return holder;
}
// KHR_mesh_quantization: int16 normallaşdırılmış atributlara matris tətbiq etmək onları [-1,1]-ə kəsir. Əvvəl float-a çevir.
function bakeFloat(mesh) {
  const src = mesh.geometry, g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const a = src.attributes[name]; if (!a) continue;
    const out = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
    g.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize));
  }
  if (src.index) g.setIndex(src.index.clone());
  mesh.updateWorldMatrix(true, false);
  return g.applyMatrix4(mesh.matrixWorld);
}
function firstMesh(root) { let m = null; root.traverse(o => { if (o.isMesh && !m) m = o; }); return m; }

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
// Modellər yükləmə pərdəsi arxasında yüklənir: hər biri bitəndə (və ya xəta verəndə) siqnal verir
function loadModels() {
const marks = [];
const mark = () => { let r; marks.push(new Promise((res) => { r = res; })); return r; };
const fatDone = mark(), bbDone = mark();
loader.load('model/kok.glb', (gltf) => {
  const src = firstMesh(gltf.scene);
  if (!src) { console.error('dönüşüm: kok.glb-də mesh yoxdur'); fatDone(); return; }
  const geo0 = bakeFloat(src);
  const { geo, H, shards } = shatter(geo0, 220, 17);
  uFat.uSpread.value = H * 0.5;
  const mat = shardMaterial(new THREE.MeshStandardMaterial({ map: src.material.map, roughness: 0.78, metalness: 0.0 }), uFat, true);
  fat = new THREE.Mesh(geo, mat);
  // İçəridəki qızılı nüvə: çatlardan görünən işıq (igloo bloklarının arası kimi)
  coreMesh = new THREE.Mesh(geo0, new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0, toneMapped: false, depthWrite: false }));
  geo0.computeBoundingBox(); const cc = geo0.boundingBox.getCenter(new THREE.Vector3());
  coreMesh.geometry.translate(-cc.x, -cc.y, -cc.z); coreMesh.scale.setScalar(0.975); coreMesh.position.copy(cc);
  const grp = new THREE.Group(); grp.add(fat, coreMesh);
  grp.rotation.y = -0.93; // model +x-ə baxır; kameraya 3/4 çevir
  fit(grp, FAT_H);
  fatShards = shards;
  fatDone();
}, undefined, (e) => { console.error('dönüşüm: kok.glb yüklənmədi', e); window.__yarimciq = true; fatDone(); });

loader.load('model/body-model.glb', (gltf) => {
  const src = firstMesh(gltf.scene);
  if (!src) { console.error('dönüşüm: body-model.glb-də mesh yoxdur'); bbDone(); return; }
  const { geo, H } = shatter(bakeFloat(src), 190, 90);
  uBB.uSpread.value = H * 0.5;
  bb = new THREE.Mesh(geo, shardMaterial(new THREE.MeshStandardMaterial({ color: '#9C7C46', roughness: 0.34, metalness: 0.58, envMapIntensity: 1.15 }), uBB, false));
  fit(bb, BB_H);
  bbDone();
}, undefined, (e) => { console.error('dönüşüm: body-model.glb yüklənmədi', e); window.__yarimciq = true; bbDone(); });
return Promise.all(marks);
}

// ── Kamera yolu: aşağıdan 3/4 → buluda dalış → o biri tərəfdən aşağıdan 3/4. Hər açarda dayanır.
const KEYS = [
  [0.00, [2.2, -0.62, 7.6]],
  [0.13, [1.9, -0.55, 6.9]],
  [0.40, [0.55, -0.1, 3.5]],
  [0.64, [-1.5, -0.4, 5.7]],
  [0.90, [-2.0, -0.62, 7.4]],
];
const path = new THREE.CatmullRomCurve3(KEYS.map(k => new THREE.Vector3(...k[1])), false, 'centripetal');
let zf = 1;
function camAt(c, out) {
  let i = 0; while (i < KEYS.length - 2 && c > KEYS[i + 1][0]) i++;
  const u = smooth(KEYS[i][0], KEYS[i + 1][0], c);          // seqmentin uclarında sürət 0
  path.getPoint((i + u) / (KEYS.length - 1), out);
  out.x *= zf; out.z *= zf; return out;
}

// ── Linza: kənarlarda isti xromatik aberrasiya, vinyet, dən (igloo-nun "kamera cihazı")
const LensShader = {
  uniforms: { tDiffuse: { value: null }, uCA: { value: 0.006 }, uT: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uCA; uniform float uT; uniform vec2 uRes; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 d = vUv - 0.5; float r = dot(d, d);
      vec2 off = d * r * uCA * 4.0;
      vec4 c = texture2D(tDiffuse, vUv);
      c.r = texture2D(tDiffuse, vUv + off).r;           // yalnız qırmızı/sarı haşiyə: göy yoxdur
      c.g = mix(c.g, texture2D(tDiffuse, vUv + off * 0.5).g, 0.6);
      c.rgb *= 1.0 - 0.32 * smoothstep(0.12, 0.62, r * 2.0);
      c.rgb += (hash(vUv * uRes + fract(uT) * 91.0) - 0.5) * 0.035;
      gl_FragColor = c;
    }`,
};
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const lens = new ShaderPass(LensShader); composer.addPass(lens);
composer.addPass(new OutputPass());

// ── DOM
const hero = sec;
const svg = document.getElementById('dnLeads');
const topEl = sec.querySelector('.dn-top');
// Sağ cizgi relsi: nazik cizgilər həmişə görünür, aktiv cizgi uzundur. Ad yalnız toxunanda / siçan üstündə çıxır;
// cizgiyə basmaq həmin hissəyə aparır. Rəng səhnənin açıq fonuna uyğun tünd mürəkkəbdir.
const STEPS = [[0, 'Başlanğıc'], [0.14, 'Analiz'], [0.38, 'Plan'], [0.66, 'Forma']];
const RAIL_N = 13, RAIL_END = 0.92;
const rail = document.getElementById('dnRail'), railL = document.getElementById('dnRailL');
const ticks = Array.from({ length: RAIL_N }, (_, i) => {
  const t = document.createElement('i'); t.style.top = `${(i / (RAIL_N - 1)) * 100}%`; rail.appendChild(t); return t;
});
let railK = -1, railHide = 0, railPeek = -1;
const stepName = (c) => { let s = 0; while (s < STEPS.length - 1 && c >= STEPS[s + 1][0]) s++; return STEPS[s][1]; };
const tickC = (k) => (k / (RAIL_N - 1)) * RAIL_END;
function showLabel(k) {
  railL.style.top = ticks[k].style.top; railL.textContent = stepName(tickC(k) + 1e-4);
}
function paintRail(c) {
  const k = Math.round(clamp(c / RAIL_END) * (RAIL_N - 1));
  if (k === railK) return;
  if (railK >= 0) ticks[railK].classList.remove('on');
  ticks[k].classList.add('on'); railK = k;
  if (railPeek < 0) showLabel(k);
}
const tickAt = (y) => { const b = rail.getBoundingClientRect(); return Math.round(clamp((y - b.top) / b.height) * (RAIL_N - 1)); };
const peek = (k, ms) => {
  railPeek = k; showLabel(k); rail.classList.add('show'); clearTimeout(railHide);
  if (ms) railHide = setTimeout(() => { railPeek = -1; rail.classList.remove('show'); if (railK >= 0) showLabel(railK); }, ms);
};
rail.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') peek(tickAt(e.clientY)); });
rail.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') peek(railPeek < 0 ? railK : railPeek, 1); });
rail.addEventListener('click', (e) => {
  const k = tickAt(e.clientY), r = hero.getBoundingClientRect();
  peek(k, 1800);
  scrollTo({ top: scrollY + r.top + tickC(k) * (r.height - innerHeight), behavior: reduce ? 'auto' : 'smooth' });
});
const tags = [...sec.querySelectorAll('.dn-tag')].map(el => {
  const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); dot.setAttribute('r', '2.5');
  svg.append(ln, dot);
  return { el, ln, dot, h: +el.dataset.h, side: +el.dataset.side, shard: -1 };
});

function progress() { const r = hero.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); }
const v3 = new THREE.Vector3();
function toScreen(v) { v3.copy(v).project(camera); return [(v3.x * 0.5 + 0.5) * canvas.clientWidth, (-v3.y * 0.5 + 0.5) * canvas.clientHeight, v3.z]; }

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setPixelRatio(pixelRatio()); renderer.setSize(w, h, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h);
  lens.uniforms.uRes.value.set(w, h);
  camera.aspect = w / h; zf = Math.max(1, 0.5 / camera.aspect);
  // telefonda (şaquli) personaj yuxarı çəkilir: aşağıdakı yazının üstünə düşməsin
  if (w < h) { zf *= 1.22; camera.setViewOffset(w, h, 0, -h * 0.04, w, h); } else camera.clearViewOffset();   // telefonda: bir az uzaqdan, başlıqla yazının arasında
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(canvas); resize();
onQuality(resize);

// Etiket üçün parça seç: istənən hündürlüyə ən yaxın, kənarda olan parça
function pickShard(h, side) {
  const s = fatShards; let best = 0, bd = Infinity;
  for (let i = 0; i < s.count; i++) {
    const d = Math.abs(s.hgt[i] - h) - Math.sign(s.dir[i * 3]) * side * 0.08;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}
const sp = new THREE.Vector3();
function placeTags(cur) {
  const W = canvas.clientWidth, Hh = canvas.clientHeight;
  for (const t of tags) {
    const o = fat && fatShards ? smooth(T.tags[0], T.tags[0] + 0.04, cur) * (1 - smooth(T.tags[1] - 0.05, T.tags[1], cur)) : 0;
    t.el.style.opacity = t.ln.style.opacity = t.dot.style.opacity = o.toFixed(3);
    if (o <= 0.001) continue;
    if (t.shard < 0) t.shard = pickShard(t.h, t.side);
    const s = fatShards, i = t.shard;
    const k = shardK(uFat.uP.value, s.meta[i * 2], true), spread = uFat.uSpread.value;
    sp.set(s.cen[i * 3], s.cen[i * 3 + 1], s.cen[i * 3 + 2])
      .addScaledVector(new THREE.Vector3(s.dir[i * 3], s.dir[i * 3 + 1], s.dir[i * 3 + 2]), k * spread + uFat.uCrack.value * 0.028 * spread);
    sp.applyMatrix4(fat.matrixWorld);
    const [x, y] = toScreen(sp);
    const w = t.w || (t.w = t.el.offsetWidth);
    const lx = clamp(x + t.side * 64 + (t.side < 0 ? -w : 0), 12, W - 12 - w), ly = clamp(y - 44, 120, Hh - 190);
    t.el.style.transform = `translate(${lx.toFixed(1)}px, ${ly.toFixed(1)}px) translate(0, -50%)`;
    const ax = t.side < 0 ? lx + w : lx;
    t.ln.setAttribute('x1', x.toFixed(1)); t.ln.setAttribute('y1', y.toFixed(1));
    t.ln.setAttribute('x2', ax.toFixed(1)); t.ln.setAttribute('y2', ly.toFixed(1));
    t.dot.setAttribute('cx', x.toFixed(1)); t.dot.setAttribute('cy', y.toFixed(1));
  }
}

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let cur = progress(), last = performance.now(), on = false, raf = 0, lastVeil = '';
const camPos = new THREE.Vector3();
const due = pacer();
function tick(now) {
  if (!due(now)) { if (on) raf = requestAnimationFrame(tick); return; }
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  cur = reduce ? progress() : cur + (progress() - cur) * (1 - Math.exp(-dt * 6));   // ətalət (igloo: lerp/damp)
  const t = now / 1000;
  uFat.uT.value = t; lens.uniforms.uT.value = t;

  const crack = smooth(T.crack[0], T.crack[1], cur);
  uFat.uCrack.value = crack * (1 - smooth(T.brk[0], T.brk[0] + 0.1, cur));
  uFat.uP.value = smooth(T.brk[0], T.brk[1], cur);
  uBB.uP.value = smooth(T.build[0], T.build[1], cur);
  const coreOn = crack * (1 - smooth(0.24, 0.4, cur));
  if (coreMesh) coreMesh.material.opacity = coreOn;
  core.intensity = coreOn * 9 + smooth(0.3, 0.5, cur) * (1 - smooth(0.7, 0.9, cur)) * 5;   // bulud fazasında da işıq
  core.position.y = FEET + 1.0;
  glow.material.opacity = coreOn * 0.55 + uBB.uP.value * 0.25;
  shadow.material.opacity = 0.38 * (1 - smooth(0.2, 0.42, cur)) + 0.38 * smooth(0.7, 0.9, cur);

  camAt(cur, camPos); camera.position.copy(camPos);
  camera.lookAt(0, FEET + 1.0 + Math.sin(cur * Math.PI) * 0.15, 0); camera.updateMatrixWorld();
  lens.uniforms.uCA.value = 0.006 + smooth(0.25, 0.4, cur) * (1 - smooth(0.5, 0.66, cur)) * 0.03;   // dalışda linza "sınır"
  dustFar.rotation.y = t / 90; dustNear.position.set(Math.sin(t / 5.2) * 0.15, cur * 3 - 1, 0);

  // telefonda başlıq ortadadır: bodybuilder yığılanda (qolu yuxarı qalxır) sönür, yazı personajın üstünə düşməsin
  // Keçid pərdəsi: girişdə və çıxışda səhnə qonşu bölmələrin krem rənginə əriyir (sərt xətt yoxdur)
  const rb = hero.getBoundingClientRect(), vh = innerHeight;
  const leave = smooth(0.42, 0.02, (rb.bottom - vh) / vh);
  const veil = Math.max(smooth(0, 0.9, rb.top / vh), leave).toFixed(3);
  if (veil !== lastVeil) { lastVeil = veil; sec.style.setProperty('--veil', veil); }   // dəyişməyibsə yazma: bölmənin bütün üslubu yenidən hesablanır
  topEl.style.opacity = ((innerWidth >= 900 ? 1 : 1 - smooth(0.3, 0.42, cur)) * (1 - leave)).toFixed(3);
  placeTags(cur);
  paintRail(cur);

  composer.render(dt);
  if (on) raf = requestAnimationFrame(tick);
}
// Yalnız bölmə ekrandaykən çəkir; ekrana 1 ekran qalmış modelləri yükləyir
// Sayt açılmazdan əvvəl: modellər yüklənir, shader-lər yığılır və bir kadr çəkilir — bölməyə girəndə donma olmur.
// index.html-dəki yükləmə pərdəsi window.__donusumReady-ni gözləyir.
window.__donusumReady = loadModels().then(async () => {
  resize();
  try { await renderer.compileAsync(scene, camera); } catch (e) { console.warn('dönüşüm: compileAsync', e); }
  composer.render(0);
});
new IntersectionObserver(([e]) => {
  if (e.isIntersecting && !on) { on = true; last = performance.now(); cur = progress(); raf = requestAnimationFrame(tick); }
  else if (!e.isIntersecting && on) { on = false; cancelAnimationFrame(raf); }
}).observe(sec);
