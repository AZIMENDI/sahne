// 04 — Qidalanma: Ceyhunun 46 real günlük dietası. Hər gün bir kart; kartın hündürlüyü = həmin günün kalorisi.
// Kartlar kamera yaxınlaşdıqca bir-bir qalxır, üstlərindən qızılı kalori xətti keçir:
// yağ yandırmada addım-addım enir, peak week-də dibdə qalır, kütlədə qalxır. Rəqəmlər dieta-data.js-dən (baza).
import * as THREE from 'three';
import { canvasTexture, chip, flatMaterial, texMaterial, shadowPlane, phase, PAL } from './util.js';
import { DIETS } from './dieta-data.js';

const CARD_W = 0.36, GAP_Z = 0.32, CHAPTER_GAP = 0.6, BASE_Y = -0.55;
const ROT_Y = 1.2;                                          // kartlar sağdakı kameraya baxır, az üst-üstə düşür (günlər soldan sağa)
const CHAPTERS = { ilk: 'İlk dieta', yag: 'Yağ yandırma · 30 gün', peak: 'Peak week · 8 gün', kutle: 'Kütlə' };
const heightOf = (kcal) => 0.3 + (kcal - 1350) / 1500 * 0.82;

function drawCard(ctx, W, H, d) {
  const dark = d.phase === 'peak';
  ctx.fillStyle = dark ? '#1d1b17' : PAL.card;
  ctx.beginPath(); ctx.roundRect(3, 3, W - 6, H - 6, 26); ctx.fill();
  ctx.strokeStyle = dark ? 'rgba(212,175,55,.35)' : 'rgba(22,20,15,.09)'; ctx.lineWidth = 3; ctx.stroke();
  if (d.phase === 'kutle') { ctx.fillStyle = PAL.gold; ctx.beginPath(); ctx.roundRect(26, H - 30, W - 52, 8, 4); ctx.fill(); }
  // sağa düzlənir: sırada kartın sol hissəsini əvvəlki kart örtür, sağ hissə həmişə görünür
  ctx.textAlign = 'right';
  ctx.fillStyle = dark ? PAL.gold : PAL.goldDeep; ctx.font = '500 22px Onest'; ctx.letterSpacing = '4px';
  const label = d.day != null ? `GÜN ${d.day}` : d.phase === 'ilk' ? 'İLK' : d.date.toLocaleUpperCase('az');
  ctx.fillText(label, W - 22, 52); ctx.letterSpacing = '0px';
  ctx.fillStyle = dark ? '#fff' : PAL.ink; ctx.font = '500 70px Onest'; ctx.letterSpacing = '-2px';
  ctx.fillText(String(d.kcal), W - 20, 124); ctx.letterSpacing = '0px';
  ctx.fillStyle = dark ? 'rgba(255,255,255,.6)' : PAL.inkSoft; ctx.font = '400 24px Onest';
  ctx.fillText('kkal', W - 24, 156);
  ctx.textAlign = 'left';
  if (H > 250 && d.p) {                                       // yer varsa: zülal / karbohidrat / yağ
    const rows = [['Zülal', d.p], ['Karb.', d.c], ['Yağ', d.f]];
    rows.forEach(([k, v], i) => {
      const y = H - 52 - (rows.length - 1 - i) * 36 - (d.phase === 'kutle' ? 14 : 0);
      if (y < 190) return;
      ctx.fillStyle = dark ? 'rgba(255,255,255,.55)' : 'rgba(22,20,15,.5)'; ctx.font = '400 22px Onest'; ctx.fillText(k, 26, y);
      ctx.fillStyle = dark ? '#fff' : PAL.ink; ctx.font = '500 22px Onest'; ctx.textAlign = 'right';
      ctx.fillText(`${v} q`, W - 26, y); ctx.textAlign = 'left';
    });
  }
}

/**
 * @param origin  sıranın başlanğıcı (birinci kartın oxu)
 * @param timing  { rise: [a, b], exit: [a, b] } — yeni zaman xəttində
 */
export function buildDieta(scene, origin, timing) {
  const group = new THREE.Group();
  group.position.copy(origin);
  scene.add(group);
  let z = 0;
  const tops = [];
  const cards = DIETS.map((d, i) => {
    if (i > 0 && DIETS[i - 1].phase !== d.phase) z -= CHAPTER_GAP;
    const h = heightOf(d.kcal);
    const ct = canvasTexture(256, Math.round(256 * h / CARD_W), (c, w, hh) => drawCard(c, w, hh, d));
    const pivot = new THREE.Group();                         // alt kənardan böyüyür
    pivot.position.set(0, BASE_Y, z);
    pivot.rotation.y = ROT_Y;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(CARD_W, h), texMaterial(ct.tex, { transparent: true, shade: 0.1 }));
    mesh.position.y = h / 2;
    mesh.add(shadowPlane(CARD_W, h, 0.14));
    pivot.add(mesh);
    pivot.visible = false;
    group.add(pivot);
    tops.push(new THREE.Vector3(0.03, BASE_Y + h + 0.05, z));
    const card = { pivot, h, z, chip: null, slot: pivot.position.clone() };
    if (i === 0 || DIETS[i - 1].phase !== d.phase) {
      card.chip = chip(CHAPTERS[d.phase]);
      card.chip.position.set(0.05, BASE_Y + h + 0.2, z);
      card.chip.rotation.y = ROT_Y;
      card.chip.visible = false;
      group.add(card.chip);
    }
    z -= GAP_Z;
    return card;
  });

  // Qızılı kalori xətti kartların üstündən (kartlar qalxdıqca uzanır)
  const curve = new THREE.CatmullRomCurve3(tops, false, 'centripetal');
  const RADIAL = 6, SEGS = DIETS.length * 8;
  const line = new THREE.Mesh(new THREE.TubeGeometry(curve, SEGS, 0.006, RADIAL, false), flatMaterial(PAL.gold));
  group.add(line);
  const dots = tops.map((p) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.014, 16, 12), flatMaterial(PAL.goldDeep));
    m.position.copy(p);
    m.visible = false;
    group.add(m);
    return m;
  });

  const n = cards.length;
  const span = timing.rise[1] - timing.rise[0];
  const world = (v) => v.clone().add(origin);
  // timing.from: kartlar bu nöqtədən (laptopun ekranı) uçub öz yerinə düşür
  const src = (timing.from || origin).clone().sub(origin);
  const FLY = 0.018;

  function update(p, t) {
    const exit = phase(p, ...timing.exit);
    let grown = 0;
    cards.forEach((c, i) => {
      const a = timing.rise[0] + span * i / n;
      const r = phase(p, a - FLY, a + 0.004);
      c.pivot.position.lerpVectors(src, c.slot, r);
      c.pivot.position.y += Math.sin(Math.PI * r) * 0.9;                                   // qövslə uçur
      const s = Math.max(1e-3, (0.18 + 0.82 * r) * (1 + 0.1 * Math.sin(Math.PI * r)) * (1 - exit));
      c.pivot.scale.setScalar(s);
      c.pivot.visible = r > 0 && exit < 1;
      c.pivot.rotation.y = ROT_Y + Math.sin(t * 0.6 + i * 0.7) * 0.03 * r;
      dots[i].visible = r >= 1 && exit < 1;
      if (c.chip) {
        c.chip.visible = r > 0.5 && exit < 1;
        c.chip.position.y = BASE_Y + c.h + 0.2 + Math.sin(t * 0.9 + i) * 0.012;
        c.chip.material.uniforms.opacity.value = phase(r, 0.5, 1) * (1 - exit);
      }
      if (r >= 1) grown = i + 1;
    });
    const segs = Math.round(SEGS * Math.max(0, grown - 1) / (n - 1));
    line.geometry.setDrawRange(0, segs * RADIAL * 6);          // bir seqment = RADIAL*6 indeks
    line.visible = segs > 0 && exit < 1;
  }

  return { update, top: (i) => world(tops[i]), mid: () => world(tops[Math.floor(n / 2)]), count: n };
}
