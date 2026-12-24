// 06 — Telefondakı panelin ekranları (canvas): real paneldəki tünd dizayn, Ceyhunun planı ilə.
// Ana səhifə → 1-ci gün Push A məşqi → setlər; ayrıca istirahət pəncərəsi və 3D ikonların üzləri.
// Rəqəmlər yalnız plandan (set × təkrar) və bazadakı dietadan; çəki və nəticə uydurmuruq.
import { PAL } from './util.js';
import { DIETS } from './dieta-data.js';

export const BG = '#0b0b0a';
const CARD = '#171612', LINE = 'rgba(255,255,255,.07)', MUTED = 'rgba(255,255,255,.55)', SOFT = 'rgba(255,255,255,.08)';
const font = (w, s) => `${w} ${s}px Onest`;

// Push A (ekran.js-dəki planla eyni): hərəkət, alt yazı, set, atlas kafeli
export const DAY = { t: '1-ci gün — Push A', s: 'Sinə · Çiyin · Triceps' };
export const MOVES = [
  { n: 'Incline dumbbell press', s: 'Sinə · dumbbell', sets: '4 set × 8–10', tile: 0 },
  { n: 'Dumbbell shoulder press', s: 'Çiyin · dumbbell', sets: '3 set × 10–12', tile: 1 },
  { n: 'Lateral raise', s: 'Çiyin · dumbbell', sets: '4 set × 12–15', tile: 2 },
  { n: 'Triceps pushdown', s: 'Triceps · kabel', sets: '3 set × 12–15', tile: 3 },   // ekranda oynayan video budur (media/hero3.mp4)
];
const DIET = DIETS[1];                                       // Ceyhunun yağ yandırma 1-ci günü (baza)

// Ekran yerləri (720 px enində canvas): kamera və 3D hissələr də bunlardan istifadə edir
export const UI = {
  todayCard: { x: 36, y: 250, w: 648, h: 250 }, week: { y: 560 }, lib: { y: 700 }, diet: { y: 990 },
  video: { x: 40, y: 640, w: 640, h: 360 }, sets: { y: 1040, rowH: 92 }, button: { x: 40, y: 1340, w: 640, h: 96 },
};

function rr(c, x, y, w, h, r, fill, stroke) {
  c.beginPath(); c.roundRect(x, y, w, h, r);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = 2; c.stroke(); }
}
function text(c, s, x, y, f, color, align = 'left', spacing = 0) {
  c.font = f; c.fillStyle = color; c.textAlign = align; c.letterSpacing = `${spacing}px`;
  c.fillText(s, x, y); c.letterSpacing = '0px'; c.textAlign = 'left';
}
/** Yazı ayrılan enə sığmırsa şrift kiçilir (tərcümələr uzun ola bilir). */
function textFit(c, s, x, y, maxW, weight, size, color) {
  c.font = font(weight, size);
  text(c, s, x, y, font(weight, Math.floor(size * Math.min(1, maxW / c.measureText(s).width))), color);
}
function check(c, x, y, s, color = BG) {
  c.strokeStyle = color; c.lineWidth = s * 0.16; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(x - s * 0.32, y); c.lineTo(x - s * 0.08, y + s * 0.24); c.lineTo(x + s * 0.34, y - s * 0.24); c.stroke();
}
function tile(c, atlas, i, x, y, w, h, r = 14) {
  c.save(); c.beginPath(); c.roundRect(x, y, w, h, r); c.clip();
  c.drawImage(atlas, (i % 4) * 240, Math.floor(i / 4) * 135, 240, 135, x, y, w, h);
  c.restore();
}

function statusBar(c, W) {
  text(c, '18:42', 54, 58, font(600, 30), '#fff');
  rr(c, W - 118, 36, 54, 26, 8, null, 'rgba(255,255,255,.7)'); rr(c, W - 113, 41, 38, 16, 4, '#fff');
}

function tabBar(c, W, H, active) {
  rr(c, 60, H - 150, W - 120, 104, 52, '#1b1a16', LINE);
  const icons = ['home', 'dumbbell', 'apple', 'note', 'chart'];
  icons.forEach((k, i) => {
    const x = 60 + (W - 120) * (i + 0.5) / icons.length, y = H - 98;
    if (i === active) rr(c, x - 50, y - 36, 100, 72, 36, 'rgba(212,175,55,.16)');
    glyph(c, k, x, y, 40, i === active ? PAL.gold : 'rgba(255,255,255,.6)', 3);
  });
}

/** Ana səhifə: salam, bu günün məşqi, həftə, video kitabxana, bu günün dietası */
export function drawHome(c, W, H, { atlas, tap }) {
  c.fillStyle = BG; c.fillRect(0, 0, W, H);
  statusBar(c, W);
  rr(c, 36, 110, 76, 76, 38, '#2a261c'); text(c, 'C', 74, 162, font(600, 36), PAL.gold, 'center');
  text(c, 'Salam, Ceyhun', 132, 144, font(600, 38), '#fff');
  text(c, 'Həftə 1 · plan aktivdir', 132, 182, font(400, 26), MUTED);
  const tc = UI.todayCard;
  rr(c, tc.x, tc.y, tc.w, tc.h, 34, '#1d1a12', 'rgba(212,175,55,.35)');
  text(c, 'BU GÜNÜN MƏŞQİ', tc.x + 36, tc.y + 62, font(500, 22), PAL.gold, 'left', 4);
  text(c, 'Push A', tc.x + 36, tc.y + 140, font(600, 70), '#fff', 'left', -2);
  textFit(c, `${DAY.s} · 4 hərəkət · 14 set`, tc.x + 36, tc.y + 196, tc.w - 72, 400, 26, MUTED);
  rr(c, tc.x + tc.w - 120, tc.y + 90, 84, 84, 42, PAL.gold); glyph(c, 'arrow', tc.x + tc.w - 78, tc.y + 132, 34, BG, 4);
  text(c, 'Bu həftə', 40, UI.week.y - 18, font(500, 28), '#fff');
  ['B.e', 'Ç.a', 'Ç', 'C.a', 'C', 'Ş', 'B'].forEach((d, i) => {
    const x = 40 + i * 92, y = UI.week.y;
    const today = i === 0, train = i < 5;
    rr(c, x, y, 80, 100, 24, today ? 'rgba(212,175,55,.14)' : CARD, today ? PAL.gold : LINE);
    text(c, d, x + 40, y + 40, font(500, 22), today ? PAL.gold : MUTED, 'center');
    c.fillStyle = train ? (today ? PAL.gold : 'rgba(255,255,255,.4)') : 'rgba(255,255,255,.12)';
    c.beginPath(); c.arc(x + 40, y + 72, 7, 0, Math.PI * 2); c.fill();
  });
  const ly = UI.lib.y;
  rr(c, 36, ly, 648, 250, 30, CARD, LINE);
  text(c, 'Video kitabxana', 72, ly + 60, font(500, 30), '#fff');
  text(c, 'Hər hərəkətin videosu', 72, ly + 98, font(400, 24), MUTED);
  [0, 1, 2, 3].forEach((k, i) => tile(c, atlas, k, 72 + i * 150, ly + 126, 138, 88, 14));
  const dy = UI.diet.y;
  rr(c, 36, dy, 648, 210, 30, CARD, LINE);
  text(c, 'Bu günün dietası', 72, dy + 60, font(500, 30), '#fff');
  text(c, `${DIET.kcal} kkal`, 648, dy + 60, font(600, 30), PAL.gold, 'right');
  [['Zülal', DIET.p, 200], ['Karb.', DIET.c, 260], ['Yağ', DIET.f, 90]].forEach(([k, v, max], i) => {
    const x = 72 + i * 200;
    text(c, k, x, dy + 116, font(400, 23), MUTED); text(c, `${v} q`, x + 170, dy + 116, font(500, 23), '#fff', 'right');
    rr(c, x, dy + 140, 170, 10, 5, SOFT); rr(c, x, dy + 140, 170 * Math.min(1, v / max), 10, 5, PAL.gold);
  });
  tabBar(c, W, H, 0);
  if (tap) tapRing(c, tap);
}

function drawSets(c, W, done, finished) {
  for (let k = 0; k < 3; k++) {
    const y = UI.sets.y + k * UI.sets.rowH, ok = k < done, cur = k === done && !finished;
    rr(c, 40, y, W - 80, UI.sets.rowH - 14, 22, cur ? '#1d1a12' : CARD, cur ? 'rgba(212,175,55,.45)' : LINE);
    rr(c, 62, y + 20, 92, 38, 19, ok || cur ? 'rgba(212,175,55,.18)' : SOFT);
    text(c, `Set ${k + 1}`, 108, y + 47, font(600, 22), ok || cur ? PAL.gold : MUTED, 'center');
    text(c, '12–15 təkrar', 180, y + 48, font(500, 25), '#fff');
    const restX = Math.max(370, 180 + c.measureText('12–15 təkrar').width + 18);   // tərcümədə yazı uzundur: üst-üstə düşməsin
    text(c, 'İstirahət 90 san', restX, y + 48, font(400, 22), MUTED);
    if (ok) { rr(c, W - 106, y + 19, 40, 40, 20, PAL.gold); check(c, W - 86, y + 39, 24); }
    else rr(c, W - 106, y + 19, 40, 40, 20, null, 'rgba(255,255,255,.25)');
  }
}

/** Məşq: görülən 3 hərəkət, aktiv hərəkət (video), setlər, düymə. done = bitən set sayı, finished = son kart 0..1 */
export function drawWorkout(c, W, H, { atlas, hero, done, tap, finished }) {
  c.fillStyle = BG; c.fillRect(0, 0, W, H);
  statusBar(c, W);
  glyph(c, 'back', 56, 136, 34, '#fff', 4);
  text(c, DAY.t.toLocaleUpperCase('az'), 96, 148, font(600, 30), '#fff', 'left', 1);
  const prog = (3 + done / 3) / 4;
  text(c, 'Hərəkət 4 / 4', 40, 214, font(400, 24), MUTED);
  text(c, `${Math.round(prog * 100)}%`, W - 40, 214, font(500, 24), PAL.gold, 'right');
  rr(c, 40, 232, W - 80, 10, 5, SOFT); rr(c, 40, 232, (W - 80) * prog, 10, 5, PAL.gold);
  MOVES.slice(0, 3).forEach((m, i) => {
    const y = 270 + i * 74;
    rr(c, 40, y, W - 80, 62, 18, CARD);
    tile(c, atlas, m.tile, 52, y + 8, 82, 46, 10);
    text(c, m.n, 152, y + 42, font(500, 25), 'rgba(255,255,255,.8)');
    rr(c, W - 96, y + 13, 36, 36, 18, PAL.gold); check(c, W - 78, y + 31, 22);
  });
  const m = MOVES[3], v = UI.video;
  text(c, m.n, 40, 548, font(600, 44), '#fff', 'left', -1);
  text(c, `${m.s} · ${m.sets}`, 40, 596, font(400, 25), MUTED);
  c.save(); c.beginPath(); c.roundRect(v.x, v.y, v.w, v.h, 26); c.clip();
  if (hero && hero.readyState >= 2) c.drawImage(hero, v.x, v.y, v.w, v.h); else tile(c, atlas, m.tile, v.x, v.y, v.w, v.h, 0);
  c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(v.x, v.y, v.w, v.h); c.restore();
  rr(c, v.x + v.w / 2 - 56, v.y + v.h / 2 - 56, 112, 112, 56, PAL.gold); glyph(c, 'play', v.x + v.w / 2 + 6, v.y + v.h / 2, 44, BG);
  rr(c, v.x + 20, v.y + v.h - 62, 172, 42, 21, 'rgba(0,0,0,.6)'); text(c, 'Videoya bax', v.x + 106, v.y + v.h - 33, font(500, 22), '#fff', 'center');
  drawSets(c, W, done, finished > 0);
  const b = UI.button, end = done >= 3;
  rr(c, b.x, b.y, b.w, b.h, b.h / 2, end ? '#1d1a12' : PAL.gold, end ? PAL.gold : null);
  text(c, end ? 'HƏRƏKƏT TAMAMLANDI' : 'SETİ BİTİR', b.x + b.w / 2, b.y + 60, font(600, 28), end ? PAL.gold : BG, 'center', 3);
  if (finished > 0) drawDone(c, W, H, finished);
  if (tap) tapRing(c, tap);
}

/** Günün sonu: hamısı tamamlandı kartı (a: görünmə 0..1) */
function drawDone(c, W, H, a) {
  c.fillStyle = `rgba(0,0,0,${(0.55 * a).toFixed(3)})`; c.fillRect(0, 0, W, H);
  const y = 420 + (1 - a) * 80;
  c.globalAlpha = a;
  rr(c, 60, y, W - 120, 520, 44, '#1a1813', PAL.gold);
  rr(c, W / 2 - 70, y + 60, 140, 140, 70, PAL.gold); check(c, W / 2, y + 130, 80);
  text(c, 'Push A tamamlandı', W / 2, y + 290, font(600, 44), '#fff', 'center', -1);
  text(c, '4 / 4 hərəkət · 14 set', W / 2, y + 346, font(400, 28), MUTED, 'center');
  rr(c, 120, y + 400, W - 240, 76, 38, SOFT); text(c, 'Sabah: Pull A', W / 2, y + 449, font(500, 26), PAL.gold, 'center');
  c.globalAlpha = 1;
}

/** Barmaq toxunuşu: { x, y, on 0..1, press 0..1 } */
function tapRing(c, { x, y, on, press }) {
  if (on <= 0) return;
  c.fillStyle = `rgba(212,175,55,${(0.3 * on).toFixed(3)})`;
  c.beginPath(); c.arc(x, y, 46 - press * 10, 0, Math.PI * 2); c.fill();
  c.strokeStyle = PAL.gold; c.globalAlpha = on * (1 - press * 0.7); c.lineWidth = 4;
  c.beginPath(); c.arc(x, y, 46 + press * 30, 0, Math.PI * 2); c.stroke(); c.globalAlpha = 1;
}

/** İstirahət pəncərəsi: qalan saniyə (90-dan aşağı) */
export function drawRest(c, W, H, left) {
  rr(c, 4, 4, W - 8, H - 8, 46, '#141310', 'rgba(212,175,55,.4)');
  rr(c, W / 2 - 40, 22, 80, 8, 4, 'rgba(255,255,255,.25)');
  text(c, 'İSTİRAHƏT', W / 2, 86, font(500, 24), PAL.gold, 'center', 6);
  const cx = W / 2, cy = 270, r = 140;
  c.lineWidth = 18; c.lineCap = 'round';
  c.strokeStyle = '#2a2822'; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = PAL.gold; c.beginPath(); c.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left / 90); c.stroke();
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * Math.PI * 2, l = i % 5 ? 8 : 16;
    c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(cx + Math.cos(a) * (r - 30), cy + Math.sin(a) * (r - 30));
    c.lineTo(cx + Math.cos(a) * (r - 30 - l), cy + Math.sin(a) * (r - 30 - l)); c.stroke();
  }
  const mm = Math.floor(left / 60), ss = Math.floor(left % 60);
  text(c, `0${mm}:${String(ss).padStart(2, '0')}`, cx, cy + 30, font(600, 84), '#fff', 'center', -2);
  text(c, '/ 01:30', cx, cy + 74, font(400, 24), MUTED, 'center');
  [['−15s', 40, 150], ['DAYANDIR', 210, 300], ['+15s', 530, 150]].forEach(([s, x, w]) => {
    rr(c, x, 452, w, 80, 24, '#1f1d18', LINE); text(c, s, x + w / 2, 502, font(600, 24), '#fff', 'center', 1);
  });
}

/** 3D ikonun üzü: tünd şüşə kafel + qızılı simvol */
export function drawIcon(c, W, H, kind) {
  const g = c.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#2a271f'); g.addColorStop(1, '#100f0c');
  rr(c, 4, 4, W - 8, H - 8, W * 0.24, g, 'rgba(212,175,55,.7)');
  const hl = c.createLinearGradient(0, 0, 0, H * 0.5);
  hl.addColorStop(0, 'rgba(255,255,255,.14)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
  rr(c, 10, 10, W - 20, H * 0.45, W * 0.2, hl);
  glyph(c, kind, W / 2, H / 2, W * 0.5, PAL.gold, W * 0.05);
}

function glyphShape(c, kind, x, y, h) {
  if (kind === 'play') { c.moveTo(x - h * 0.55, y - h * 0.7); c.lineTo(x + h * 0.75, y); c.lineTo(x - h * 0.55, y + h * 0.7); c.closePath(); c.fill(); }
  else if (kind === 'arrow') { c.moveTo(x - h * 0.5, y + h * 0.5); c.lineTo(x + h * 0.5, y - h * 0.5); c.moveTo(x - h * 0.2, y - h * 0.5); c.lineTo(x + h * 0.5, y - h * 0.5); c.lineTo(x + h * 0.5, y + h * 0.2); c.stroke(); }
  else if (kind === 'back') { c.moveTo(x + h * 0.25, y - h * 0.6); c.lineTo(x - h * 0.35, y); c.lineTo(x + h * 0.25, y + h * 0.6); c.stroke(); }
  else if (kind === 'dumbbell') {
    c.moveTo(x - h * 0.55, y); c.lineTo(x + h * 0.55, y); c.stroke();
    [-1, 1].forEach((sg) => {
      c.beginPath(); c.roundRect(x + sg * h * 0.55 - h * 0.14, y - h * 0.5, h * 0.28, h, h * 0.08);
      c.roundRect(x + sg * h * 0.9 - h * 0.1, y - h * 0.3, h * 0.2, h * 0.6, h * 0.06); c.fill();
    });
  } else if (kind === 'timer') {
    c.arc(x, y + h * 0.08, h * 0.72, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(x, y + h * 0.08); c.lineTo(x, y - h * 0.38); c.moveTo(x - h * 0.2, y - h * 0.9); c.lineTo(x + h * 0.2, y - h * 0.9); c.stroke();
  } else if (kind === 'calendar') {
    c.roundRect(x - h * 0.8, y - h * 0.6, h * 1.6, h * 1.4, h * 0.18); c.stroke();
    c.beginPath(); c.moveTo(x - h * 0.8, y - h * 0.15); c.lineTo(x + h * 0.8, y - h * 0.15);
    c.moveTo(x - h * 0.4, y - h * 0.85); c.lineTo(x - h * 0.4, y - h * 0.4); c.moveTo(x + h * 0.4, y - h * 0.85); c.lineTo(x + h * 0.4, y - h * 0.4); c.stroke();
    c.beginPath(); c.arc(x - h * 0.35, y + h * 0.3, h * 0.12, 0, Math.PI * 2); c.fill();
  } else if (kind === 'trophy') {
    c.moveTo(x - h * 0.55, y - h * 0.7); c.lineTo(x + h * 0.55, y - h * 0.7); c.lineTo(x + h * 0.45, y + h * 0.05);
    c.quadraticCurveTo(x, y + h * 0.4, x - h * 0.45, y + h * 0.05); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(x, y + h * 0.3); c.lineTo(x, y + h * 0.65); c.moveTo(x - h * 0.4, y + h * 0.75); c.lineTo(x + h * 0.4, y + h * 0.75); c.stroke();
    c.beginPath(); c.arc(x - h * 0.6, y - h * 0.35, h * 0.25, Math.PI * 0.5, Math.PI * 1.5); c.stroke();
    c.beginPath(); c.arc(x + h * 0.6, y - h * 0.35, h * 0.25, Math.PI * 1.5, Math.PI * 0.5); c.stroke();
  } else if (kind === 'home') {
    c.moveTo(x - h * 0.7, y); c.lineTo(x, y - h * 0.65); c.lineTo(x + h * 0.7, y);
    c.moveTo(x - h * 0.5, y - h * 0.15); c.lineTo(x - h * 0.5, y + h * 0.65); c.lineTo(x + h * 0.5, y + h * 0.65); c.lineTo(x + h * 0.5, y - h * 0.15); c.stroke();
  } else if (kind === 'apple') {
    c.arc(x, y + h * 0.15, h * 0.55, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(x, y - h * 0.4); c.quadraticCurveTo(x + h * 0.1, y - h * 0.75, x + h * 0.35, y - h * 0.8); c.stroke();
  } else if (kind === 'note') {
    c.roundRect(x - h * 0.55, y - h * 0.7, h * 1.1, h * 1.4, h * 0.12); c.stroke();
    c.beginPath(); [-0.25, 0.05, 0.35].forEach((k) => { c.moveTo(x - h * 0.3, y + h * k); c.lineTo(x + h * 0.3, y + h * k); }); c.stroke();
  } else if (kind === 'chart') {
    [-0.5, 0, 0.5].forEach((k, i) => { c.moveTo(x + h * k, y + h * 0.6); c.lineTo(x + h * k, y + h * (0.2 - i * 0.4)); }); c.stroke();
  }
}

/** Simvollar (x, y mərkəz, s ölçü) */
export function glyph(c, kind, x, y, s, color, lw = 3) {
  if (kind === 'check') { check(c, x, y, s, color); return; }
  c.save(); c.strokeStyle = color; c.fillStyle = color; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath();
  glyphShape(c, kind, x, y, s / 2);
  c.restore();
}
