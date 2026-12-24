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
  { id: 'client11', months: 1, view: 'Kürəkdən' }, { id: 'client6', months: 1 }, { id: 'client12-2', months: 1 },
  { id: 'client14-2', months: 6 },
];

const kgText = (kg) => (kg > 0 ? `+${kg} kq` : `−${Math.abs(kg)} kq`);
const sub = (r) => (r.kg ? (r.months ? `${r.months} aylıq nəticə` : 'kütlə artımı') : r.video ? 'kompleks dəyişim' : 'nəticə');
const altText = (r) => [r.months && `${r.months} aylıq nəticə`, r.kg && kgText(r.kg), r.view].filter(Boolean).join(', ');
const EDGE = 24;                   // xətt kənara bu qədər (%) yaxındırsa, axıra qədər gedir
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
      aria-valuemin="0" aria-valuemax="100" aria-valuenow="92">
      <div class="bf">${before}</div>
      <div class="af"><div class="afi">${after}</div></div>
      <span class="flash" aria-hidden="true"></span>
      <span class="lb b">ƏVVƏL</span><span class="lb a">SONRA</span>
      <i class="hd" aria-hidden="true"><b>${CHEV}</b></i>
      <button class="flip" type="button" aria-label="Əvvəl və sonra arasında keç"><i></i><span class="on">ƏVVƏL</span><span>SONRA</span></button>
    </div>${statHtml(r)}`;
  wire(c);
  if (r.video) playWhenSeen(c.querySelector('video'));
  return c;
}

/** Video yalnız kart ekrandaykən oynayır; 2 ekran qabaqdan yüklənir. */
function playWhenSeen(v) {
  const load = () => { if (!v.src) { v.preload = 'auto'; v.src = v.dataset.src; } };
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { load(); io.disconnect(); } }, { rootMargin: '200% 0px' }).observe(v);
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) {
      load();
      v.play().catch(() => {});                  // iOS enerji rejimi rədd edə bilər: poster qalır
    } else v.pause();
  }, { threshold: 0.25 }).observe(v);
}

/**
 * Bütün qarşılıqlı təsir bir yay (spring) dövründən keçir: barmaq, siçan, klaviatura, ƏVVƏL⇄SONRA düyməsi.
 * Hərəkət yalnız transform-dur (yenidən çəkmə yox), ona görə zəif telefonda da 60 kadr qalır.
 * x = xəttin yeri (%): 100 → tam ƏVVƏL, 0 → tam SONRA.
 */
function wire(c) {
  const box = c.querySelector('.cmp'), af = box.querySelector('.af'), afi = box.querySelector('.afi'), hd = box.querySelector('.hd');
  const lbB = box.querySelector('.lb.b'), lbA = box.querySelector('.lb.a'), flip = box.querySelector('.flip');
  const [sB, sA] = flip.querySelectorAll('span');
  let W = box.clientWidth || 340, x = 92, v = 0, goal = 92, omega = 16, raf = 0, last = 0, touched = false, side = null;
  new ResizeObserver(() => { W = box.clientWidth; paint(); }).observe(box);

  function paint() {
    af.style.transform = `translate3d(${x}%,0,0)`;
    afi.style.transform = `translate3d(${-x}%,0,0)`;
    hd.style.transform = `translate3d(${(x / 100 * W).toFixed(1)}px,0,0)`;
    lbB.style.opacity = clamp((x - 20) / 10, 0, 1);
    lbA.style.opacity = clamp((80 - x) / 10, 0, 1);
    const now = x >= 50 ? 'b' : 'a';
    if (now !== side) { side = now; flip.classList.toggle('a', now === 'a'); sB.classList.toggle('on', now === 'b'); sA.classList.toggle('on', now === 'a'); }
  }
  // Kritik sönümlənmiş yay: hədəfə yumşaq, sıçramadan çatır; dt-yə bağlıdır (60/120 Hz eyni hiss)
  function step(t) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
    const a = omega * omega * (goal - x) - 2 * omega * v;
    v += a * dt; x += v * dt;
    if (Math.abs(goal - x) < 0.03 && Math.abs(v) < 0.5) { x = goal; v = 0; raf = 0; }
    else raf = requestAnimationFrame(step);
    paint();
    box.setAttribute('aria-valuenow', Math.round(x));
  }
  const to = (g, w = 16) => {
    goal = g; omega = w;
    if (reduce.matches) { x = g; v = 0; paint(); return; }
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); }
  };
  const pct = (e) => { const b = box.getBoundingClientRect(); return (e.clientX - b.left) / b.width * 100; };
  const user = () => { touched = true; c.classList.add('used'); };
  paint();

  // Düymə: bir toxunuş — tam ƏVVƏL ⇄ tam SONRA; kart yüngülcə "zərbə" verir, Android-də qısa titrəyiş
  flip.addEventListener('pointerdown', (e) => e.stopPropagation());
  let hold = null;                                // masaüstü: düymədən sonra xətt siçanı izləmir, ta ki siçan 60 px uzaqlaşana qədər
  flip.addEventListener('click', (e) => {
    e.stopPropagation(); user(); hold = { x: e.clientX, y: e.clientY };
    to(goal >= 50 ? 0 : 100, 13);
    box.classList.remove('punch'); void box.offsetWidth; box.classList.add('punch');
    if (navigator.vibrate) try { navigator.vibrate(8); } catch { /* bəzi brauzerlər icazə vermir */ }
  });

  // Çəkmə: şəklin istənilən yerindən yana çək — xətt barmaqla birlikdə gedir (nisbi, sıçramır).
  // Şaquli sürüşmə səhifəyə qalır (touch-action: pan-y); brauzer onu götürəndə pointercancel gəlir.
  let drag = null, moved = false;
  box.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && finePointer.matches && !e.target.closest('.hd')) return;   // masaüstündə xətt siçanı onsuz da izləyir
    drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x0: goal, on: !!e.target.closest('.hd') };
    moved = false;
    if (drag.on) { user(); box.setPointerCapture(e.pointerId); box.classList.add('drag'); }
  });
  box.addEventListener('pointermove', (e) => {
    if (drag && e.pointerId === drag.id) {
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!drag.on) {                             // hələ qərar yoxdur: yana çəkirsə xətti tutur
        if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy)) return;
        drag.on = true; drag.sx = e.clientX; drag.x0 = x;
        user(); box.setPointerCapture(e.pointerId); box.classList.add('drag');
      }
      moved = true;
      to(clamp(drag.x0 + (e.clientX - drag.sx) / W * 100, 0, 100), 34);   // sərt yay: barmağa demək olar dərhal yapışır, amma titrəmir
      return;
    }
    if (e.pointerType !== 'mouse' || !finePointer.matches || box.classList.contains('drag') || e.target.closest('.flip')) return;
    if (hold) { if (Math.hypot(e.clientX - hold.x, e.clientY - hold.y) < 60) return; hold = null; }
    user(); to(clamp(pct(e), 0, 100), 20);
  });
  const up = (e) => { if (drag && e.pointerId === drag.id) {
    if (drag.on && goal < EDGE) to(0); else if (drag.on && goal > 100 - EDGE) to(100);   // kənara yaxın buraxılanda şəkil yarımçıq qalmasın
    drag = null; box.classList.remove('drag');
  } };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  box.addEventListener('pointerleave', () => { hold = null; });
  // Qısa toxunuş (çəkmədən): xətt toxunulan yerə yumşaq gedir
  box.addEventListener('click', (e) => { if (moved || e.target.closest('.hd, .flip')) { moved = false; return; } user(); to(clamp(pct(e), 0, 100), 14); });
  box.addEventListener('keydown', (e) => {
    if (e.target === flip) return;
    const k = { ArrowLeft: goal - 5, ArrowRight: goal + 5, Home: 0, End: 100, ' ': goal >= 50 ? 0 : 100 }[e.key];
    if (k == null) return;
    e.preventDefault(); user(); to(clamp(k, 0, 100), 18);
  });
  // Kart ekranın ortasına gələndə: bir dəfə tam ƏVVƏL → tam SONRA keçidi (fərq hiss olunsun), sonra ortada dayanır
  onceVisible(c, () => {
    countUp(c);
    if (touched) return;
    if (reduce.matches) { to(50); return; }
    setTimeout(() => { if (!touched) to(100, 12); }, 200);
    setTimeout(() => { if (!touched) { to(0, 9); c.classList.add('glint'); } }, 750);
    setTimeout(() => { if (!touched) to(50, 8); }, 1900);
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
