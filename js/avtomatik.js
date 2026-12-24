// "Panel necə işləyir" düyməsi: basanda səhifə proses hissəsinə keçir və özü sürüşür.
// Sürət yazıya görədir: yazı ekrandaykən oxumağa vaxt çatır, yazısız keçidlər tez keçir.
// Barmaq, təkər və ya klaviatura avtomatik sürüşməni dayandırır; "Davam et" qaldığı yerdən aparır.
(() => {
  const $ = (id) => document.getElementById(id);
  const intro = $('avBasla'), pill = $('avIdare'), veil = $('avPerde');
  const from = $('dnSec'), scene = $('scene'), finish = $('sinaq');
  if (!intro || !pill || !veil || !from || !scene || !finish) return;

  const FREE = 0.8;                  // yazısız yerdə sürət: saniyədə ekran hündürlüyü
  const BODY = 0.4;                  // bədən dəyişimi səhnəsi: yazısızdır, amma baxılmalıdır
  const GAP = 1.5;                   // iki səhnə arasındakı boş krem keçid
  const MIN = 0.22;                  // ən yavaş sürət (uzun yazı)
  const WORDS_PER_SEC = 3.2;         // rahat oxu
  const LOOK = 0.8;                  // yazı tam görünəndən sonra səhnəyə baxmaq üçün əlavə saniyə
  const EASE = 2.5;                  // sürət dəyişməsinin yumşaqlığı
  const VEIL_MS = 380;
  const KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Escape']);

  let playing = false, raf = 0, last = 0, y = 0, speed = 0, lock = null, slow = null;
  const top = (el) => el.getBoundingClientRect().top + scrollY;
  const endY = () => top(scene) + scene.offsetHeight - innerHeight;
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
    if (y < top(from) + from.offsetHeight - innerHeight) return BODY;
    if (y < top(scene)) return GAP;
    const p = (y - top(scene)) / (scene.offsetHeight - innerHeight);
    const z = slow.find((k) => p >= k.a && p <= k.b);
    return z ? z.v : FREE;
  }

  function step(now) {
    if (!playing) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (Math.abs(scrollY - y) > innerHeight * 0.5) y = scrollY;      // səhifəni başqa şey tərpədib
    speed += (wanted() - speed) * (1 - Math.exp(-dt * EASE));
    y += speed * innerHeight * dt;
    const end = endY(), start = top(from);
    pill.style.setProperty('--p', Math.min(1, Math.max(0, (y - start) / (end - start))).toFixed(4));
    if (y >= end) { stop(); travel(finish); return; }
    jump(y);
    raf = requestAnimationFrame(step);
  }

  async function play() {
    if (playing) return;
    playing = true; pill.classList.add('on');
    slow = readingZones(); y = scrollY; speed = 0; last = performance.now();
    raf = requestAnimationFrame(step);
    // Telefon toxunuş olmayanda 30 saniyəyə sönür: izləyərkən ekran açıq qalsın (dəstəklənməsə problem deyil)
    try { const l = await navigator.wakeLock.request('screen'); if (playing) lock = l; else l.release(); } catch { /* icazə yoxdur */ }
  }
  function stop() {
    playing = false; cancelAnimationFrame(raf); pill.classList.remove('on');
    if (lock) { lock.release().catch(() => {}); lock = null; }
  }

  /** Uzaq bölməyə keçid: krem pərdə örtür, yer dəyişir, pərdə açılır (arada qalan 20 ekran sürüşmür). */
  function travel(el, then) {
    veil.classList.add('on');
    setTimeout(() => {
      jump(top(el));
      requestAnimationFrame(() => { veil.classList.remove('on'); if (then) setTimeout(then, VEIL_MS); });
    }, VEIL_MS);
  }

  /** İşığın yolu: düymənin kənarı, yuxarı ortadan saat əqrəbi ilə. Eni dilə görə dəyişir, ona görə ölçülür. */
  function track() {
    const w = intro.offsetWidth - 2, h = intro.offsetHeight - 2, r = h / 2;
    if (w <= h) return;
    intro.style.setProperty('--track', `path("M${w / 2} 0H${w - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 ${r} 0Z")`);
  }
  new ResizeObserver(track).observe(intro);
  track();

  intro.addEventListener('click', () => travel(from, play));
  pill.addEventListener('click', () => (playing ? stop() : play()));
  const interrupt = (e) => { if (playing && !pill.contains(e.target)) stop(); };
  addEventListener('wheel', interrupt, { passive: true });
  addEventListener('touchstart', interrupt, { passive: true });
  addEventListener('keydown', (e) => { if (KEYS.has(e.key)) interrupt(e); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });

  // İdarə düyməsi yalnız proses hissəsində görünür
  const seen = new Set();
  const io = new IntersectionObserver((es) => {
    es.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
    pill.classList.toggle('show', seen.size > 0);
  }, { rootMargin: '-50% 0px -50% 0px' });
  io.observe(from); io.observe(scene);
})();
