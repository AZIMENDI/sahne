// Nəticələr: öncə/sonra müqayisə kartları. Şəkillər skelet nöqtələrinə görə hizalanıb (eyni gövdə ölçüsü və yeri),
// ona görə xətt hərəkət edəndə bədən yerində qalır, yalnız dəyişim görünür.
// Toxunuşda: şəklin istənilən yerindən yana çəkmək xətti aparır; kartları dəyişmək üçün oxlar və ya kartın altı/arası.
// Masaüstündə: xətt siçanı izləyir. Klaviatura: ox düymələri. Rəqəmlər yalnız Results.tsx-dəndir.
import { clamp, easeOut, el, finePointer, onceVisible, reduce } from './sonra-ui.js';

// Sıra: ən təmiz və güclü nəticələr önə; ilk iki kart kənar dolğusu olmayan şəkillərdir.
// client15 — "6 aylıq kompleks dəyişim" (azimandi.com vitrini): öncə tam şəkil, sonra tərəf videodur (kart görünəndə oynayır).
export const RES = [
  { id: 'client15', months: 6, view: 'Video', before: 'img/res/alti_ay_evvel.webp', video: 'img/res/client15_video.mp4', poster: 'img/res/client15_b.webp' },
  { id: 'client18', months: 2, kg: -11 }, { id: 'client3', months: 1, kg: 10 }, { id: 'client4', kg: 20 },
  { id: 'client7', months: 2 }, { id: 'client2', months: 1, kg: 7 }, { id: 'client13', months: 2 },
  { id: 'kenan', months: 3 }, { id: 'client5', months: 2 }, { id: 'client10', months: 1, view: 'Öndən' },
  { id: 'client11', months: 1, view: 'Kürəkdən' }, { id: 'client6', months: 1 }, { id: 'client12', months: 1 },
  { id: 'client14', months: 6 },
];

const kgText = (kg) => (kg > 0 ? `+${kg} kq` : `−${Math.abs(kg)} kq`);
const sub = (r) => (r.kg ? (r.months ? `${r.months} aylıq nəticə` : 'kütlə artımı') : r.video ? 'kompleks dəyişim' : 'nəticə');
const altText = (r) => [r.months && `${r.months} aylıq nəticə`, r.kg && kgText(r.kg), r.view].filter(Boolean).join(', ');
const CHEV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 7 4.5 12l5 5M14.5 7l5 5-5 5"/></svg>';

function statHtml(r) {
  const big = r.kg ? `<i>${r.kg > 0 ? '+' : '−'}</i><span class="n" data-v="${Math.abs(r.kg)}">${Math.abs(r.kg)}</span><small>kq</small>`
    : `<span class="n" data-v="${r.months}">${r.months}</span><small>ay</small>`;
  return `<div class="cmp-stat"><strong>${big}</strong><span>${sub(r)}</span>${r.view ? `<em>${r.view}</em>` : ''}</div>`;
}

export function compareCard(r, i) {
  const c = el('article', 'cmp-card');
  c.style.setProperty('--i', Math.min(i, 4));
  const img = (side, alt) => `<img src="img/res/${r.id}_${side}.webp" width="900" height="1200" alt="${alt}" loading="lazy" decoding="async" draggable="false">`;
  // Video kartı: öncə tam şəkil (aşağısı saxlanılır, qarın kadrda qalır), sonra tərəf səssiz dövr edən video
  const before = r.before ? `<img src="${r.before}" width="900" height="1193" alt="Əvvəl — ${altText(r)}" loading="lazy" decoding="async" draggable="false" style="object-position:50% 100%">` : img('a', `Əvvəl — ${altText(r)}`);
  const after = r.video ? `<video muted loop playsinline preload="none" data-src="${r.video}" poster="${r.poster}" aria-label="Sonra — ${altText(r)}"></video>` : img('b', `Sonra — ${altText(r)}`);
  c.innerHTML = `<div class="cmp" role="slider" tabindex="0" aria-label="Əvvəl və sonra müqayisəsi: ${altText(r)}"
      aria-valuemin="0" aria-valuemax="100" aria-valuenow="92" style="--x:92%;--xn:92">
      <div class="bf">${before}</div>
      <div class="af">${after}</div>
      <span class="lb b">ƏVVƏL</span><span class="lb a">SONRA</span>
      <i class="hd" aria-hidden="true"><b>${CHEV}</b></i>
    </div>${statHtml(r)}`;
  wire(c);
  if (r.video) playWhenSeen(c.querySelector('video'));
  return c;
}

/** Video yalnız kart ekrandaykən oynayır; ekrana yaxınlaşanda yüklənir. */
function playWhenSeen(v) {
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) {
      if (!v.src) { v.src = v.dataset.src; v.preload = 'auto'; }
      v.play().catch(() => {});                  // iOS enerji rejimi rədd edə bilər: poster qalır
    } else v.pause();
  }, { threshold: 0.25 }).observe(v);
}

/** Bütün qarşılıqlı təsir: tutacaqdan çəkmə, toxunub aparma, siçan izləmə, klaviatura, görünəndə bir dəfə göstəriş. */
function wire(c) {
  const box = c.querySelector('.cmp'), hd = c.querySelector('.hd');
  let x = 92, raf = 0, touched = false;
  const set = (v) => {
    x = clamp(v, 3, 97);
    box.style.setProperty('--x', `${x.toFixed(2)}%`);
    box.style.setProperty('--xn', x.toFixed(2));
    box.setAttribute('aria-valuenow', Math.round(x));
  };
  const tween = (to, ms, ease = easeOut) => {
    cancelAnimationFrame(raf);
    if (reduce.matches) { set(to); return; }
    const from = x, t0 = performance.now();
    const step = (now) => { const k = Math.min(1, (now - t0) / ms); set(from + (to - from) * ease(k)); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  };
  const pct = (e) => { const b = box.getBoundingClientRect(); return (e.clientX - b.left) / b.width * 100; };
  const user = () => { touched = true; c.classList.add('used'); };

  // Çəkmə: şəklin İSTƏNİLƏN yerindən barmağı yana çək — xətt barmaqla birlikdə gedir (sıçramır, nisbi hərəkət).
  // Şaquli sürüşmə səhifəyə qalır (touch-action: pan-y); brauzer onu götürəndə pointercancel gəlir.
  // Xətt barmağa yumşaq çatır (lerp), ona görə titrəmir.
  let drag = null, goal = x, chase = 0, moved = false;
  const follow = () => {
    x += (goal - x) * 0.35;
    set(Math.abs(goal - x) < 0.05 ? goal : x);
    chase = Math.abs(goal - x) > 0.05 || drag ? requestAnimationFrame(follow) : 0;
  };
  box.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && finePointer.matches && !e.target.closest('.hd')) return;   // masaüstündə xətt siçanı onsuz da izləyir
    const w = box.getBoundingClientRect().width;
    drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x0: x, w, on: !!e.target.closest('.hd') };
    moved = false;
    if (drag.on) { user(); cancelAnimationFrame(raf); box.setPointerCapture(e.pointerId); box.classList.add('drag'); }
  });
  box.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!drag.on) {                               // hələ qərar yoxdur: yana çəkirsə xətti tutur
      if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy)) return;
      drag.on = true; drag.sx = e.clientX; drag.x0 = x;
      user(); cancelAnimationFrame(raf); box.setPointerCapture(e.pointerId); box.classList.add('drag');
    }
    moved = true;
    goal = clamp(drag.x0 + (e.clientX - drag.sx) / drag.w * 100, 3, 97);
    if (!chase) chase = requestAnimationFrame(follow);
  });
  const up = (e) => { if (drag && e.pointerId === drag.id) { drag = null; box.classList.remove('drag'); } };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  // Qısa toxunuş/klik (çəkmədən): xətt toxunulan yerə yumşaq gedir
  box.addEventListener('click', (e) => { if (moved || e.target.closest('.hd')) { moved = false; return; } user(); tween(pct(e), 380); });
  // Masaüstü: xətt siçanı izləyir
  box.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || !finePointer.matches || box.classList.contains('drag')) return;
    user(); tween(pct(e), 260);
  });
  box.addEventListener('keydown', (e) => {
    const k = { ArrowLeft: x - 5, ArrowRight: x + 5, Home: 3, End: 97 }[e.key];
    if (k == null) return;
    e.preventDefault(); user(); tween(k, 200);
  });
  // Kart ekranın ortasına gələndə: xətt 92% → 50% sürüşür, tutacaq parlayır, rəqəm sayılır
  onceVisible(c, () => {
    countUp(c);
    if (touched) return;
    if (reduce.matches) { set(50); return; }
    setTimeout(() => { if (!touched) { tween(50, 1500, (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)); c.classList.add('glint'); } }, 250);
  }, 0.6);
}

function countUp(c) {
  const n = c.querySelector('.cmp-stat .n');
  if (!n || reduce.matches) return;
  const v = +n.dataset.v, t0 = performance.now(), ms = 1100;
  const step = (now) => { const k = Math.min(1, (now - t0) / ms); n.textContent = Math.round(v * easeOut(k)); if (k < 1) requestAnimationFrame(step); };
  n.textContent = '0';
  requestAnimationFrame(step);
}
