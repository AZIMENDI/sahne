// 3D səhnədən sonrakı bölmələrin ortaq köməkçiləri: riyaziyyat, DOM, hərəkət azaltma,
// başlıqların söz-söz açılışı və üfüqi sıraların (rail) idarəsi (oxlar, sayğac, irəliləmə xətti).

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = (t) => t * t * (3 - 2 * t);
export const phase = (p, a, b) => smooth(clamp((p - a) / (b - a), 0, 1));
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
export const reduce = matchMedia('(prefers-reduced-motion: reduce)');
export const finePointer = matchMedia('(hover: hover) and (pointer: fine)');

export const el = (tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
};

/** Element ekrana girəndə bir dəfə cb çağırır. */
export function onceVisible(node, cb, threshold = 0.3) {
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target);
    cb(e.target);
  }), { threshold });
  io.observe(node);
}

/** Ekranda olduğu müddətdə hər kadr tick(dt) işlədir; çıxanda dayanır (batareya). */
export function whileVisible(node, tick) {
  let raf = 0, last = 0;
  const loop = (now) => { tick(Math.min(0.05, (now - last) / 1000 || 0.016)); last = now; raf = requestAnimationFrame(loop); };
  new IntersectionObserver(([e]) => {
    cancelAnimationFrame(raf);
    if (e.isIntersecting) { last = performance.now(); raf = requestAnimationFrame(loop); }
  }).observe(node);
}

/**
 * Sıranın ekrandan uzaq kartları çəkilmir (sonra.css .uzaq): hər kart bir neçə ayrıca GPU qatıdır, hamısı birlikdə
 * scroll-u 25 kadra salırdı. Yan ehtiyat bir ekrandır: sürüşdürəndə və ya Tab-la keçəndə kart artıq hazırdır.
 */
export function hideFar(rail) {
  const mark = (es) => es.forEach((e) => e.target.classList.toggle('uzaq', !e.isIntersecting));
  const cards = new IntersectionObserver(mark, { root: rail, rootMargin: '0px 100%' });
  [...rail.children].forEach((c) => cards.observe(c));
  new IntersectionObserver(mark, { rootMargin: '100% 0px' }).observe(rail);
}

/** Başlıq: h2 sözlərə bölünür ki, söz-söz bulanıqdan qalxsın (səhnədəki dil ilə eyni). */
export function splitHeads(root = document) {
  root.querySelectorAll('.sec-head h2').forEach((h) => {
    let i = 0;
    const walk = (node) => [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(part); return; }
          const w = el('span', 'w'); w.textContent = part; w.style.setProperty('--k', i++); frag.append(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) walk(n);
    });
    walk(h);
  });
}

/** Rail: oxlar, "03 / 13" sayğacı, irəliləmə xətti, klaviatura; masaüstündə siçanla sürükləmə. */
export function railControls(rail, ui) {
  const items = () => [...rail.children];
  // Kartın "yerində" olduğu scrollLeft: masaüstündə sola düzülür (snap start), telefonda ortaya (snap center)
  const anchor = (c) => (getComputedStyle(c).scrollSnapAlign.includes('start')
    ? c.offsetLeft - (parseFloat(getComputedStyle(rail).scrollPaddingLeft) || 0)
    : c.offsetLeft + c.offsetWidth / 2 - rail.clientWidth / 2);
  const current = () => {
    const list = items(), max = rail.scrollWidth - rail.clientWidth;
    if (max > 4 && rail.scrollLeft > max - 4) return list.length - 1;
    return list.reduce((b, c, i) => (Math.abs(anchor(c) - rail.scrollLeft) < Math.abs(anchor(list[b]) - rail.scrollLeft) ? i : b), 0);
  };
  const step = (dir) => {
    const list = items(), next = list[clamp(current() + dir, 0, list.length - 1)];
    rail.scrollTo({ left: anchor(next), behavior: reduce.matches ? 'auto' : 'smooth' });
  };
  ui.prev?.addEventListener('click', () => step(-1));
  ui.next?.addEventListener('click', () => step(1));
  rail.tabIndex = 0;
  rail.setAttribute('aria-roledescription', 'karusel');
  rail.addEventListener('keydown', (e) => {
    if (e.target !== rail) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
  });
  const sync = () => {
    const max = rail.scrollWidth - rail.clientWidth, n = items().length;
    const cur = max > 4 ? current() + 1 : 1;
    if (ui.count) ui.count.innerHTML = `<b>${String(cur).padStart(2, '0')}</b> / ${String(n).padStart(2, '0')}`;
    ui.bar?.style.setProperty('--p', (max > 0 ? rail.scrollLeft / max : 1).toFixed(4));
    if (ui.prev) ui.prev.disabled = rail.scrollLeft < 4;
    if (ui.next) ui.next.disabled = rail.scrollLeft > max - 4;
    rail.classList.toggle('at-start', rail.scrollLeft < 4);
    rail.classList.toggle('at-end', rail.scrollLeft > max - 4);
    ui.onChange?.(cur - 1);
  };
  rail.addEventListener('scroll', sync, { passive: true });
  addEventListener('resize', sync);
  sync();
  dragPan(rail);
  return { step, sync };
}

/** Masaüstü: kartın şəkil olmayan yerindən tutub sıranı sürükləmək (toxunuşda brauzer özü edir). */
function dragPan(rail) {
  let x0 = 0, s0 = 0, on = false, moved = false;
  rail.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('.cmp, button, a, .wf')) return;
    on = true; moved = false; x0 = e.clientX; s0 = rail.scrollLeft;
    rail.classList.add('grab');
  });
  addEventListener('pointermove', (e) => {
    if (!on) return;
    if (Math.abs(e.clientX - x0) > 4) moved = true;
    rail.scrollLeft = s0 - (e.clientX - x0);
  });
  addEventListener('pointerup', () => {
    if (!on) return;
    on = false; rail.classList.remove('grab');
    if (moved) rail.addEventListener('click', (e) => e.stopPropagation(), { capture: true, once: true });
  });
}
