// 03 — Plan: "Göndər"dən sonra həftənin 7 günü laptopun ekranından kart kimi uçub çıxır, yelpik kimi açılır,
// sonra sıraya düzülür və kamera günlərin yanından keçir. Quruluş Ceyhunun real planıdır
// (PUSH / PULL / AYAQ — 5 gün, 6–7 istirahət). Set/təkrar rəqəmi yoxdur; fokus = analizdəki nöqtələr.
import * as THREE from 'three';
import { canvasTexture, texMaterial, shadowPlane, phase, lerp, PAL } from './util.js';

export const DAY = { w: 0.56, h: 0.72 };
export const STEP = 0.72;                      // sırada kartlar arası məsafə
const DAYS = [
  { n: '1-ci gün', t: 'Push A', s: 'Sinə · Çiyin · Triceps', f: ['Çiyin xətti', 'Sinə'] },
  { n: '2-ci gün', t: 'Pull A', s: 'Kürək · Biceps', f: ['Kürək eni', 'Postur'] },
  { n: '3-cü gün', t: 'Ayaq + qarın', s: 'Bud · Baldır · Qarın', f: ['Bel'] },
  { n: '4-cü gün', t: 'Push B', s: 'Sinə · Çiyin · Triceps', f: ['Sinə', 'Qol'] },
  { n: '5-ci gün', t: 'Pull B', s: 'Kürək · Biceps', f: ['Kürək eni', 'Qol'] },
  { n: '6-cı gün', t: 'İstirahət', s: 'Bərpa günü', f: [] },
  { n: '7-ci gün', t: 'İstirahət', s: 'Bərpa günü', f: [] },
];
// 03 seqmentinin daxilində (0..1) aralıqlar
export const PLAN_P = { rise: [0.62, 0.71], fan: [0.70, 0.74], spread: [0.74, 0.8], exit: [0.95, 1.0] };

function pill(ctx, x, y, text, { fill, color, dot }) {
  ctx.font = '500 36px Onest';
  const w = ctx.measureText(text).width + (dot ? 80 : 52), h = 66;
  ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
  if (dot) { ctx.fillStyle = PAL.gold; ctx.beginPath(); ctx.arc(x + 30, y + h / 2, 8, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = color; ctx.textBaseline = 'middle'; ctx.fillText(text, x + (dot ? 54 : 26), y + h / 2 + 2);
  ctx.textBaseline = 'alphabetic';
  return w;
}

function drawDay(ctx, W, H, d, k) {
  const rest = d.f.length === 0;
  ctx.fillStyle = PAL.card; ctx.beginPath(); ctx.roundRect(4, 4, W - 8, H - 8, 44); ctx.fill();
  ctx.strokeStyle = 'rgba(22,20,15,.08)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = PAL.goldDeep; ctx.font = '500 28px Onest'; ctx.letterSpacing = '5px';
  ctx.fillText(d.n.toLocaleUpperCase('az'), 52, 92); ctx.letterSpacing = '0px';
  // həftə nöqtələri: bu gün qızılı
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i === k ? PAL.gold : 'rgba(22,20,15,.13)';
    ctx.beginPath(); ctx.arc(W - 52 - (6 - i) * 24, 84, i === k ? 8 : 6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = PAL.ink; ctx.font = '500 82px Onest'; ctx.letterSpacing = '-3px';
  ctx.fillText(d.t, 48, 204); ctx.letterSpacing = '0px';
  ctx.fillStyle = PAL.inkSoft; ctx.font = '400 38px Onest'; ctx.fillText(d.s, 52, 264);
  ctx.fillStyle = 'rgba(22,20,15,.08)'; ctx.fillRect(52, 312, W - 104, 2);

  if (rest) {
    ctx.fillStyle = PAL.inkSoft; ctx.font = '400 38px Onest';
    ['Əzələ məşqdə yorulur,', 'istirahətdə böyüyür.'].forEach((l, i) => ctx.fillText(l, 52, 388 + i * 54));
  } else {
    ctx.fillStyle = 'rgba(22,20,15,.45)'; ctx.font = '500 26px Onest'; ctx.letterSpacing = '4px';
    ctx.fillText('FOKUS', 52, 372); ctx.letterSpacing = '0px';
    let x = 52, y = 398;
    d.f.forEach((f) => {
      ctx.font = '500 36px Onest';
      const need = ctx.measureText(f).width + 80;
      if (x + need > W - 52) { x = 52; y += 82; }
      x += pill(ctx, x, y, f, { fill: '#f4efe6', color: PAL.ink, dot: true }) + 14;
    });
  }
  // aşağı: video işarəsi (05-ə körpü) və ya bərpa
  const by = H - 136;
  ctx.fillStyle = rest ? '#f4efe6' : '#1d1b17'; ctx.beginPath(); ctx.roundRect(40, by, W - 80, 96, 28); ctx.fill();
  ctx.fillStyle = rest ? PAL.goldDeep : PAL.gold;
  if (rest) { ctx.beginPath(); ctx.arc(90, by + 44, 15, Math.PI * 0.35, Math.PI * 1.75); ctx.lineTo(90, by + 44); ctx.fill(); }
  else { ctx.beginPath(); ctx.moveTo(80, by + 26); ctx.lineTo(108, by + 44); ctx.lineTo(80, by + 62); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = rest ? PAL.ink : '#fff'; ctx.font = '500 33px Onest';
  ctx.textBaseline = 'middle'; ctx.fillText(rest ? 'Yuxu və bərpa' : 'Hər hərəkətin videosu', 132, by + 50); ctx.textBaseline = 'alphabetic';
}

/** from: kartların çıxdığı nöqtə (laptop ekranının mərkəzi, dünya). */
export function buildPlan(scene, origin, from) {
  const group = new THREE.Group();
  group.position.copy(origin);
  scene.add(group);
  const cards = DAYS.map((d, k) => {
    const ct = canvasTexture(600, 771, (c, w, h) => drawDay(c, w, h, d, k));
    const pivot = new THREE.Group();          // yelpik üçün fırlanma nöqtəsi: kartın alt ortası
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(DAY.w, DAY.h),
      texMaterial(ct.tex, { transparent: true, shade: 0.1 }));
    mesh.position.y = DAY.h / 2;
    const sh = shadowPlane(DAY.w, DAY.h, 0.2);
    mesh.add(sh);
    pivot.add(mesh);
    pivot.visible = false;
    group.add(pivot);
    return { pivot, mesh, sh, row: new THREE.Vector3((k - 3) * STEP, 0, (k % 2 ? -0.06 : 0.04)) };
  });

  /** Sıradakı k-cı kartın mərkəzinin dünya mövqeyi (kamera açarları üçün). */
  const cardCenter = (k) => origin.clone().add(cards[k].row);

  const stack = new THREE.Vector3(), row = new THREE.Vector3();
  const src = from.clone().sub(origin);
  function update(p, t) {
    const fan = phase(p, ...PLAN_P.fan), exit = phase(p, ...PLAN_P.exit);
    cards.forEach((c, k) => {
      // hər kart öz növbəsində ekrandan çıxır (kiçik → tam ölçü, önə və yuxarı)
      const rise = phase(p, PLAN_P.rise[0] + k * 0.008, PLAN_P.rise[1] - (6 - k) * 0.004);
      const inv = 1 - rise;
      const spread = phase(p, PLAN_P.spread[0] + k * 0.004, PLAN_P.spread[1] + k * 0.004);
      const o = k - 3;
      // dəstə: bir-birinin üstündə, alt ortadan yelpik kimi açılır
      stack.set(o * 0.012, -DAY.h / 2 + (6 - k) * 0.004, -k * 0.025);
      row.copy(c.row).y -= DAY.h / 2;
      c.pivot.position.lerpVectors(stack, row, spread);
      c.pivot.position.z += Math.sin(Math.PI * spread) * 0.35;                 // açılarkən önə çıxır
      c.pivot.position.lerp(src.clone().add(new THREE.Vector3(0, -DAY.h * 0.15, 0)), inv);
      c.pivot.position.y += Math.sin(Math.PI * rise) * 0.25 + Math.sin(t * 0.8 + k) * 0.012 * rise + exit * (1.2 + k * 0.08);
      c.pivot.scale.setScalar(Math.max(1e-3, 0.15 + 0.85 * rise));
      c.pivot.position.x += Math.sign(o) * exit * (1.2 + Math.abs(o) * 0.3);
      c.pivot.rotation.set(-inv * 0.25 + Math.sin(t * 0.7 + k) * 0.02 * rise,
        -inv * 0.3 - o * 0.035 * spread + Math.sin(t * 0.5 + k) * 0.035 * rise,
        lerp(inv * 0.2 + o * 0.11 * fan, 0, spread));
      // qalxarkən şəffaflaşmır (dəstədə alt kartın yazısı görünməsin) — yalnız çıxışda sönür
      const a = 1 - exit;
      c.pivot.visible = rise > 0.001 && a > 0.001;
      c.mesh.material.uniforms.opacity.value = a;
      c.sh.material.uniforms.opacity.value = 0.2 * a;
    });
  }

  return { update, cardCenter, origin: origin.clone() };
}
