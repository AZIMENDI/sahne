// 03–04: MacBook Pro 13" (model/macbook.glb, Vüqarın verdiyi). Masa yoxdur — laptop havada durur.
// Modelin öz animasiyası (qapağın açılması, kadr 10→104) scroll-a bağlanır; ekran işıqla yanır və
// isti işığı klaviaturaya düşür. Model metr vahidindədir (30 sm) → SCALE ilə qəhrəman ölçüsünə böyüyür.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';   // GLB meshopt + webp ilə sıxılıb (5.2 → 0.9 MB)
import { phase, lerp, shadowMaterial } from './util.js';

const SCALE = 4;                          // 0.30 m → 1.2 m
const FPS = 24, OPEN_FRAME = 104;         // animasiyada qapaq bu kadrda tam açıqdır (120°)
const LID = 'Bevels_2';                   // qapaq qovşağı (menteşə)
const WALLPAPER = 'Object_7';             // modelin öz ekran şəkli — bizim panel onu əvəz edir
// Ekran (bağlı qapaqda, modelin y-yuxarı koordinatında): mərkəz, en, hündürlük
const DISPLAY = { pos: new THREE.Vector3(0, 0.0107, 0.002), w: 0.286, h: 0.18 };
const MODEL_URL = 'model/macbook.glb';
const INTRO_TILT = 0.9;                                 // rad: intro = 0-da laptopun kameraya əyilməsi

let gltfP = null;
/** Yükləməni erkən başladır (main.js-də digər yükləmələrlə paralel, A5). */
export function preloadLaptop() {
  gltfP = gltfP || new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(MODEL_URL);
  return gltfP;
}

export async function buildLaptop(scene, position) {
  const gltf = await preloadLaptop();
  const root = new THREE.Group();
  root.position.copy(position);
  root.scale.setScalar(SCALE);
  root.add(gltf.scene);
  scene.add(root);
  const lid = gltf.scene.getObjectByName(LID);
  const wall = gltf.scene.getObjectByName(WALLPAPER);
  if (!lid || !wall) throw new Error('macbook.glb: qapaq və ya ekran tapılmadı');
  wall.visible = false;

  const mixer = new THREE.AnimationMixer(gltf.scene);
  gltf.animations.forEach((clip) => mixer.clipAction(clip).play());
  mixer.setTime(0);

  // Ekran qatı qapağa bağlanır: bağlı qapaqda ekran aşağı (klaviaturaya) baxır, yuxarısı öndədir.
  // Öz vahidi metrdir (SCALE kompensasiya olunur) ki, ekran.js səhnə ölçüsündə işləsin.
  root.updateMatrixWorld(true);
  const want = new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0))
    .setPosition(DISPLAY.pos).scale(new THREE.Vector3(1 / SCALE, 1 / SCALE, 1 / SCALE));
  const mount = new THREE.Group();
  new THREE.Matrix4().copy(lid.matrixWorld).invert().multiply(gltf.scene.matrixWorld).multiply(want)
    .decompose(mount.position, mount.quaternion, mount.scale);
  lid.add(mount);

  // İşıqlar laptopla birlikdə gizlənmir: səhnədə işıq sayı dəyişəndə three.js BÜTÜN materialların shader-ini
  // yenidən yığır (laptop görünəndə/itəndə 0.2–0.4 san donma). Ona görə həmişə səhnədədirlər, gizlinkən gücü 0-dır.
  const rig = new THREE.Group();
  scene.add(rig);
  // Ekranın isti işığı: klaviatura və gövdə ekran yananda işıqlanır
  const glow = new THREE.PointLight(0xffe7b8, 0, 1.6, 1.6);
  const GLOW_AT = new THREE.Vector3(0, 0.09, 0.07);         // ekranın qarşısında, klaviaturanın üstündə (laptopun öz koordinatında)
  // kino-isiq: arxa-yuxarıdan isti kənar işığı — qapağın və gövdənin kənarları parlayır, siluet fondan ayrılır
  const rim = new THREE.PointLight(0xffdca6, 0, 1.4, 1.8);
  const RIM_AT = new THREE.Vector3(0.16, 0.22, -0.2);
  rig.add(glow, rim);
  // döşəmədə yumşaq kölgə: laptop havada olsa da yerlə əlaqəsi hiss olunur (dərinlik)
  const floorSh = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.6), shadowMaterial(0));
  floorSh.rotation.x = -Math.PI / 2;
  floorSh.position.set(position.x, 0.012, position.z);
  scene.add(floorSh);

  /**
   * open: 0 bağlı → 1 açıq; light: ekranın parlaqlığı 0..1;
   * intro: 0 gizli → 1 yerində (02-dən çıxanda bir az aşağıdan böyüyərək gəlir, L2: uzaqda boz zolaq görünmür)
   */
  function update(open, light, t, intro = 1) {
    root.visible = floorSh.visible = intro > 0;
    if (!root.visible) { glow.intensity = rim.intensity = 0; return; }
    floorSh.material.uniforms.opacity.value = 0.2 * intro;
    rim.intensity = 2.2 * intro;
    mixer.setTime(lerp(0.3, OPEN_FRAME, open) / FPS);
    glow.intensity = light * 1.4;
    root.scale.setScalar(SCALE * (0.85 + 0.15 * intro));
    root.rotation.y = Math.sin(t * 0.25) * 0.04;          // yavaş nəfəs: kadr donmur
    root.rotation.x = (1 - intro) * INTRO_TILT;          // gələndə üst qapağı kameraya çevrilib (uzaqdan nazik zolaq görünmür)
    root.position.y = position.y + Math.sin(t * 0.6) * 0.012 - (1 - intro) * 0.4;
    root.updateMatrix();                                  // root birbaşa səhnədədir: onun matrisi = dünya matrisi
    glow.position.copy(GLOW_AT).applyMatrix4(root.matrix);
    rim.position.copy(RIM_AT).applyMatrix4(root.matrix);
  }

  return { root, mount, update, w: DISPLAY.w * SCALE, h: DISPLAY.h * SCALE };
}
