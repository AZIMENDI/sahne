// Açılışın sonu: yükləmə dolandan sonra işıq "Panel necə işləyir" düyməsini yaradır (js/lando.js çağırır).
//   1. V loqosunun özü axan ulduz kimi yerindən qopub yazının başına düşür   2. işıq hərflərin içindən keçib onları bir-bir yandırır
//   3. son hərfdən V çıxır, partlayıb kapsul olur   4. kapsul hərflərin üstündən geri qayıdır, işıq kənarı cızır → düymə
// Əsl düymə hero-nun içindədir, pərdənin üstünə çıxa bilmir: burada onun surəti işləyir, sonda yerini əsli tutur.
(() => {
  const DROP_MS = 380;         // V yazının başına
  const CHAR_MS = 30;          // hərflər arası
  const INK_MS = 300;          // bir hərfin qığılcımdan yazıya keçməsi
  const FLY_MS = 380;          // V son hərfdən qalxıb enir
  const POP_MS = 360;          // V → kapsul
  const SWEEP_MS = 440;        // kapsul hərflərin üstündən geri keçir
  const TRACE_MS = 660;        // işıq düymənin kənarını cızır
  const HOLD_MS = 160;         // hazır düymə ortada dayanır
  const TRACE_AT = 0.82;       // kapsul yolun bu payında olanda kənar cızılmağa başlayır
  const RUN = [0.2, 0.72];     // kapsulun sol kənarı hərflərin üstündən bu aralıqda keçir
  const PILL = { w: 47, h: 27 };
  const MARK_PX = 18;          // uçan V-nin ölçüsü (lando.css, .lg-mark)
  const TILT = -1.8;           // yazılarkən xəttin yüngül əyilməsi, dərəcə
  const REST_MS = 448;         // düymənin öz işığı yuxarıda bu qədər dincəlir (avtomatik.css, av-gold 8%)
  // Açılışdakı V monoqramının eynisi (js/lando.js, ARM_L və ARM_R)
  const MARK = '<svg class="lg-mark" viewBox="0 0 100 100" aria-hidden="true"><path d="M0 0H29L56.5 78L50 100ZM79 0H92L53.5 100H50Z"/></svg>';
  const real = document.getElementById('avBasla');
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

  /** Düymənin ölçüsü və ekranın ortasındakı yeri: yükləmə xətti də eyni qutuda durur. */
  const place = () => {
    const w = real.offsetWidth, h = real.offsetHeight;
    return { w, h, left: (innerWidth - w) / 2, top: (innerHeight - h) / 2 };
  };
  const put = (el, r) => Object.assign(el.style, { width: `${r.w}px`, height: `${r.h}px`, left: `${r.left}px`, top: `${r.top}px` });
  const div = (cls, html = '') => { const el = document.createElement('div'); el.className = cls; el.innerHTML = html; return el; };

  /** Kənar xətti: altın ortasından saat əqrəbi ilə (alt → sol → yuxarı → sağ). */
  function outline({ w, h }) {
    const r = h / 2, d = `M${w / 2} ${h}H${r}A${r} ${r} 0 0 1 ${r} 0H${w - r}A${r} ${r} 0 0 1 ${w - r} ${h}Z`;
    const path = (cls) => `<path class="${cls}" pathLength="100" d="${d}"/>`;
    return `<svg class="lg-trace" viewBox="0 0 ${w} ${h}" aria-hidden="true">${path('glow')}${path('gold')}${path('core')}</svg>`;
  }

  function build(box) {
    const r = place(), go = div('lg-go'), ghost = real.cloneNode(true), text = div('lg-write');
    put(go, r);
    ghost.removeAttribute('id'); ghost.classList.add('lg-ghost'); ghost.tabIndex = -1;
    ghost.style.opacity = ghost.style.visibility = '';                 // hero-nun yazdığı görünmə dəyərləri surətə keçməsin
    const chars = [...real.querySelector('b').textContent].map((c) => {
      const s = document.createElement('span'), ink = document.createElement('b'), spark = document.createElement('i');
      ink.textContent = spark.textContent = c === ' ' ? '\u00a0' : c;
      s.append(ink, spark); text.append(s);
      return { ink, spark, el: s };
    });
    const rail = div('lg-rail', '<u></u><u></u>'), lume = div('lg-lume'), tail = div('lg-tail'), pill = div('lg-pill', '<u></u><u></u><u></u>');
    go.append(rail, ghost, pill, lume, tail, text);
    go.insertAdjacentHTML('beforeend', outline(r) + MARK);
    box.append(go);
    const first = chars[0].el, last = chars.at(-1).el;
    return { r, go, ghost, chars, rail, lume, tail, pill, trace: go.querySelector('.lg-trace'), mark: go.lastElementChild,
      x0: first.offsetLeft, x1: last.offsetLeft + last.offsetWidth, mid: r.h / 2 };
  }

  // turn: öz oxu ətrafında (V baş-ayaq olmasın); dayananda həmişə 360-ın misli
  const at = (x, y, turn, scale) => `translate(${x}px, ${y}px) rotateY(${turn}deg) scale(${scale})`;

  /** Axan ulduzun quyruğu: ucu V-dədir, dir istiqamətində (dərəcə) uçanda arxaya uzanır. len: 0..1 */
  const trail = (x, y, dir, len) => `translate(${x}px, ${y}px) rotate(${dir}deg) scaleX(${len})`;

  /** 1. V-nin özü yerindən qopur, uçaraq kiçilir və yazının başına düşür. logo: açılışda yazılan V. */
  function drop({ mark, tail, r, x0, mid }, logo) {
    const v = logo.getBoundingClientRect(), size = v.height;
    const sx = v.left + size / 2 - r.left, sy = v.top + size / 2 - r.top, ex = x0 - 6, dir = Math.atan2(mid - sy, ex - sx) * 180 / Math.PI;
    tail.animate([{ opacity: 0, transform: trail(sx, sy, dir, 0) }, { opacity: 1, transform: trail(ex, mid, dir, 0.6) }], { duration: DROP_MS, easing: 'cubic-bezier(.5, 0, .9, .6)', fill: 'both' });
    mark.animate([
      { opacity: 1, fill: '#d4af37', transform: at(sx, sy, 0, size / MARK_PX) },
      { opacity: 1, fill: '#fff', transform: at(ex, mid, 0, 0.9) },
    ], { duration: DROP_MS, easing: 'cubic-bezier(.5, 0, .9, .6)', fill: 'both' });
    logo.style.visibility = 'hidden';                                // yerində ikinci V qalmasın
    return wait(DROP_MS);
  }

  /** 2. İşıq hərflərin içindən keçir: hər hərf əyri qığılcım kimi doğulur, sonra yerinə oturub ağ yazı olur. */
  function ignite({ go, chars, rail, lume, mark, tail, x0, x1, mid }, line) {
    const run = chars.length * CHAR_MS, total = run + INK_MS;
    line.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'both' });
    rail.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, fill: 'both' });
    const [a, b] = rail.children;
    a.animate([{ transform: 'translateX(-70%)' }, { transform: 'translateX(190%)' }], { duration: total * 0.8, easing: 'ease-in-out', fill: 'both' });
    b.animate([{ transform: 'translateX(-110%)' }, { transform: 'translateX(35%)' }], { duration: total * 0.75, delay: total * 0.45, easing: 'ease-out', fill: 'both' });
    go.animate([{ rotate: '0deg' }, { rotate: `${TILT}deg`, offset: 0.4 }, { rotate: '0deg' }], { duration: total + 200, easing: 'ease-in-out' });
    const path = (el, scale) => el.animate([{ opacity: 1, transform: at(x0 - 6, mid, 0, scale) }, { opacity: 1, transform: at(x1 + 4, mid, 0, scale) }], { duration: run, fill: 'both' });
    path(lume, 1); path(mark, 0.75);
    tail.animate([
      { opacity: 1, transform: trail(x0 - 6, mid, 0, 0.1) },
      { opacity: 1, transform: trail(x0 + (x1 - x0) * 0.5, mid, 0, 1), offset: 0.5 },
      { opacity: 1, transform: trail(x1 + 4, mid, 0, 0.9), offset: 0.98 },
      { opacity: 0, transform: trail(x1 + 4, mid, 0, 0.2) },
    ], { duration: run, fill: 'both' });
    let word = 0;
    chars.forEach(({ ink, spark }, i) => {
      if (ink.textContent === '\u00a0') word += 1;
      const up = word % 2 ? 1 : -1, sway = i % 2 ? 1 : -1, time = { duration: INK_MS, delay: i * CHAR_MS, fill: 'both' };
      spark.animate([
        { opacity: 0, transform: `translate(12px, ${up * 11}px) rotate(${sway * 24}deg) skewX(-24deg) scale(.7, 1.15)` },
        { opacity: 1, transform: `translate(8px, ${up * 9}px) rotate(${sway * 14}deg) skewX(-16deg) scale(.9, 1.1)`, offset: 0.2 },
        { opacity: 1, transform: `translate(5px, ${up * 6}px) rotate(${sway * 7}deg) skewX(-9deg)`, offset: 0.62 },
        { opacity: 0, transform: 'none' },
      ], time);
      ink.animate([{ opacity: 0 }, { opacity: 0, offset: 0.55 }, { opacity: 1 }], time);
    });
    return wait(run);
  }

  /** 3. İşıq son hərfdən V olub çıxır, qalxır, enir və partlayıb kapsul olur. */
  async function burst({ mark, lume, rail, pill, x1, mid, r }) {
    const px = r.w + 3, box = (w, h, dx = 0, dy = 0, turn = 0) => ({ left: `${px - w / 2 + dx}px`, top: `${mid - h / 2 + dy}px`, width: `${w}px`, height: `${h}px`, rotate: `${turn}deg` });
    lume.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' });
    mark.animate([
      { transform: at(x1 + 4, mid, 0, 0.75) },
      { transform: at(px - 6, -r.h * 0.1, 180, 1.05), offset: 0.35, easing: 'ease-in-out' },
      { transform: at(px, -r.h * 0.14, 360, 1.15), offset: 0.75, easing: 'ease-in' },
      { transform: at(px, mid, 720, 0.85) },
    ], { duration: FLY_MS, easing: 'ease-out', fill: 'both' });
    rail.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: FLY_MS - 220, fill: 'forwards' });
    await wait(FLY_MS);
    mark.animate([{ transform: at(px, mid, 0, 0.85) }, { transform: at(px, mid, 360, 0.72) }], { duration: POP_MS, fill: 'both' });
    pill.animate([
      { opacity: 1, ...box(6, 6) },
      { opacity: 1, ...box(29, 31), offset: 0.16 },
      { opacity: 1, ...box(43, 23, 0, 3, 2), offset: 0.36 },
      { opacity: 1, ...box(56, 18, 0, 3, 4), offset: 0.56 },
      { opacity: 1, ...box(51, 24, 0, 1, 2), offset: 0.78 },
      { opacity: 1, ...box(PILL.w, PILL.h) },
    ], { duration: POP_MS, fill: 'both' });
    [[26, -20, 70], [24, 14, 30], [-2, 24, 200]].forEach(([dx, dy, delay], i) => pill.children[i].animate([
      { opacity: 0, transform: 'translate(0, 0) rotate(0deg)' },
      { opacity: 1, offset: 0.3 },
      { opacity: 0, transform: `translate(${dx}px, ${dy}px) rotate(120deg)` },
    ], { duration: 380, delay, easing: 'ease-out', fill: 'both' }));
    await wait(POP_MS);
    return px;
  }

  /** 4. Kapsul hərflərin üstündən geri keçir, hər hərf keçiddə alışır; işıq kənarı cızıb düyməni tamamlayır. */
  async function forge({ mark, tail, pill, ghost, trace, chars, mid, r }, px) {
    const edges = (l, rt, h) => ({ left: `${l}px`, width: `${rt - l}px`, height: `${h}px`, top: `${mid - h / 2}px` });
    const [t0, t1] = RUN, from = px - PILL.w / 2 - 8;
    pill.animate([
      { ...edges(px - PILL.w / 2, px + PILL.w / 2, PILL.h), easing: 'ease-in' },
      { ...edges(from, px + 14, 18), offset: t0 },
      { ...edges(0, r.w - 14, 20), offset: t1, easing: 'ease-out' },
      { ...edges(-4, r.w + 4, r.h + 5), offset: 0.9 },
      edges(0, r.w, r.h),
    ], { duration: SWEEP_MS, fill: 'both' });
    mark.animate([
      { opacity: 1, transform: at(px, mid, 0, 0.72) },
      { opacity: 1, transform: at(from + 14, mid, 0, 0.62), offset: t0 },
      { opacity: 1, transform: at(14, mid, 0, 0.62), offset: t1 },
      { opacity: 0, transform: at(8, mid, 0, 0.2) },
    ], { duration: SWEEP_MS, fill: 'both' });
    tail.animate([
      { opacity: 0, transform: trail(px, mid, 180, 0) },
      { opacity: 1, transform: trail(from + 14, mid, 180, 0.15), offset: t0 },
      { opacity: 1, transform: trail(14, mid, 180, 1.35), offset: t1 },
      { opacity: 0, transform: trail(8, mid, 180, 0.3) },
    ], { duration: SWEEP_MS, fill: 'both' });
    chars.forEach(({ el }) => {
      const reach = Math.min(1, Math.max(0, 1 - (el.offsetLeft + el.offsetWidth / 2) / from));
      el.animate([
        { transform: 'none', textShadow: '0 0 0 transparent' },
        { transform: 'translateX(-3px) skewX(14deg) scale(1.22)', textShadow: '0 0 5px #fff, 0 0 14px #ffc93c, 0 0 24px #d4940f', offset: 0.3 },
        { transform: 'none', textShadow: '0 0 0 transparent' },
      ], { duration: 380, delay: SWEEP_MS * (t0 + (t1 - t0) * reach) - 60, easing: 'ease-out' });
    });
    await wait(SWEEP_MS * TRACE_AT);
    trace.animate([{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: TRACE_MS, fill: 'both' });
    for (const p of trace.children) {
      p.animate([
        { strokeDasharray: '2 98', strokeDashoffset: '0' },
        { strokeDasharray: '46 54', strokeDashoffset: '-22', offset: 0.45 },
        { strokeDasharray: '30 70', strokeDashoffset: '-70' },
      ], { duration: TRACE_MS, easing: 'cubic-bezier(.4, 0, .4, 1)', fill: 'both' });
    }
    // Düymənin öz işığı kənar cızılanda onun yerindən davam edir
    const handover = { duration: 260, delay: TRACE_MS * 0.6, fill: 'both' };
    ghost.querySelector('.av-halo').animate([{ opacity: 0 }, { opacity: 0.85 }], handover);
    ghost.querySelector('.av-edge').animate([{ opacity: 0 }, { opacity: 1 }], handover);
    for (const el of ghost.querySelectorAll('i')) { const a = el.getAnimations()[0]; if (a) a.currentTime = REST_MS - handover.delay; }
    const solid = { duration: 200, delay: SWEEP_MS * (1 - TRACE_AT), fill: 'both' };
    ghost.animate([{ opacity: 0 }, { opacity: 1 }], solid);
    pill.animate([{ opacity: 1 }, { opacity: 0 }], { ...solid, delay: solid.delay + 120 });
    await wait(TRACE_MS + HOLD_MS);
  }

  /** line: yükləmə xəttinin qutusu, logo: V. Qaytarır: land(ms, easing) — düyməni öz yerinə endirən funksiya. */
  async function write(box, line, logo) {
    const s = build(box), { r, go, ghost } = s;
    await drop(s, logo);
    await ignite(s, line);
    await forge(s, await burst(s));

    return function land(ms, easing) {
      const t = real.getBoundingClientRect();
      const dx = t.left + t.width / 2 - (r.left + r.w / 2), dy = t.top + t.height / 2 - (r.top + r.h / 2);
      ghost.animate([{ boxShadow: getComputedStyle(ghost).boxShadow }, { boxShadow: getComputedStyle(real).boxShadow }], { duration: ms, fill: 'forwards' });
      return go.animate([{ transform: 'none' }, { transform: `translate(${dx}px, ${dy}px)` }], { duration: ms, easing, fill: 'forwards' }).finished.then(() => {
        // Kənardakı işıq qaldığı yerdən davam etsin
        const lights = ghost.querySelectorAll('i');
        real.querySelectorAll('i').forEach((el, i) => {
          const a = el.getAnimations()[0], b = lights[i].getAnimations()[0];
          if (a && b) a.currentTime = b.currentTime;
        });
      });
    };
  }
  window.lgDuyme = real ? { place, put, write } : null;
})();
