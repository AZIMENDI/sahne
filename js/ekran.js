// Monitorun ekranı: Azimandi paneli canlı işləyir. 03-də kursor hərəkət videosunu kitabxanadan götürür,
// sürüşdürüb günə atır, günləri doldurur, "Göndər"ə basır. 04-də eyni şey yeməklərlə: 70 yeməkli kitabxana
// sürüşür, yeməklər öğünlərə atılır, 46 gün bir-bir keçir. Ekran yalnız vəziyyət dəyişəndə yenidən çəkilir;
// sürüşdürülən kart, kursor və yemək kitabxanası ayrıca qatlardır (ekrandan qalxır → 3D hiss olunur).
// Axıcılıq: hərəkət şəkilləri divarın atlas videolarından canlı oynayır; kart yerinə düz şəklin üstünə enir və
// sıra yumşaq açılır; gün sekmələrində qara işarə sürüşür; makro zolaqları dolaraq artır (keçidlər 1/20 addımla çəkilir).
import * as THREE from 'three';
import { canvasTexture, texMaterial, shadowPlane, imageTexture, phase, clamp, lerp, smooth, PAL } from './util.js';
import { DIETS } from './dieta-data.js';
import { DISH_NAMES } from './yemek-adlari.js';

const CW = 1740;
const BG = '#f6f2ea', PANEL = '#fffdf9', DARK = '#1d1b17', LINE = 'rgba(22,20,15,.08)', SOFT = '#f4eee3';
const MOVES = [
  ['Incline dumbbell press', 'Sinə · dumbbell'], ['Dumbbell shoulder press', 'Çiyin · dumbbell'],
  ['Lateral raise', 'Çiyin · dumbbell'], ['Triceps pushdown', 'Triceps · kabel'], ['Chest press', 'Sinə · trenajor'],
  ['Lat pulldown', 'Kürək · trenajor'], ['Seated cable row', 'Kürək · kabel'], ['Leg press', 'Bud · trenajor'],
  ['Barbell curl', 'Biceps · ştanq'], ['Push-up', 'Sinə · öz çəkisi'], ['Dumbbell curl', 'Biceps · dumbbell'],
  ['Incline curl', 'Biceps · dumbbell'],
];
// Günlər: hərəkət nömrəsi (MOVES) və ya şəkilsiz ad
const DAYS = [
  { tab: 'Push A', t: '1-ci gün · Push A', s: 'Sinə · Çiyin · Triceps', f: ['Çiyin xətti', 'Sinə'], m: [0, 1, 2, 3] },
  { tab: 'Pull A', t: '2-ci gün · Pull A', s: 'Kürək · Biceps', f: ['Kürək eni', 'Postur'], m: [5, 6, 8, 10] },
  { tab: 'Ayaq', t: '3-cü gün · Ayaq + qarın', s: 'Bud · Baldır · Qarın', f: ['Bel'], m: [7, 'Romanian deadlift', 'Leg extension', 'Cable crunch'] },
  { tab: 'Push B', t: '4-cü gün · Push B', s: 'Sinə · Çiyin · Triceps', f: ['Sinə', 'Qol'], m: [4, 9, 2, 3] },
  { tab: 'Pull B', t: '5-ci gün · Pull B', s: 'Kürək · Biceps', f: ['Kürək eni', 'Qol'], m: [5, 6, 11, 8] },
  { tab: 'İstirahət', t: '6-cı gün · İstirahət', s: 'Bərpa günü', f: [], m: [] },
  { tab: 'İstirahət', t: '7-ci gün · İstirahət', s: 'Bərpa günü', f: [], m: [] },
];
// Hər hərəkət şəklinin divar videosundakı yeri: [atlas, kafel] (8×8 tor). img/hereket_atlas.jpg bu kafellərin kadrıdır.
const MOVE_TILE = [[1, 33], [2, 22], [0, 33], [0, 4], [1, 48], [1, 2], [0, 13], [2, 10], [0, 41], [1, 51], [0, 30], [0, 48]];
const q20 = (v) => Math.round(v * 20) / 20;           // keçid addımı: ekran yalnız bu addımla yenidən çəkilir
const SETS = ['4 set × 8–10', '3 set × 10–12', '4 set × 12–15', '3 set × 12–15'];
const MEALS = ['Səhər yeməyi', 'Günorta', 'Axşam', 'Qəlyanaltı'];
const MEAL_SHARE = [0.25, 0.35, 0.3, 0.1];
const PHASE_NAME = { ilk: 'İlk dieta', yag: 'Yağ yandırma', peak: 'Peak week', kutle: 'Kütlə' };

// Ekran düzülüşü (canvas px)
const LIB = { x: 36, y: 262, w: 604, rowH: 150 };
const SLOT = { x: 706, y: 368, w: 968, h: 136, gap: 14 };
const TAB = { x: 706, y: 146, w: 138, h: 66, gap: 4 };
const SEND = { x: 1486, y: 20, w: 218, h: 60 };
const NAV = { plan: 360, diet: 520 };              // üst menyu: Plan / Qidalanma
const GRID = { cols: 4, tile: 151, rowH: 176, H: 3168, viewH: 714 };

const font = (w, s) => `${w} ${s}px Onest`;
function rr(ctx, x, y, w, h, r, fill, stroke) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 3; ctx.stroke(); }
}
function text(ctx, s, x, y, f, c, align = 'left') { ctx.font = f; ctx.fillStyle = c; ctx.textAlign = align; ctx.fillText(s, x, y); ctx.textAlign = 'left'; }
function fitText(ctx, s, maxW) {
  if (ctx.measureText(s).width <= maxW) return s;
  while (s.length > 3 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1);
  return s + '…';
}
function play(ctx, x, y, r) {
  ctx.fillStyle = 'rgba(22,20,15,.55)'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x - r * 0.3, y - r * 0.45); ctx.lineTo(x + r * 0.5, y); ctx.lineTo(x - r * 0.3, y + r * 0.45); ctx.fill();
}

/** mount: ekranın mərkəzindəki qrup (laptop qapağına bağlı, vahidi metr); ranges: boot / plan / diet (qlobal p). */
export function buildEkran(mount, size, images, ranges, atlasTex = []) {
  const { w, h } = size;
  const CH = Math.round(CW * h / w);
  const px = w / CW;                                   // 1 canvas px → metr
  const [moveImg, dishImg] = images;
  const thumb = (ctx, i, x, y, tw, th, r = 14) => {
    ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, tw, th, r); ctx.clip();
    if (typeof i === 'number') ctx.drawImage(moveImg, (i % 4) * 240, Math.floor(i / 4) * 135, 240, 135, x, y, tw, th);
    else { ctx.fillStyle = '#e8e0d2'; ctx.fillRect(x, y, tw, th); }
    ctx.restore(); play(ctx, x + tw / 2, y + th / 2, th * 0.2);
  };
  const dish = (ctx, i, x, y, s) => ctx.drawImage(dishImg, (i % 10) * 256, Math.floor(i / 10) * 256, 256, 256, x, y, s, s);
  const rowY = (k) => LIB.y + k * LIB.rowH;
  const slotY = (k) => SLOT.y + k * (SLOT.h + SLOT.gap);

  // ——— əsas ekran ———
  function topBar(ctx, st) {
    ctx.fillStyle = PANEL; ctx.fillRect(0, 0, CW, 100);
    ctx.fillStyle = LINE; ctx.fillRect(0, 100, CW, 2);
    ctx.letterSpacing = '6px'; text(ctx, 'AZIMANDI', 44, 62, font(600, 30), PAL.goldDeep); ctx.letterSpacing = '0px';   // brend: nöqtəsiz I
    [['Plan', NAV.plan], ['Qidalanma', NAV.diet]].forEach(([s, x]) => {
      const on = (s === 'Plan') === (st.mode === 'plan');
      ctx.font = font(500, 30);
      const tw = ctx.measureText(s).width + 48;
      if (on) rr(ctx, x - 24, 22, tw, 58, 29, DARK);
      text(ctx, s, x, 61, font(500, 30), on ? '#fff' : PAL.inkSoft);
    });
    text(ctx, 'Mesajlar', 760, 61, font(500, 30), PAL.inkSoft);
    ctx.fillStyle = PAL.gold; ctx.beginPath(); ctx.arc(1222, 51, 26, 0, Math.PI * 2); ctx.fill();
    text(ctx, 'C', 1222, 62, font(600, 30), DARK, 'center');
    text(ctx, 'Ceyhun', 1262, 62, font(500, 30), PAL.ink);
    const sent = st.sent, k = st.press ? 0.94 : 1;
    ctx.save(); ctx.translate(SEND.x + SEND.w / 2, SEND.y + SEND.h / 2); ctx.scale(k, k);
    rr(ctx, -SEND.w / 2, -SEND.h / 2, SEND.w, SEND.h, 30, sent ? PAL.gold : DARK);
    text(ctx, sent ? 'Göndərildi ✓' : 'Göndər', 0, 11, font(600, 29), sent ? DARK : PAL.gold, 'center');
    ctx.restore();
  }

  function planLib(ctx, st) {
    text(ctx, 'Hərəkət kitabxanası', LIB.x, 156, font(500, 36), PAL.ink);
    rr(ctx, LIB.x + 404, 122, 200, 48, 24, SOFT); text(ctx, '120+ video', LIB.x + 504, 155, font(500, 25), PAL.goldDeep, 'center');
    rr(ctx, LIB.x, 184, LIB.w, 58, 29, PANEL, LINE); text(ctx, 'Axtar: sinə, çiyin, kabel…', LIB.x + 30, 222, font(400, 26), 'rgba(22,20,15,.4)');
    for (let k = 0; k < 5; k++) {
      const y = rowY(k), on = st.hold === k;
      rr(ctx, LIB.x, y, LIB.w, LIB.rowH - 12, 22, on ? '#fbf3df' : PANEL, on ? PAL.gold : LINE);
      thumb(ctx, k, LIB.x + 14, y + 13, 200, 112);
      text(ctx, MOVES[k][0], LIB.x + 234, y + 60, font(500, 31), PAL.ink);
      text(ctx, MOVES[k][1], LIB.x + 234, y + 100, font(400, 25), PAL.inkSoft);
    }
  }

  function planMain(ctx, st) {
    const d = DAYS[st.day];
    DAYS.forEach((dd, i) => rr(ctx, TAB.x + i * (TAB.w + TAB.gap), TAB.y, TAB.w, TAB.h, 18, SOFT));
    rr(ctx, TAB.x + st.tabF * (TAB.w + TAB.gap), TAB.y, TAB.w, TAB.h, 18, DARK);      // sürüşən qara işarə
    DAYS.forEach((dd, i) => {
      const x = TAB.x + i * (TAB.w + TAB.gap), on = Math.abs(i - st.tabF) < 0.5;
      ctx.font = font(500, 24);
      text(ctx, fitText(ctx, `${i + 1} ${dd.tab}`, TAB.w - 20), x + TAB.w / 2, TAB.y + 42, font(500, 24), on ? '#fff' : PAL.ink, 'center');
      if (st.done[i]) { ctx.fillStyle = PAL.gold; ctx.beginPath(); ctx.arc(x + TAB.w - 12, TAB.y + 12, 9, 0, Math.PI * 2); ctx.fill(); }
    });
    ctx.save(); ctx.globalAlpha = st.dayA; ctx.translate(0, (1 - st.dayA) * 18);   // yeni gün aşağıdan yumşaq gəlir
    text(ctx, d.t, SLOT.x, 286, font(500, 44), PAL.ink);
    text(ctx, d.s, SLOT.x, 334, font(400, 28), PAL.inkSoft);
    let fx = SLOT.x + SLOT.w;
    [...d.f].reverse().forEach((f) => {
      ctx.font = font(500, 26); const fw = ctx.measureText(f).width + 64; fx -= fw;
      rr(ctx, fx, 250, fw, 54, 27, SOFT); ctx.fillStyle = PAL.gold; ctx.beginPath(); ctx.arc(fx + 24, 277, 7, 0, Math.PI * 2); ctx.fill();
      text(ctx, f, fx + 40, 286, font(500, 26), PAL.ink); fx -= 12;
    });
    if (!d.m.length) {
      rr(ctx, SLOT.x, SLOT.y, SLOT.w, 4 * SLOT.h + 3 * SLOT.gap, 26, SOFT);
      text(ctx, 'Əzələ məşqdə yorulur, istirahətdə böyüyür.', SLOT.x + SLOT.w / 2, SLOT.y + 270, font(500, 36), PAL.ink, 'center');
      text(ctx, 'Yuxu 8 saat · yüngül gəzinti', SLOT.x + SLOT.w / 2, SLOT.y + 326, font(400, 28), PAL.inkSoft, 'center');
      ctx.restore(); return;
    }
    d.m.forEach((m, k) => {
      const y = slotY(k);
      if (k >= st.filled) {
        ctx.setLineDash([14, 12]); rr(ctx, SLOT.x, y, SLOT.w, SLOT.h, 22, null, 'rgba(156,124,20,.45)'); ctx.setLineDash([]);
        text(ctx, '+  Hərəkəti bura at', SLOT.x + SLOT.w / 2, y + 78, font(400, 28), 'rgba(22,20,15,.4)', 'center');
        return;
      }
      const a = k === st.filled - 1 ? st.a : 1;           // təzə atılan sıra: açılır + qızılı kənar bir dəfə nəfəs alır
      ctx.save(); ctx.globalAlpha *= a;
      rr(ctx, SLOT.x, y, SLOT.w, SLOT.h, 22, '#f7f2e8');
      text(ctx, String(k + 1).padStart(2, '0'), SLOT.x + 26, y + 80, font(500, 28), PAL.goldDeep);
      thumb(ctx, m, SLOT.x + 82, y + 17, 180, 102);
      text(ctx, typeof m === 'number' ? MOVES[m][0] : m, SLOT.x + 290, y + 60, font(500, 33), PAL.ink);
      text(ctx, SETS[k], SLOT.x + 290, y + 102, font(400, 27), PAL.inkSoft);
      rr(ctx, SLOT.x + SLOT.w - 176, y + 42, 150, 52, 26, PANEL, LINE);
      text(ctx, 'Video ✓', SLOT.x + SLOT.w - 101, y + 77, font(500, 25), PAL.goldDeep, 'center');
      ctx.restore();
      if (a < 1) { ctx.save(); ctx.globalAlpha = Math.sin(Math.PI * a); rr(ctx, SLOT.x, y, SLOT.w, SLOT.h, 22, null, PAL.gold); ctx.restore(); }
    });
    ctx.restore();
  }

  function dietMain(ctx, st) {
    const D = DIETS[st.dday];
    const lab = D.phase === 'ilk' ? 'İlk dieta' : D.phase === 'kutle' && D.date ? `Kütlə · ${D.date}` : `${PHASE_NAME[D.phase]} · gün ${D.day}`;
    rr(ctx, SLOT.x, 136, 250, 56, 28, SOFT); text(ctx, `Gün ${st.dday + 1} / ${DIETS.length}`, SLOT.x + 125, 173, font(500, 27), PAL.goldDeep, 'center');
    rr(ctx, SLOT.x + 266, 136, 56, 56, 28, DARK); text(ctx, '›', SLOT.x + 294, 176, font(500, 38), PAL.gold, 'center');
    text(ctx, lab, SLOT.x, 260, font(500, 44), PAL.ink);
    text(ctx, String(D.kcal), SLOT.x + SLOT.w - 96, 262, font(500, 72), PAL.ink, 'right');
    text(ctx, 'kkal', SLOT.x + SLOT.w, 262, font(400, 30), PAL.inkSoft, 'right');
    const fill = (st.filled - 1 + (st.filled ? st.a : 1)) / 4;   // son atılan yemək zolağı dolduraraq artırır
    [['Zülal', D.p, PAL.gold], ['Karb.', D.c, DARK], ['Yağ', D.f, PAL.goldDeep]].forEach(([n, g, c], i) => {
      const x = SLOT.x + i * 330, y = 290;
      text(ctx, `${n}  ${Math.round(g * fill)} / ${g} q`, x, y + 30, font(500, 25), PAL.inkSoft);
      rr(ctx, x, y + 44, 300, 12, 6, SOFT); if (fill > 0) rr(ctx, x, y + 44, 300 * fill, 12, 6, c);
    });
    MEALS.forEach((m, k) => {
      const y = 380 + k * 148, H = 134;
      if (k >= st.filled) {
        ctx.setLineDash([14, 12]); rr(ctx, SLOT.x, y, SLOT.w, H, 22, null, 'rgba(156,124,20,.45)'); ctx.setLineDash([]);
        text(ctx, m.toLocaleUpperCase('az'), SLOT.x + 30, y + 76, font(500, 24), PAL.goldDeep);
        text(ctx, '+  Yeməyi bura at', SLOT.x + SLOT.w / 2 + 80, y + 76, font(400, 28), 'rgba(22,20,15,.4)', 'center');
        return;
      }
      const di = st.meal[k], a = k === st.filled - 1 ? st.a : 1;
      ctx.save(); ctx.globalAlpha = a;
      rr(ctx, SLOT.x, y, SLOT.w, H, 22, '#f7f2e8');
      dish(ctx, di, SLOT.x + 16, y + 4, 126);
      ctx.letterSpacing = '3px'; text(ctx, m.toLocaleUpperCase('az'), SLOT.x + 160, y + 46, font(500, 22), PAL.goldDeep); ctx.letterSpacing = '0px';
      ctx.font = font(500, 32); text(ctx, fitText(ctx, DISH_NAMES[di], SLOT.w - 380), SLOT.x + 160, y + 96, font(500, 32), PAL.ink);
      text(ctx, `${Math.round(D.kcal * MEAL_SHARE[k] / 10) * 10} kkal`, SLOT.x + SLOT.w - 30, y + 84, font(500, 30), PAL.inkSoft, 'right');
      ctx.restore();
      if (a < 1) { ctx.save(); ctx.globalAlpha = Math.sin(Math.PI * a); rr(ctx, SLOT.x, y, SLOT.w, H, 22, null, PAL.gold); ctx.restore(); }
    });
  }

  function dietLibFrame(ctx) {
    text(ctx, 'Yemək kitabxanası', LIB.x, 156, font(500, 36), PAL.ink);
    rr(ctx, LIB.x + 404, 122, 200, 48, 24, SOFT); text(ctx, `${DISH_NAMES.length} yemək`, LIB.x + 504, 155, font(500, 25), PAL.goldDeep, 'center');
    rr(ctx, LIB.x, 184, LIB.w, 58, 29, PANEL, LINE); text(ctx, 'Axtar: toyuq, düyü, səhər…', LIB.x + 30, 222, font(400, 26), 'rgba(22,20,15,.4)');
  }

  function drawScreen(ctx, W, H, st) {
    ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    topBar(ctx, st);
    rr(ctx, SLOT.x - 30, 120, SLOT.w + 60, H - 140, 30, PANEL, LINE);
    if (st.mode === 'plan') { planLib(ctx, st); planMain(ctx, st); } else { dietLibFrame(ctx); dietMain(ctx, st); }
  }

  /** Açılış ekranı: loqo + qızılı yüklənmə halqası */
  function drawBoot(ctx, W, H, b) {
    ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    ctx.letterSpacing = '18px'; text(ctx, 'AZIMANDI', W / 2 + 9, H / 2 - 10, font(600, 92), PAL.ink, 'center'); ctx.letterSpacing = '0px';
    text(ctx, 'Coach panel', W / 2, H / 2 + 52, font(400, 34), PAL.inkSoft, 'center');
    rr(ctx, W / 2 - 220, H / 2 + 120, 440, 10, 5, SOFT);
    if (b > 0) rr(ctx, W / 2 - 220, H / 2 + 120, 440 * b, 10, 5, PAL.gold);
  }

  const scr = mount;
  const local = (x, y, lift = 0) => new THREE.Vector3((x / CW - 0.5) * w, (0.5 - y / CH) * h, lift);
  let state = null, key = '';
  const screen = canvasTexture(CW, CH, (c, W, H) => { c.fillStyle = BG; c.fillRect(0, 0, W, H); });
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), texMaterial(screen.tex, { sheen: 0.12 }));
  scr.add(screenMesh);

  // yemək kitabxanası: hündür canvas, ekranda pəncərə kimi sürüşür (yenidən çəkilmir)
  const grid = canvasTexture(LIB.w, GRID.H, (c) => {
    DISH_NAMES.forEach((_, i) => {
      const x = (i % GRID.cols) * GRID.tile + 4, y = Math.floor(i / GRID.cols) * GRID.rowH + 6;
      rr(c, x, y, GRID.tile - 8, GRID.rowH - 12, 18, SOFT);
      dish(c, i, x + 6, y + 14, GRID.tile - 20);
    });
  });
  const gridMat = texMaterial(grid.tex, { transparent: true });
  const gridMesh = new THREE.Mesh(new THREE.PlaneGeometry(LIB.w * px, GRID.viewH * px), gridMat);
  gridMesh.position.copy(local(LIB.x + LIB.w / 2, LIB.y + GRID.viewH / 2, 0.0006));
  scr.add(gridMesh);
  const setGrid = (off) => gridMat.uniforms.rect.value.set(0, 1 - (off + GRID.viewH) / GRID.H, 1, GRID.viewH / GRID.H);
  const tilePos = (i, off) => [LIB.x + (i % GRID.cols) * GRID.tile + GRID.tile / 2, LIB.y + Math.floor(i / GRID.cols) * GRID.rowH + GRID.rowH / 2 - off];

  // sürüşdürülən kart (hərəkət sırası və ya yemək şəkli) + onun ekrandakı kölgəsi
  const ghostTex = canvasTexture(620, 150, () => {});
  const ghost = new THREE.Mesh(new THREE.PlaneGeometry(620 * px, 150 * px), texMaterial(ghostTex.tex, { transparent: true }));
  const ghostSh = shadowPlane(620 * px, 150 * px, 0.3);
  scr.add(ghostSh); ghostSh.position.z = 0.001;
  scr.add(ghost);
  let ghostKey = '';

  // Canlı video kiçik şəkilləri: kitabxananın 5 sırası + günün 4 sırası + sürüşdürülən kartdakı şəkil
  const liveMesh = (parent) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), texMaterial(atlasTex[0] || screen.tex, { size: [1, 1], radius: 1 }));
    m.visible = false; parent.add(m); return m;
  };
  const libLive = Array.from({ length: 5 }, () => liveMesh(scr));
  const slotLive = Array.from({ length: 4 }, () => liveMesh(scr));
  const ghostLive = liveMesh(ghost);
  ghost.renderOrder = 2; ghostLive.renderOrder = 3;   // qalxan kart və onun videosu ekranın canlılarının üstündə
  ghostLive.position.set((120 - 310) * px, 0, 0.0002); ghostLive.scale.set(200 * px, 112 * px, 1);
  ghostLive.material.uniforms.size.value.set(200, 112); ghostLive.material.uniforms.radius.value = 14;
  const videoOf = (i) => {
    if (typeof i !== 'number') return null;
    const [a, n] = MOVE_TILE[i], tex = atlasTex[a];
    return tex && tex.image.readyState >= 2 ? [tex, n] : null;
  };
  /** m-i i hərəkətinin videosu ilə doldurur; x, y, tw, th — ekran canvas px (parent = scr olanda) */
  function setLive(m, i, op, dim, box) {
    const v = videoOf(i);
    m.visible = !!v && op > 0.01;
    if (!m.visible) return;
    const u = m.material.uniforms;
    u.map.value = v[0]; u.rect.value.set((v[1] % 8) / 8, 1 - (Math.floor(v[1] / 8) + 1) / 8, 1 / 8, 1 / 8);
    u.opacity.value = op; u.dim.value = dim;
    if (box) {
      const [x, y, tw, th, r] = box;
      m.position.copy(local(x + tw / 2, y + th / 2, 0.0004)); m.scale.set(tw * px, th * px, 1);
      u.size.value.set(tw, th); u.radius.value = r;
    }
  }
  const drawGhost = (kind, i) => {
    if (ghostKey === kind + i) return; ghostKey = kind + i;
    ghostTex.redraw((c) => {
      if (kind === 'move') {
        rr(c, 6, 6, 608, 138, 22, '#fbf3df', PAL.gold); thumb(c, i, 20, 19, 200, 112);
        text(c, MOVES[i][0], 240, 66, font(500, 31), PAL.ink); text(c, MOVES[i][1], 240, 106, font(400, 25), PAL.inkSoft);
      } else {
        dish(c, i, 6, 6, 138);
        rr(c, 154, 44, 450, 62, 31, PANEL, PAL.gold); c.font = font(500, 26);
        text(c, fitText(c, DISH_NAMES[i], 410), 176, 84, font(500, 26), PAL.ink);
      }
    });
  };

  // kursor
  const curTex = canvasTexture(96, 96, (c) => {
    c.beginPath(); c.moveTo(14, 8); c.lineTo(14, 76); c.lineTo(32, 60); c.lineTo(46, 88); c.lineTo(58, 82); c.lineTo(44, 55); c.lineTo(68, 55); c.closePath();
    c.fillStyle = '#16140f'; c.fill(); c.lineWidth = 5; c.strokeStyle = '#fff'; c.stroke();
  });
  const cursor = new THREE.Mesh(new THREE.PlaneGeometry(96 * px, 96 * px), texMaterial(curTex.tex, { transparent: true }));
  cursor.geometry.translate(48 * px - 14 * px, -48 * px + 8 * px, 0);    // ucu (14, 8) mərkəzdə
  scr.add(cursor);
  cursor.renderOrder = 4;

  // "Göndər" anı: düymədən qızılı qığılcımlar səpələnir
  const N_SPARK = 70;
  const sparkDir = new Float32Array(N_SPARK * 3), sparkPos = new Float32Array(N_SPARK * 3);
  for (let i = 0; i < N_SPARK; i++) {
    const a = Math.random() * Math.PI * 2, r = 0.4 + Math.random() * 0.6;
    sparkDir.set([Math.cos(a) * r, Math.sin(a) * r * 0.7 + 0.2, 0.25 + Math.random() * 0.7], i * 3);
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = new THREE.PointsMaterial({ color: PAL.gold, size: 0.012, transparent: true, depthWrite: false, opacity: 0 });
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  scr.add(sparks);
  const sparkFrom = local(SEND.x + SEND.w / 2, SEND.y + SEND.h / 2, 0.01);
  function burst(b) {
    sparks.visible = b > 0 && b < 1;
    if (!sparks.visible) return;
    const d = 0.28 * Math.sqrt(b);
    for (let i = 0; i < N_SPARK; i++) {
      sparkPos[i * 3] = sparkFrom.x + sparkDir[i * 3] * d;
      sparkPos[i * 3 + 1] = sparkFrom.y + sparkDir[i * 3 + 1] * d - b * b * 0.08;
      sparkPos[i * 3 + 2] = sparkFrom.z + sparkDir[i * 3 + 2] * d;
    }
    sparkGeo.attributes.position.needsUpdate = true;
    sparkMat.opacity = 1 - b;
  }

  /** waypoints [[q, x, y], ...] üzrə yumşaq hərəkət */
  const track = (q, pts) => {
    if (q <= pts[0][0]) return [pts[0][1], pts[0][2]];
    for (let i = 1; i < pts.length; i++) {
      if (q <= pts[i][0]) {
        const u = smooth((q - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]));
        return [lerp(pts[i - 1][1], pts[i][1], u), lerp(pts[i - 1][2], pts[i][2], u)];
      }
    }
    const l = pts[pts.length - 1]; return [l[1], l[2]];
  };
  const SX = SEND.x + SEND.w / 2, SY = SEND.y + SEND.h / 2;
  const tabX = (i) => TAB.x + i * (TAB.w + TAB.gap) + TAB.w / 2, TY = TAB.y + TAB.h / 2;

  // ——— 03: plan ———
  const P_DRAG = (k) => 0.1 + k * 0.17;
  const planPts = [[0, 1200, 620]];
  for (let k = 0; k < 4; k++) {
    const s = P_DRAG(k);
    planPts.push([s + 0.04, LIB.x + 330, rowY(k) + 69], [s + 0.05, LIB.x + 330, rowY(k) + 69], [s + 0.14, SLOT.x + 183, slotY(k) + 68], [s + 0.16, SLOT.x + 183, slotY(k) + 68]);
  }
  for (let d = 1; d < 7; d++) planPts.push([0.78 + (d - 1) * 0.02, tabX(d), TY]);
  planPts.push([0.94, SX, SY], [1, SX, SY]);

  function planState(q) {
    const st = { mode: 'plan', day: 0, filled: 0, done: [false, false, false, false, false, false, false], sent: false, press: false, hold: -1, a: 1, tabF: 0, dayA: 1 };
    for (let k = 0; k < 4; k++) if (q >= P_DRAG(k) + 0.14) { st.filled = k + 1; st.a = q20(phase(q, P_DRAG(k) + 0.14, P_DRAG(k) + 0.165)); }
    if (st.filled === 4) st.done[0] = true;
    for (let d = 1; d < 7; d++) if (q >= 0.78 + (d - 1) * 0.02) { st.day = d; st.done[d] = true; st.filled = 4; st.a = 1; }
    if (st.day > 0) {   // sekmə işarəsi əvvəlki gündən bu günə sürüşür, məzmun yumşaq gəlir
      const e = q20(phase(q, 0.78 + (st.day - 1) * 0.02, 0.78 + (st.day - 1) * 0.02 + 0.012));
      st.tabF = st.day - 1 + e; st.dayA = e;
    }
    if (q >= 0.94 && q < 0.96) st.press = true;
    if (q >= 0.96) st.sent = true;
    return st;
  }
  function planDrag(q) {
    for (let k = 0; k < 4; k++) {
      const s = P_DRAG(k);
      if (q >= s + 0.045 && q < s + 0.155) return { k, i: k, u: phase(q, s + 0.05, s + 0.14), drop: phase(q, s + 0.14, s + 0.155) };
    }
    return null;
  }

  // ——— 04: qidalanma ———
  const D_DRAG = (k) => 0.24 + k * 0.12;
  const PICK = [37, 42, 44, 49];                 // sürüşmədən sonra görünən kafellər
  const SCROLL = 9 * GRID.rowH;
  const mealY = (k) => 380 + k * 148 + 67;
  const dietPts = [[0, SX, SY], [0.05, NAV.diet + 60, 51], [0.08, NAV.diet + 60, 51], [0.12, LIB.x + 300, 600], [0.2, LIB.x + 320, 640]];
  for (let k = 0; k < 4; k++) {
    const s = D_DRAG(k), [tx, ty] = tilePos(PICK[k], SCROLL);
    dietPts.push([s + 0.03, tx, ty], [s + 0.04, tx, ty], [s + 0.1, SLOT.x + 64, mealY(k) + 6], [s + 0.115, SLOT.x + 64, mealY(k) + 6]);
  }
  dietPts.push([0.74, SLOT.x + 294, 164], [0.9, SLOT.x + 294, 164], [0.95, SX, SY], [1, SX, SY]);
  const dietDay = (q) => Math.round(45 * Math.pow(phase(q, 0.75, 0.9), 1.6));

  function dietState(q) {
    if (q < 0.065) return { ...planState(1), press: q > 0.05 };
    const dd = dietDay(q);
    const st = { mode: 'diet', dday: dd, filled: 0, meal: PICK.slice(), sent: false, press: false, a: 1 };
    for (let k = 0; k < 4; k++) if (q >= D_DRAG(k) + 0.1) { st.filled = k + 1; st.a = q20(phase(q, D_DRAG(k) + 0.1, D_DRAG(k) + 0.125)); }
    if (dd > 0) { st.filled = 4; st.a = 1; st.meal = MEALS.map((_, m) => (dd * 11 + m * 17 + 3) % DISH_NAMES.length); }
    if (q >= 0.95 && q < 0.965) st.press = true;
    if (q >= 0.965) st.sent = true;
    return st;
  }
  function dietDrag(q) {
    for (let k = 0; k < 4; k++) {
      const s = D_DRAG(k);
      if (q >= s + 0.035 && q < s + 0.115) return { k, i: PICK[k], u: phase(q, s + 0.04, s + 0.1), drop: phase(q, s + 0.1, s + 0.115) };
    }
    return null;
  }

  const qOf = (p, [a, b]) => clamp((p - a) / (b - a), 0, 1);
  function update(p, t, light) {
    // güc: qara → ağ çaxma → normal parlaqlıq
    screenMesh.material.uniforms.dim.value = light * (1 + 0.5 * Math.sin(Math.PI * clamp(light * 1.6 - 0.6, 0, 1)));
    if (p < ranges.plan[0]) {                                // açılış: ekran yanır, panel yüklənir
      const b = Math.round(phase(p, ranges.boot[0], ranges.plan[0]) * 20) / 20;
      const k2 = 'boot' + b;
      if (k2 !== key) { key = k2; screen.redraw((c, W, H) => drawBoot(c, W, H, b)); }
      gridMesh.visible = ghost.visible = ghostSh.visible = cursor.visible = sparks.visible = false;
      [...libLive, ...slotLive].forEach((m) => { m.visible = false; });
      return;
    }
    cursor.visible = true;
    const inDiet = p >= ranges.diet[0];
    const q = inDiet ? qOf(p, ranges.diet) : qOf(p, ranges.plan);
    const st = inDiet ? dietState(q) : planState(q);
    const drag = st.mode === 'plan' ? planDrag(q) : st.mode === 'diet' ? dietDrag(q) : null;
    if (drag && st.mode === 'plan') st.hold = drag.k;
    const k2 = JSON.stringify(st);
    if (k2 !== key) { key = k2; state = st; screen.redraw((c, W, H) => drawScreen(c, W, H, state)); }

    const rg = inDiet ? ranges.diet : ranges.plan, sendP = lerp(rg[0], rg[1], inDiet ? 0.965 : 0.96);
    burst(phase(p, sendP, sendP + 0.014));                   // qığılcım: Göndər basılandan sonra

    // yemək kitabxanası pəncərəsi
    gridMesh.visible = st.mode === 'diet';
    const off = SCROLL * smooth(phase(q, 0.1, 0.22));
    if (gridMesh.visible) setGrid(off);

    // kursor
    const [cx, cy] = track(q, inDiet ? dietPts : planPts);
    const pressing = drag ? 1 : 0;
    cursor.position.copy(local(cx + Math.sin(t * 1.3) * 3, cy + Math.cos(t * 1.1) * 3, 0.004 + pressing * 0.03));
    cursor.scale.setScalar(st.press ? 0.85 : 1);

    // sürüşdürülən kart: ekrandan qalxır, yerində enir
    ghost.visible = ghostSh.visible = !!drag;
    if (drag) {
      const plan = st.mode === 'plan';
      drawGhost(plan ? 'move' : 'dish', drag.i);
      // qalxır → havada süzülür → enəndə ölçüsü slotdakı şəklə bərabərləşir, düz onun üstünə oturub sönür
      const lift = Math.sin(Math.PI * Math.min(1, drag.u * 1.15)) * 0.028 + (1 - drag.drop) * 0.004 * (1 - drag.u);
      const land = phase(drag.u, 0.6, 1), fit = plan ? 0.9 : 126 / 138;
      const gx = cx + (plan ? 160 : 230), gy = cy + (plan ? 0 : -6);
      const sc = (1 + lift * 2) * lerp(1, fit, land);
      ghost.position.copy(local(gx, gy, 0.003 + lift));
      ghost.rotation.set(-lift * 3, lift * 2, (drag.u - 0.5) * 0.06 * (1 - land));
      ghost.scale.setScalar(sc);
      ghost.material.uniforms.opacity.value = 1 - drag.drop;
      ghostSh.position.copy(local(gx + lift * 900, gy + lift * 900, 0.001));
      ghostSh.material.uniforms.opacity.value = (0.1 + lift * 8) * (1 - drag.drop);
    }

    // canlı video şəkilləri (yalnız plan rejimində; ekranın parlaqlığına tabe)
    const dim = screenMesh.material.uniforms.dim.value, planMode = st.mode === 'plan';
    libLive.forEach((m, k) => setLive(m, planMode ? k : null, 1, dim, [LIB.x + 14, rowY(k) + 13, 200, 112, 14]));
    const dm = planMode ? DAYS[st.day].m : [];
    slotLive.forEach((m, k) => setLive(m, k < st.filled ? dm[k] : null, (k === st.filled - 1 ? st.a : 1) * (st.dayA ?? 1), dim,
      [SLOT.x + 82, slotY(k) + 17, 180, 102, 14]));
    setLive(ghostLive, drag && planMode ? drag.i : null, 1 - (drag ? drag.drop : 1), dim);
  }

  return {
    update,
    /** ekranın canvas koordinatının dünyadakı yeri (kamera açarları üçün) */
    at: (x, y, lift = 0) => scr.localToWorld(local(x, y, lift)),
    size: { CW, CH }, w, h,
  };
}
