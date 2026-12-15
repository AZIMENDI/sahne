// Real iPhone modeli (Vüqarın yüklədiyi GLB) + üstündə bizim canlı ekranımız.
// Model metr ölçüsündədir: Y yuxarı, ekran +Z tərəfdə, alt kənar y=0.
// GLB bir dəfə yüklənir (A5): 01 Zəng və 06 Panel eyni modelin klonunu alır.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';   // GLB meshopt + webp ilə sıxılıb (3.9 → 1.1 MB)
import { texMaterial } from './util.js';

const MODEL = { h: 0.1634, centerY: 0.0817, centerZ: -0.0025 };
const SCREEN = { w: 0.0745, h: 0.159, y: 0.0815, z: 0.00448, r: 0.0082 };
export const PHONE_H = 1.04;                       // səhnədə telefonun hündürlüyü (m)
export const SCALE = PHONE_H / MODEL.h;
export const SCREEN_PX = { w: 720, h: Math.round(720 * SCREEN.h / SCREEN.w) };

// Bordo rəngi qara titana çeviririk: krem fonda qrafit gövdə önə çıxır, qızılla döyüşmür.
function recolor(mat) {
  const n = mat.name;
  if (!n.startsWith('COLOUR_Cherry')) return;
  if (n.includes('Backpanel')) { mat.color.setRGB(0.032, 0.03, 0.028); mat.roughness = 0.38; mat.transparent = false; mat.opacity = 1; return; }
  if (n.includes('Apple')) { mat.color.setRGB(0.09, 0.085, 0.08); return; }
  if (n.includes('Screen')) return;
  mat.color.setRGB(0.15, 0.142, 0.132);
  mat.metalness = 1; mat.roughness = Math.min(mat.roughness ?? 0.3, 0.32);
}

const cache = new Map();                           // url → GLTF promise (rənglənmiş model)
/** Modeli yükləməyə başlayır (main.js bütün yükləmələri paralel başladır); təkrar çağırış eyni vədi qaytarır. */
export function preloadPhone(url) {
  if (!cache.has(url)) {
    cache.set(url, new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url).then((gltf) => {
      gltf.scene.traverse((o) => { if (o.isMesh) recolor(o.material); });   // materiallar klonlar arasında ortaqdır
      return gltf;
    }));
  }
  return cache.get(url);
}

/** Telefonun klonu. screenTex — ekrana çəkilən canvas teksturu. Qaytarır: { phone, screen }. */
export async function loadPhone(url, screenTex) {
  const gltf = await preloadPhone(url);
  const model = gltf.scene.clone(true);
  model.traverse((o) => { if (o.isMesh && o.material.name === 'COLOUR_Cherry_Screen') o.visible = false; });
  model.position.set(0, -MODEL.centerY, -MODEL.centerZ);

  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h),
    texMaterial(screenTex, { size: [SCREEN.w, SCREEN.h], radius: SCREEN.r, sheen: 0.14 }));
  screen.position.set(0, SCREEN.y, SCREEN.z);
  model.add(screen);

  const phone = new THREE.Group();
  phone.scale.setScalar(SCALE);
  phone.add(model);
  return { phone, screen };
}
