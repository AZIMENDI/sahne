// 01 — Zəng: real iPhone-da Ceyhunun görüntülü zəngi, telefondan uçub çıxan fayllar.
// Rəqəm uydurmuruq: ölçülər kartında yalnız "göndərildi" işarələri var. Profil şəkli yoxdur.
import * as THREE from 'three';
import { canvasTexture, flatMaterial, texMaterial, shadowPlane, phase, lerp, PAL } from './util.js';
import { loadPhone, SCREEN_PX, PHONE_H } from './telefon.js';

export const CARD = { w: 0.55, h: 0.733 };
const PHONE_W = PHONE_H * 0.0795 / 0.1634;

// ---------- Zəng ekranı (iOS üslubunda, canvas) ----------
function icon(ctx, kind, x, y, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = '#fff'; ctx.fillStyle = '#fff'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (kind === 'mic') {
    ctx.beginPath(); ctx.roundRect(-11, -30, 22, 38, 11); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -2, 21, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 19); ctx.lineTo(0, 30); ctx.stroke();
  } else if (kind === 'cam') {
    ctx.beginPath(); ctx.roundRect(-30, -17, 40, 34, 8); ctx.fill();
    ctx.beginPath(); ctx.moveTo(14, -5); ctx.lineTo(32, -15); ctx.lineTo(32, 15); ctx.lineTo(14, 5); ctx.closePath(); ctx.fill();
  } else if (kind === 'spk') {
    ctx.beginPath(); ctx.moveTo(-26, -9); ctx.lineTo(-14, -9); ctx.lineTo(2, -24); ctx.lineTo(2, 24); ctx.lineTo(-14, 9); ctx.lineTo(-26, 9); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(6, 0, 14, -0.3 * Math.PI, 0.3 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(6, 0, 26, -0.3 * Math.PI, 0.3 * Math.PI); ctx.stroke();
  } else {                                           // dəstək: end = aşağı, acc = yuxarı
    ctx.rotate(kind === 'end' ? Math.PI * 0.75 : -Math.PI * 0.25);
    ctx.beginPath(); ctx.roundRect(-32, -9, 64, 18, 9); ctx.fill();
    ctx.beginPath(); ctx.roundRect(-34, -9, 16, 26, 6); ctx.fill();
    ctx.beginPath(); ctx.roundRect(18, -9, 16, 26, 6); ctx.fill();
  }
  ctx.restore();
}

function statusBar(ctx, W) {
  ctx.fillStyle = '#fff'; ctx.font = '600 30px Onest'; ctx.textAlign = 'left';
  ctx.fillText('9:41', 78, 66);
  [0, 1, 2, 3].forEach((i) => ctx.fillRect(W - 196 + i * 12, 60 - 7 - i * 5, 8, 12 + i * 5));
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(W - 128, 44, 46, 22, 6); ctx.stroke();
  ctx.fillRect(W - 124, 48, 32, 14); ctx.fillRect(W - 80, 50, 4, 10);
  ctx.fillStyle = '#000'; ctx.beginPath(); ctx.roundRect(W / 2 - 92, 22, 184, 62, 31); ctx.fill();   // dynamic island
}

function roundButton(ctx, x, y, r, fill, kind, label) {
  ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  icon(ctx, kind, x, y);
  if (label) { ctx.fillStyle = 'rgba(255,255,255,.82)'; ctx.font = '500 25px Onest'; ctx.textAlign = 'center'; ctx.fillText(label, x, y + r + 40); }
}

function drawFiles(ctx, W, photos, progress) {
  const y0 = 560, cw = 128, ch = 170, gap = 22, x0 = (W - (cw * 4 + gap * 3)) / 2;
  ctx.fillStyle = 'rgba(255,255,255,.09)'; ctx.beginPath(); ctx.roundRect(x0 - 30, y0 - 40, W - 2 * x0 + 60, ch + 170, 36); ctx.fill();
  [photos[0], photos[1], 'Ölçülər', 'Qeydlər'].forEach((f, i) => {
    const x = x0 + i * (cw + gap);
    ctx.save(); ctx.beginPath(); ctx.roundRect(x, y0, cw, ch, 16); ctx.clip();
    if (typeof f === 'string') {
      ctx.fillStyle = PAL.card; ctx.fillRect(x, y0, cw, ch);
      ctx.fillStyle = PAL.goldDeep; ctx.font = '600 20px Onest'; ctx.textAlign = 'center'; ctx.fillText(f, x + cw / 2, y0 + 40);
      ctx.fillStyle = 'rgba(22,20,15,.16)';
      [0, 1, 2, 3, 4].forEach((k) => ctx.fillRect(x + 20, y0 + 64 + k * 20, cw - 40 - (k % 2) * 24, 7));
    } else {
      const s = Math.max(cw / f.width, ch / f.height);
      ctx.drawImage(f, x + (cw - f.width * s) / 2, y0 + (ch - f.height * s) / 2, f.width * s, f.height * s);
    }
    ctx.restore();
  });
  const by = y0 + ch + 60;
  ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.beginPath(); ctx.roundRect(x0, by, W - 2 * x0, 10, 5); ctx.fill();
  ctx.fillStyle = progress >= 1 ? '#34c759' : PAL.gold; ctx.beginPath(); ctx.roundRect(x0, by, (W - 2 * x0) * Math.max(progress, 0.03), 10, 5); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = '500 26px Onest'; ctx.textAlign = 'center';
  ctx.fillText(progress >= 1 ? '4 fayl göndərildi ✓' : `Göndərilir… ${Math.round(progress * 100)}%`, W / 2, by + 56);
}

function drawCall(ctx, W, H, st, photos) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#3b342a'); g.addColorStop(0.45, '#1b1815'); g.addColorStop(1, '#0d0c0b');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, 260, 10, W / 2, 260, W * 0.9);
  glow.addColorStop(0, 'rgba(212,175,55,.28)'); glow.addColorStop(1, 'rgba(212,175,55,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  statusBar(ctx, W);

  ctx.textAlign = 'center';
  ctx.fillStyle = PAL.gold; ctx.font = '600 24px Onest'; ctx.letterSpacing = '7px';
  ctx.fillText('AZIMANDI TEAM', W / 2, 236); ctx.letterSpacing = '0px';
  ctx.fillStyle = '#fff'; ctx.font = '500 88px Onest'; ctx.fillText('Ceyhun', W / 2, 336);
  ctx.fillStyle = 'rgba(255,255,255,.62)'; ctx.font = '500 32px Onest'; ctx.fillText(st.line, W / 2, 392);

  if (st.files != null) drawFiles(ctx, W, photos, st.files);
  if (st.kind === 'incoming') {
    roundButton(ctx, 190, H - 250, 68, '#ff3b30', 'end', 'İmtina');
    roundButton(ctx, W - 190, H - 250, 68, '#34c759', 'acc', 'Qəbul et');
  } else {
    const glass = 'rgba(255,255,255,.17)';
    [['spk', 'Səs'], ['cam', 'Kamera'], ['mic', 'Səssiz']].forEach(([k, l], i) => roundButton(ctx, W / 2 + (i - 1) * 200, H - 390, 62, glass, k, l));
    roundButton(ctx, W / 2, H - 170, 64, '#ff3b30', 'end');
  }
  ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.roundRect(W / 2 - 120, H - 30, 240, 9, 5); ctx.fill();
}

function callState(p) {
  if (p < 0.045) return { kind: 'incoming', line: 'görüntülü zəng gəlir…', key: 'in' };
  const secs = 4 + Math.floor((p - 0.045) * 1400);
  const mmss = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
  const files = p < 0.11 ? null : Math.min(1, (p - 0.11) / 0.07);
  const q = files == null ? -1 : Math.round(files * 20);
  return { kind: 'call', line: `görüntülü zəng · ${mmss}`, files: files == null ? null : q / 20, key: `c${mmss}${q}` };
}

// ---------- Açıq kartlar ----------
function drawList(ctx, W, H, title, sub, rows) {
  ctx.fillStyle = PAL.card; ctx.beginPath(); ctx.roundRect(4, 4, W - 8, H - 8, 44); ctx.fill();
  ctx.strokeStyle = 'rgba(22,20,15,.08)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = PAL.ink; ctx.font = '500 56px Onest'; ctx.fillText(title, 52, 116);
  ctx.fillStyle = PAL.inkSoft; ctx.font = '500 29px Onest'; ctx.fillText(sub, 52, 164);
  rows.forEach((label, i) => {
    const y = 262 + i * 92;
    ctx.fillStyle = 'rgba(22,20,15,.07)'; ctx.fillRect(52, y - 56, W - 104, 2);
    ctx.fillStyle = PAL.ink; ctx.font = '500 37px Onest'; ctx.fillText(label, 52, y);
    ctx.fillStyle = PAL.gold; ctx.beginPath(); ctx.arc(W - 82, y - 12, 23, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(W - 93, y - 12); ctx.lineTo(W - 85, y - 4); ctx.lineTo(W - 71, y - 21); ctx.stroke();
  });
}

/** Faylların zəng səhnəsindəki yerləri (telefona görə). 0 ön şəkil, 1 arxa şəkil, 2 ölçülər, 3 söhbət. */
export function slots(aspect) {
  const tall = aspect < 0.8;
  const sx = tall ? 0.34 : 0.98, top = tall ? 0.62 : 0.34, bottom = tall ? -0.94 : -0.34;
  return [
    { pos: new THREE.Vector3(-sx, top, -0.45), rotY: 0.14 },
    { pos: new THREE.Vector3(sx, top + 0.04, -0.7), rotY: -0.14 },
    { pos: new THREE.Vector3(-sx, bottom, -0.6), rotY: 0.1 },
    { pos: new THREE.Vector3(sx, bottom - 0.02, -0.35), rotY: -0.1 },
  ];
}

export async function buildZeng(scene, origin, photos) {
  const screenCv = canvasTexture(SCREEN_PX.w, SCREEN_PX.h, () => {});
  const { phone, screen } = await loadPhone('model/iphone.glb', screenCv.tex);
  let key = '';
  const setState = (p) => {
    const st = callState(p);
    if (st.key === key) return;
    key = st.key;
    screenCv.redraw((ctx, w, h) => drawCall(ctx, w, h, st, photos));
  };

  const group = new THREE.Group();            // stansiya (kartlar buna bağlıdır)
  group.position.copy(origin);
  scene.add(group);
  const holder = new THREE.Group();           // telefonun öz hərəkəti
  holder.add(phone);
  group.add(holder);

  const rings = [0, 1, 2].map(() => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.606, 128), flatMaterial(PAL.goldDeep, { transparent: true }));
    m.position.z = -0.05;
    group.add(m);
    return m;
  });

  const listCards = [
    canvasTexture(600, 800, (c, w, h) => drawList(c, w, h, 'Ölçülər', 'Başlanğıc · göndərildi', ['Boy', 'Çəki', 'Bel', 'Sinə', 'Qol', 'Bud'])),
    canvasTexture(600, 800, (c, w, h) => drawList(c, w, h, 'Zəngdə danışdıq', 'Hər şeyi bir-bir', ['Məqsəd', 'Çətinliklər', 'Gündəlik rejim', 'Qidalanma', 'Məşq təcrübəsi', 'Sağlamlıq'])),
  ].map((ct) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(CARD.w, CARD.h), texMaterial(ct.tex, { transparent: true }));
    const sh = shadowPlane(CARD.w, CARD.h, 0.2);
    m.add(sh);
    m.visible = false;
    group.add(m);
    return { m, sh };
  });

  const start = new THREE.Vector3(0, 0, -0.02);
  /** Kartın telefonun arxasından öz yerinə uçuşu (dəstə kimi açılır): f 0→1. */
  const flyTo = (mesh, slot, f, t, k) => {
    mesh.position.lerpVectors(start, slot.pos, f);
    mesh.position.z += Math.sin(Math.PI * f) * 0.3;
    mesh.position.y += Math.sin(t * 0.8 + k) * 0.014 * f;
    mesh.rotation.set(Math.sin(t * 0.5 + k) * 0.03 * f, slot.rotY * f + Math.sin(t * 0.6 + k) * 0.04 * f, (1 - f) * (k % 2 ? 0.35 : -0.35));
    mesh.scale.setScalar(lerp(0.3, 1, f));
  };

  function update(p, t, aspect) {
    setState(p);
    // səhnənin ilk kadrında telefon artıq çoxu kadrdadır və zəng çalır (L2)
    const enter = phase(p, -0.07, 0.04), hang = phase(p, 0.2, 0.27), inv = 1 - enter;
    holder.position.set(0, -inv * 1.55 - hang * 1.7 + Math.sin(t * 1.05) * 0.012, inv * 0.3);
    holder.rotation.set(-inv * 0.75 - hang * 0.85 + Math.sin(t * 0.8) * 0.02,
      -inv * 0.6 + Math.sin(t * 0.55) * 0.07, inv * 0.2);
    const ring = 1 - phase(p, 0.04, 0.08);
    rings.forEach((m, k) => {
      const s = (t * 0.5 + k / 3) % 1;
      m.scale.setScalar(1 + s * 1.4);
      m.material.uniforms.opacity.value = (1 - s) * 0.45 * ring * enter;
      m.visible = ring * enter > 0.001;
    });
    const sl = slots(aspect);
    const away = phase(p, 0.21, 0.27);
    listCards.forEach(({ m, sh }, k) => {
      const f = phase(p, 0.13 + 0.02 * k, 0.19 + 0.02 * k);
      m.visible = f > 0 && away < 1;
      flyTo(m, sl[2 + k], f, t, k + 2);
      m.position.z -= away * 1.6;
      m.material.uniforms.opacity.value = f * (1 - away);
      sh.material.uniforms.opacity.value = 0.2 * f * (1 - away);
    });
  }

  /** Telefon ekranının dünya mövqeyi (şəkillər buradan uçur). */
  const screenWorld = () => screen.getWorldPosition(new THREE.Vector3());
  return { group, origin: origin.clone(), update, screenWorld, phone: { w: PHONE_W, h: PHONE_H } };
}
