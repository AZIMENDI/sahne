// 07 · Azimandi Team: 3D səhnənin sonu. Ceyhunun "2 ay sonra" kartı 3D-dən çıxıb DOM karta çevrilir,
// komanda sırası iki tərəfdən gəlib ortada ona yer açır, kart uçub o yerə oturur (polaroid → komanda kartı),
// sonra sıra öz-özünə axmağa başlayır. Mesaj qalır; sonda kadr mürəkkəb rəngə (#16140F) batır ki,
// növbəti bölmənin qara qapıları ilə tikişsiz birləşsin. Hamısı səhnənin öz scroll-u ilə (u = 0..1) idarə olunur.
import { clamp, lerp, phase, motion, setStyle } from './util.js';

const TEAM = Array.from({ length: 9 }, (_, i) => `img/team/t${i}.webp`);
const CEYHUN = 'img/netice_on_sonra.jpg';
const PERIOD = TEAM.length + 1;        // hər 10 kartdan biri Ceyhundur (sıra dövr edir)
const COPIES = 2;                       // DOM-da 2 dövr: sürüşəndə boşluq qalmır
const SPEED = 34;                       // px/san, sıra öz-özünə axanda (azaldılmış hərəkətdə 0)
const T = {
  swap: [0, 0.05], settle: [0.04, 0.24], dissolve: [0.03, 0.2], head: [0.07, 0.22],   // başlıq 07-nin yazısı sönən kimi (boşluq yox)
  row: [0.14, 0.34], open: [0.3, 0.4],
  fly: [0.38, 0.58], land: 0.58, note: [0.6, 0.68], flow: [0.7, 0.8], noteOut: [1.1, 1.2],   // mesaj sona qədər qalır
  dip: [0.9, 1],                        // son ~10%: kadr tam mürəkkəbə batır
};
const NOTE_H = 132;                     // çiplər + cümlə + scroll işarəsi (px, təxmini) — sıranı sığdırmaq üçün
const DIP_RAMP = 0.6;                   // .tm-dip: hündürlüyün 0.6H-lik yuxarı hissəsi şəffafdan mürəkkəbə keçid

function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}

function card(src, ceyhun) {
  const c = el('div', 'tm-card' + (ceyhun ? ' is-new' : ''));
  const img = el('img'); img.src = src; img.alt = ceyhun ? 'Ceyhun, 2 ay sonra' : 'Azimandi Team üzvü'; img.decoding = 'async';
  c.append(img, el('span', 'tm-tag', ceyhun ? 'YENİ' : 'TEAM'), el('span', 'tm-name', ceyhun ? 'Ceyhun · 2 ay' : 'AZIMANDI TEAM'));
  return c;
}

/** Başlıq söz-söz (səhnənin yazıları kimi) */
function words(h) {
  const parts = h.textContent.split(' ');
  h.textContent = '';
  return parts.map((w, i) => { const s = el('span', 'w', w); h.append(s, i < parts.length - 1 ? ' ' : ''); return s; });
}

export function buildKomanda(stage) {
  const root = el('div', 'tm');
  root.setAttribute('aria-label', 'Azimandi Team');
  const fade = el('div', 'tm-fade');
  const head = el('div', 'tm-head', '<small>Fəxri üzvlük</small><h2 lang="en">AZIMANDI TEAM</h2><p>Bu ada layiq olmaq adi nəticə deyil, transformasiya deməkdir.</p>');
  const row = el('div', 'tm-row');
  const cards = [];
  for (let j = 0; j < PERIOD * COPIES; j++) {
    const k = j - PERIOD;                                // −10..9, 0 = Ceyhunun yeri
    const m = ((k % PERIOD) + PERIOD) % PERIOD;
    const c = card(m === 0 ? CEYHUN : TEAM[m - 1], m === 0);
    row.append(c);
    cards.push({ c, k });
  }
  const fly = el('div', 'tm-fly', `<div class="ph"><img src="${CEYHUN}" alt=""></div><div class="lb"><i></i>2 AY SONRA</div><span class="tm-tag">YENİ</span>`);
  const ring = el('div', 'tm-ring');
  // Mesaj qalır; altında qızılı scroll işarəsi: nəticələr davam edir
  const note = el('div', 'tm-note', '<span>2 ay</span><span>−9 kq</span><p>Komandaya xoş gəldin, Ceyhun.</p><i class="tm-cue" aria-hidden="true"></i>');
  const dip = el('div', 'tm-dip');
  dip.setAttribute('aria-hidden', 'true');
  root.append(fade, head, row, ring, fly, note, dip);
  stage.append(root);
  const hw = words(head.querySelector('h2'));
  const headRest = [...head.querySelectorAll('small, p')];
  const flyPh = fly.querySelector('.ph'), flyLb = fly.querySelector('.lb'), flyTag = fly.querySelector('.tm-tag');

  let offset = 0, W = 0, H = 0, cw = 0, ch = 0, step = 0, rowY = 0;
  let last = { u: -1, head: -1, land: -1 };   // son yazılmış hallar (dəyişməyibsə toxunmuruq)
  function layout() {
    W = stage.clientWidth; H = stage.clientHeight;
    const top = head.offsetTop + head.offsetHeight + Math.max(28, H * 0.04);
    const fitW = Math.max(150, (H - top - NOTE_H - 12) * 0.75);   // sıra + mesaj ekrana sığsın (alçaq telefonlar)
    cw = Math.round(Math.min(W * 0.68, 300, fitW)); ch = Math.round(cw * 4 / 3);
    step = cw + Math.round(cw * 0.08);
    rowY = Math.round(top + ch / 2);                    // başlığın düz altında: altda boş zolaq qalmır (L8)
    cards.forEach(({ c }) => { c.style.width = cw + 'px'; c.style.height = ch + 'px'; });
    last = { u: -1, head: -1, land: -1 };
  }
  addEventListener('resize', layout);
  layout();

  /** Kartın ekrandakı yeri (k: Ceyhuna görə sıra nömrəsi) */
  const slotX = (k) => W / 2 + k * step - offset;

  function updateRow(u, dt) {
    const flow = phase(u, ...T.flow);
    const speed = motion.reduce ? 0 : SPEED;
    const rest = Math.round(offset / (PERIOD * step)) * PERIOD * step;
    if (flow > 0) offset += speed * flow * dt;
    else offset += (rest - offset) * Math.min(1, dt * 6);   // geri scroll: yerinə qayıt
    const moving = flow > 0 ? speed > 0 : Math.abs(rest - offset) > 0.5;
    if (u === last.u && !moving) return;                 // heç nə dəyişməyib
    const L = PERIOD * COPIES * step;
    const open = phase(u, ...T.open) * (1 - phase(u, T.land - 0.02, T.land + 0.04));
    const bump = Math.sin(Math.PI * phase(u, T.land, T.land + 0.06)) * 0.06;
    cards.forEach(({ c, k }) => {
      const enter = phase(u, T.row[0] + Math.abs(k) * 0.018, T.row[1] + Math.abs(k) * 0.018);
      let x = slotX(k);
      if (flow > 0) x = ((x + step * 3) % L + L) % L - step * 3;                // dövr: sol kənardan çıxan sağdan girir
      x += Math.sign(k) * ((1 - enter) * W * 1.15 + open * cw * 0.22 + (Math.abs(k) === 1 ? bump * cw : 0));
      const show = k === 0 ? (u >= T.land ? 1 : 0) : enter;
      setStyle(c, 'opacity', show.toFixed(3));
      setStyle(c, 'transform', `translate3d(${(x - cw / 2).toFixed(1)}px, ${(rowY - ch / 2 + (1 - enter) * 30).toFixed(1)}px, 0) rotate(${(Math.sign(k) * (1 - enter) * 8).toFixed(2)}deg)`);
    });
  }

  /** Uçan kart: 3D kartın ekrandakı yerindən (from) → sıranın ortasında gözləyir (hold) → boşluğa enir */
  function updateFly(u, from) {
    const vis = u > 0 && u < T.land + 0.001;
    setStyle(fly, 'display', vis ? 'block' : 'none');
    if (!vis) return;
    const s = phase(u, ...T.settle), f = phase(u, ...T.fly);
    const holdW = cw * 1.22, holdH = holdW * 1.1 / 0.75;
    const hold = { x: W / 2, y: rowY + (holdH - ch) / 2, w: holdW, h: holdH, rot: -2.5 };   // yuxarı kənarı sıra ilə bir: başlığın üstünə düşmür
    const a0 = from || hold;
    const a = { x: lerp(a0.x, hold.x, s), y: lerp(a0.y, hold.y, s) + Math.sin(Math.PI * s) * H * 0.05,
      w: lerp(a0.w, hold.w, s), h: lerp(a0.h, hold.h, s), rot: lerp(a0.rot, hold.rot, s) + Math.sin(Math.PI * s) * 6 };
    const bw = lerp(a.w, cw, f), bh = lerp(a.h, ch, f);
    const cx = lerp(a.x, W / 2, f), cy = lerp(a.y, rowY, f) - Math.sin(Math.PI * f) * H * 0.008;   // yuxarı kənar sıra xəttində qalır
    const rot = lerp(a.rot, 0, f) + Math.sin(Math.PI * f) * -7;
    fly.style.width = bw.toFixed(1) + 'px'; fly.style.height = bh.toFixed(1) + 'px';
    fly.style.transform = `translate3d(${(cx - bw / 2).toFixed(1)}px, ${(cy - bh / 2).toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${(1 + Math.sin(Math.PI * f) * 0.08).toFixed(3)})`;
    fly.style.opacity = phase(u, ...T.swap).toFixed(3);
    const pad = (1 - f) * bw * 22 / 600;
    flyPh.style.inset = `${pad.toFixed(1)}px ${pad.toFixed(1)}px auto`;
    flyPh.style.height = ((bw - pad * 2) * 4 / 3).toFixed(1) + 'px';
    flyPh.style.borderRadius = lerp(bw * 12 / 600, cw * 0.075, f).toFixed(1) + 'px';
    fly.style.borderRadius = lerp(bw * 22 / 600, cw * 0.075, f).toFixed(1) + 'px';
    flyLb.style.opacity = (1 - phase(f, 0.1, 0.45)).toFixed(3);
    flyLb.style.fontSize = (bw * 34 / 600).toFixed(1) + 'px';
    flyTag.style.opacity = phase(f, 0.6, 0.95).toFixed(3);
  }

  function updateHead(u) {
    const v = phase(u, ...T.head);
    if (v === last.head) return;
    last.head = v;
    const n = hw.length, still = motion.reduce;            // azaldılmış hərəkət: yalnız opacity
    hw.forEach((w, i) => {
      const wv = clamp(v * (1 + n * 0.25) - i * 0.25, 0, 1);
      setStyle(w, 'opacity', wv.toFixed(3));
      setStyle(w, 'transform', still ? 'none' : `translate3d(0, ${((1 - wv) * 0.5).toFixed(3)}em, 0)`);
      setStyle(w, 'filter', still || wv >= 0.999 ? 'none' : `blur(${((1 - wv) * 8).toFixed(2)}px)`);
    });
    const rv = clamp(v * 1.6 - 0.5, 0, 1);
    headRest.forEach((e) => { setStyle(e, 'opacity', rv.toFixed(3)); setStyle(e, 'transform', still ? 'none' : `translate3d(0, ${((1 - rv) * 12).toFixed(1)}px, 0)`); });
  }

  function updateLanding(u) {
    if (u === last.land) return;
    last.land = u;
    const r = phase(u, T.land, T.land + 0.07);
    setStyle(ring, 'opacity', (r > 0 && r < 1 ? 1 - r : 0).toFixed(3));
    setStyle(ring, 'width', cw + 'px'); setStyle(ring, 'height', ch + 'px');
    setStyle(ring, 'transform', `translate3d(${(W / 2 - cw / 2).toFixed(1)}px, ${(rowY - ch / 2).toFixed(1)}px, 0) scale(${(1 + r * 0.35).toFixed(3)})`);
    const nv = phase(u, ...T.note) * (1 - phase(u, ...T.noteOut));
    setStyle(note, 'opacity', nv.toFixed(3));
    setStyle(note, 'transform', `translate3d(0, ${(rowY + ch / 2 + 18 + (1 - nv) * 10).toFixed(1)}px, 0)`);
  }

  /** Son kadr: aşağıdan yuxarı mürəkkəbə batma (d: 0..1); d = 1 → bütün səhnə #16140F */
  function updateDip(d) {
    setStyle(dip, 'visibility', d > 0 ? 'visible' : 'hidden');
    setStyle(dip, 'transform', `translate3d(0, ${lerp(H, -DIP_RAMP * H, d).toFixed(1)}px, 0)`);
  }

  /**
   * u: 09 seqmentinin daxilində (0..1, səhnə bitəndən sonra da 1 qalır); dt: san;
   * from: 3D kartın ekrandakı yeri {x, y, w, h, rot} (mərkəz, px);
   * uRaw: hamarlanmamış scroll payı (son kadr scroll ilə dəqiq qara olsun)
   */
  function update(u, dt, from, uRaw = u) {
    setStyle(root, 'visibility', u > 0 || uRaw > 0 ? 'visible' : 'hidden');
    if (u <= 0 && uRaw <= 0) { offset = 0; root.classList.remove('live'); last.u = -1; return; }
    const d = phase(Math.max(u, uRaw), ...T.dip);
    updateDip(d);
    root.classList.toggle('live', d < 1);                  // will-change yalnız aktivdə (M12)
    if (d >= 1) { last.u = u; return; }                    // kadr tam qaradır: arxadakını yazmırıq
    setStyle(fade, 'opacity', phase(u, ...T.dissolve).toFixed(3));
    updateHead(u);
    updateRow(u, dt);
    updateFly(u, from);
    updateLanding(u);
    last.u = u;
  }

  return { update, T };
}
