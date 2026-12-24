// Açılışın sonu: yükləmə xətti ortada "Panel necə işləyir" düyməsinə çevrilir (js/lando.js çağırır).
// Ulduz yazını hərf-hərf yazır → xətt düymə olub qalxır → pərdə açılanda düymə öz yerinə enir.
// Əsl düymə hero-nun içindədir, pərdənin üstünə çıxa bilmir: burada onun surəti işləyir, sonda yerini əsli tutur.
(() => {
  const CHAR_MS = 38;          // hərflər arası
  const INK_MS = 300;          // bir hərfin parıltısı sönənə qədər
  const RISE_MS = 480;         // xətt → düymə
  const HOLD_MS = 420;         // hazır düymə ortada dayanır
  const TILT = -1.6;           // yazılarkən xəttin yüngül əyilməsi, dərəcə
  const STAR = '<svg class="lg-star" viewBox="-10 -10 20 20" aria-hidden="true"><path d="M0-10Q1.6-1.6 10 0Q1.6 1.6 0 10Q-1.6 1.6-10 0Q-1.6-1.6 0-10Z"/></svg>';
  const real = document.getElementById('avBasla');

  /** Düymənin ölçüsü və ekranın ortasındakı yeri: yükləmə xətti də eyni qutuda durur. */
  const place = () => {
    const w = real.offsetWidth, h = real.offsetHeight;
    return { w, h, left: (innerWidth - w) / 2, top: (innerHeight - h) / 2 };
  };
  const put = (el, r) => Object.assign(el.style, { width: `${r.w}px`, height: `${r.h}px`, left: `${r.left}px`, top: `${r.top}px` });

  function build(box) {
    const r = place(), go = document.createElement('div'), ghost = real.cloneNode(true), text = document.createElement('div');
    go.className = 'lg-go'; put(go, r);
    ghost.removeAttribute('id'); ghost.classList.add('lg-ghost'); ghost.tabIndex = -1;
    ghost.style.opacity = ghost.style.visibility = '';                 // hero-nun yazdığı görünmə dəyərləri surətə keçməsin
    text.className = 'lg-write';
    const chars = [...real.querySelector('b').textContent].map((c) => {
      const s = document.createElement('span'); s.textContent = c === ' ' ? ' ' : c; text.append(s); return s;
    });
    go.append(ghost, text);
    go.insertAdjacentHTML('beforeend', STAR);
    box.append(go);
    return { r, go, ghost, chars, star: go.lastElementChild };
  }

  /** line: yükləmə xəttinin qutusu. Qaytarır: land(ms, easing) — düyməni öz yerinə endirən funksiya. */
  async function write(box, line) {
    const { r, go, ghost, chars, star } = build(box);
    const total = chars.length * CHAR_MS;
    const tilt = [{ rotate: '0deg' }, { rotate: `${TILT}deg`, offset: 0.35 }, { rotate: '0deg' }];
    for (const el of [go, line]) el.animate(tilt, { duration: total + INK_MS, easing: 'ease-in-out' });
    chars.forEach((s, i) => s.animate([
      { opacity: 0, transform: 'translate(9px, -9px) rotate(-16deg) scale(.8)', textShadow: '0 0 14px #ffc93c, 0 0 4px #fff' },
      { opacity: 1, transform: 'translate(2px, -2px) rotate(-4deg)', textShadow: '0 0 14px #ffc93c, 0 0 4px #fff', offset: 0.45 },
      { opacity: 1, transform: 'none', textShadow: '0 0 0 transparent' },
    ], { duration: INK_MS, delay: i * CHAR_MS, easing: 'ease-out', fill: 'both' }));
    // Ulduz: yazının qabağı ilə gedir, sonda yuxarı uçub sönür
    const from = chars[0].offsetLeft, to = r.w - from;
    star.animate([
      { opacity: 0, transform: `translate(${from - 26}px, ${r.h * 0.05}px) rotate(-90deg) scale(1.9)` },
      { opacity: 1, transform: `translate(${from}px, ${r.h * 0.3}px) rotate(0deg) scale(1)`, offset: 0.12 },
      { opacity: 1, transform: `translate(${to}px, ${r.h * 0.3}px) rotate(200deg) scale(1)`, offset: 0.78 },
      { opacity: 0, transform: `translate(${to + 14}px, ${-r.h * 0.45}px) rotate(300deg) scale(.3)` },
    ], { duration: total + INK_MS + 120, fill: 'both' });
    await chars.at(-1).getAnimations()[0].finished;
    // Xətt qalxıb düymə olur (alt kənarı yerində qalır)
    line.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, delay: 60, fill: 'both' });
    ghost.animate([{ opacity: 1, transform: 'translateX(-50%) scaleY(.04)' }, { opacity: 1, transform: 'translateX(-50%) scaleY(1)' }],
      { duration: RISE_MS, easing: 'cubic-bezier(.3, 1.45, .45, 1)', fill: 'both' });
    await new Promise((ok) => setTimeout(ok, RISE_MS + HOLD_MS));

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
