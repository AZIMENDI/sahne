// "Panel necə işləyir" düyməsi: basanda səhifə özü sürüşür:
// mesaj və imza → tələbələrlə şəkillər → proses → nəticələr (dayanır, kartları vərəqləyir) → rəylər → pulsuz sınaq.
// Sürət yazıya görədir: yazı ekrandaykən oxumağa vaxt çatır, yazısız keçidlər tez keçir.
// Barmaq, təkər və ya klaviatura avtomatik sürüşməni dayandırır; "Davam et" qaldığı yerdən aparır.
(() => {
  const $ = (id) => document.getElementById(id);
  const intro = $('avBasla'), pill = $('avIdare');
  const stage = $('lgStage'), from = $('lgStory'), body = $('dnSec'), scene = $('scene'), results = $('res'), rail = $('resRail'), reviews = $('rey'), finish = $('sinaq');
  const parts = [stage, from, body, scene, results, rail, reviews, finish];
  if (!intro || !pill || parts.some((el) => !el)) return;

  const FREE = 1.1;                  // yazısız yerdə sürət: saniyədə ekran hündürlüyü
  const HERO = 0.6;                  // "Vüqardan mesaj", axan yazı, imza
  const SIGNED = 0.83;               // hero-nun bu payında imza tam yazılıb
  const HOLD_SIGN = 1.2;             // yazılmış imzaya baxış, saniyə
  const GALLERY = 0.75;              // tələbələrlə şəkillər və videolar
  const RESULTS = 0.85;               // nəticələr və rəylər
  const HOLD_ME = 1.9;               // "Mənim yolum" cütündə dayanma, saniyə
  const HOLD_REVIEWS = 2.2;            // tələbə rəylərində dayanma
  const CARDS = 6;                   // göstərilən nəticə kartı
  const CARD_SEC = 1.3;              // hər karta baxış
  const BRAKE = 1.6;                 // dayanacağa çatanda yavaşlama
  const BODY = 0.55;                  // bədən dəyişimi səhnəsi: yazısızdır, amma baxılmalıdır
  const GAP = 2;                   // iki səhnə arasındakı boş krem keçid
  const MIN = 0.3;                  // ən yavaş sürət (uzun yazı)
  const WORDS_PER_SEC = 4.3;         // rahat oxu
  const LOOK = 0.5;                  // yazı tam görünəndən sonra səhnəyə baxmaq üçün əlavə saniyə
  const EASE = 2.5;                  // sürət dəyişməsinin yumşaqlığı
  const KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Escape']);

  let playing = false, started = false, raf = 0, last = 0, y = 0, speed = 0, lock = null, slow = null, stops = [], hold = null;
  // Bölmələrin yeri yadda saxlanır: hər kadrda ölçmək brauzeri səhifəni yenidən hesablamağa məcbur edir
  let places = new Map();
  const top = (el) => {
    if (!places.has(el)) places.set(el, el.getBoundingClientRect().top + scrollY);
    return places.get(el);
  };
  const remeasure = () => { places = new Map(); };
  new ResizeObserver(remeasure).observe(document.body);
  addEventListener('resize', remeasure);
  const middle = (el) => top(el) - Math.max(0, (innerHeight - el.offsetHeight) / 2);   // element ekranın ortasında
  const jump = (to) => scrollTo({ top: to, behavior: 'instant' });

  /** Hər yazının tam göründüyü aralıq [başlanğıc, son] (0..1) və orada lazım olan sürət. */
  function readingZones() {
    const s = window.__sahne;
    if (!s) return [];
    const screens = (scene.offsetHeight - innerHeight) / innerHeight;
    return s.copy.map(({ id, r }) => {
      const words = $(id).innerText.trim().split(/\s+/).length;
      return { a: r[0], b: r[2], v: Math.max(MIN, Math.min(FREE, (r[2] - r[0]) * screens / (words / WORDS_PER_SEC + LOOK))) };
    });
  }
  function wanted() {
    if (y < top(from) - innerHeight) return HERO;
    if (y < top(body) - innerHeight) return GALLERY;
    if (y < top(body) + body.offsetHeight - innerHeight) return BODY;
    if (y < top(scene)) return GAP;
    const p = (y - top(scene)) / (scene.offsetHeight - innerHeight);
    if (p > 1) return y < top(results) - innerHeight ? FREE : RESULTS;
    const z = slow.find((k) => p >= k.a && p <= k.b);
    return z ? z.v : FREE;
  }

  /** Kartları bir-bir vərəqləyir (dayanacaqda keçən saniyəyə görə). */
  function showCard(sec) {
    const cards = rail.children, i = Math.min(Math.floor(sec / CARD_SEC), CARDS - 1, cards.length - 1);
    if (i === hold.card) return;
    hold.card = i;
    rail.scrollTo({ left: cards[i].offsetLeft - cards[0].offsetLeft, behavior: 'smooth' });
  }
  const allStops = () => [
    { at: () => top(stage) + SIGNED * (stage.offsetHeight - innerHeight), sec: HOLD_SIGN },
    { at: () => middle(results.querySelector('.me')), sec: HOLD_ME },
    { at: () => middle(rail), sec: CARDS * CARD_SEC, each: showCard },
    { at: () => middle(reviews), sec: HOLD_REVIEWS },
    { at: () => top(finish), end: true },
  ];

  function step(now) {
    if (!playing) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    raf = requestAnimationFrame(step);
    if (hold) {
      hold.t += dt;
      if (hold.each) hold.each(hold.t);
      if (hold.t >= hold.sec) { hold = null; stops.shift(); speed = 0; }
      return;
    }
    if (Math.abs(scrollY - y) > innerHeight * 0.5) y = scrollY;      // səhifəni başqa şey tərpədib
    const next = stops[0], goal = next.at(), left = (goal - y) / innerHeight;
    speed += (wanted() - speed) * (1 - Math.exp(-dt * EASE));
    speed = Math.min(speed, left * BRAKE + 0.03);
    y = Math.min(goal, y + speed * innerHeight * dt);
    jump(y);
    const start = top(stage);
    pill.style.setProperty('--p', Math.min(1, Math.max(0, (y - start) / (top(finish) - start))).toFixed(4));
    if (goal - y > 0.5) return;
    if (next.end) { stop(); return; }
    hold = { ...next, t: 0, card: -1 };
  }

  async function play() {
    if (playing) return;
    playing = started = true; pill.classList.add('on'); showPill();
    remeasure();
    slow = readingZones(); y = scrollY; speed = 0; hold = null;
    stops = allStops().filter((s) => s.end || s.at() > y - 1);
    last = performance.now();
    raf = requestAnimationFrame(step);
    // Telefon toxunuş olmayanda 30 saniyəyə sönür: izləyərkən ekran açıq qalsın (dəstəklənməsə problem deyil)
    try { const l = await navigator.wakeLock.request('screen'); if (playing) lock = l; else l.release(); } catch { /* icazə yoxdur */ }
  }
  function stop() {
    playing = false; cancelAnimationFrame(raf); pill.classList.remove('on');
    if (lock) { lock.release().catch(() => {}); lock = null; }
  }

  /** İşığın yolu: düymənin kənarı, yuxarı ortadan saat əqrəbi ilə. Eni dilə görə dəyişir, ona görə ölçülür. */
  function track() {
    const w = intro.offsetWidth - 2, h = intro.offsetHeight - 2, r = h / 2;
    if (w <= h) return;
    intro.style.setProperty('--track', `path("M${w / 2} 0H${w - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 ${r} 0Z")`);
  }
  new ResizeObserver(track).observe(intro);
  track();

  intro.addEventListener('click', () => play());
  pill.addEventListener('click', () => (playing ? stop() : play()));
  const interrupt = (e) => { if (playing && !pill.contains(e.target)) stop(); };
  addEventListener('wheel', interrupt, { passive: true });
  addEventListener('touchstart', interrupt, { passive: true });
  addEventListener('keydown', (e) => { if (KEYS.has(e.key)) interrupt(e); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });

  // İdarə düyməsi göstərişin keçdiyi bölmələrdə görünür
  const seen = new Set();
  const showPill = () => pill.classList.toggle('show', seen.size > (seen.has(stage) && !started ? 1 : 0));   // hero-da yalnız göstəriş başlayandan sonra
  const io = new IntersectionObserver((es) => {
    es.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
    showPill();
  }, { rootMargin: '-50% 0px -50% 0px' });
  [stage, from, body, scene, $('resOpen'), results, reviews].forEach((el) => el && io.observe(el));
})();
