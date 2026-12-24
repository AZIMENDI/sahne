// Lando prototipindən (CLAUDE/lando-giris) köçürülmüş hissələrin hərəkəti: açılış, yuxarı zolaq, hero → kart + imza, son bölmə.
// index.html-də img/lando/imza2.js-dən sonra defer ilə yüklənir (window.IMZA2 imza xətləridir).
// Dövrlər yalnız bölmə ekrandaykən işləyir: 3D səhnə ilə GPU-nu bölüşməsinlər.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (id) => document.getElementById(id);
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const range = (p, a, b) => clamp01((p - a) / (b - a));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const NS = 'http://www.w3.org/2000/svg';
  const IMG = 'img/lando/';

  // Bölmə görünəndə rAF dövrü işləyir, çıxanda son kadrı çəkib dayanır.
  // fps: 120–240 Hz ekranda hər kadrı çəkmək zəif qrafikanı dondurur (js/kadr.js ilə eyni səbəb)
  function whileSeen(el, tick, fps = 60) {
    let raf = 0, on = false, next = 0;
    const gap = 1000 / fps;
    const loop = (now) => {
      if (now >= next - 2) { next = Math.max(next, now - gap) + gap; tick(); }
      raf = requestAnimationFrame(loop);
    };
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !on) { on = true; loop(performance.now()); }
      else if (!e.isIntersecting && on) { on = false; cancelAnimationFrame(raf); tick(true); }
    }).observe(el);
    tick(true);
  }

  /* ── İmza: maska xətləri ardıcıl açılır ── */
  const SIG = window.IMZA2;
  function makeSig(svgId, penId, imgId) {
    if (!SIG) return () => {};
    $(svgId).setAttribute('viewBox', `0 0 ${SIG.width} ${SIG.height}`);
    $(imgId).setAttribute('width', SIG.width);
    $(imgId).setAttribute('height', SIG.height);
    const strokes = SIG.strokes.map((s) => {
      const el = document.createElementNS(NS, 'path');
      el.setAttribute('d', s.d);
      $(penId).appendChild(el);
      const len = el.getTotalLength() + 1;
      el.style.strokeDasharray = `${len} ${len}`;
      el.style.strokeDashoffset = `${len}`;
      return { el, len };
    });
    const total = strokes.reduce((a, s) => a + s.len, 0);
    const GAP = total * 0.004;
    const span = total + GAP * (strokes.length - 1);
    let last = -1;
    return (t) => {
      if (Math.abs(t - last) < 0.0005) return;
      last = t;
      let left = t * span;
      for (const s of strokes) {
        const shown = Math.max(0, Math.min(s.len, left));
        s.el.style.strokeDashoffset = `${s.len - shown}`;
        s.el.style.visibility = shown > 0 ? 'visible' : 'hidden';
        left -= s.len + GAP;
      }
    };
  }

  /* ── Topoqrafik xətlər: 3 "təpə" ətrafında qeyri-bərabər qapalı əyrilər ── */
  function topo(svgT, stroke, op) {
    const w = 1000, h = 1600;
    svgT.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svgT.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    const hills = [[180, 420, 7], [820, 980, 8], [380, 1420, 6]];
    let d = '';
    hills.forEach(([cx, cy, n], hi) => {
      for (let k = 1; k <= n; k++) {
        const r = 46 * k + 14 * k * k * 0.35;
        const pts = [];
        for (let a = 0; a <= 64; a++) {
          const t = (a / 64) * Math.PI * 2;
          const wob = 1 + 0.16 * Math.sin(3 * t + hi + k * 0.6) + 0.09 * Math.sin(5 * t + hi * 2.1) + 0.05 * Math.sin(7 * t + k);
          pts.push([cx + Math.cos(t) * r * 1.25 * wob, cy + Math.sin(t) * r * wob]);
        }
        d += 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L') + 'Z ';
      }
    });
    svgT.innerHTML = `<path d="${d}" fill="none" stroke="${stroke}" stroke-opacity="${op}" stroke-width="1.3" vector-effect="non-scaling-stroke"/>`;
  }

  /* ── Hero fonu: canlı topoqrafiya ──
     Eyni 3 təpə, amma xətlər yavaş "nəfəs alır" (dalğa fazası zamanla sürüşür) və barmaq/siçan
     altında torpaq qabarır: yaxın nöqtələr kənara itələnir, ən yaxın xətlər qızılı yanır.
     Toxunuş yoxdursa (telefonda) görünməz "kursor" kadrda yavaş gəzir ki, canlılıq yenə görünsün.
     Azaldılmış hərəkətdə statik qalır. Yalnız hero ekrandaykən işləyir (whileSeen). */
  function liveTopo(svgT, watchEl) {
    const phone = matchMedia('(pointer: coarse)').matches;
    const w = 1000, h = 1600, R = 250, N = phone ? 48 : 90;   // telefonda əyri onsuz da hamardır: nöqtə yarıya qədər az
    svgT.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svgT.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    svgT.innerHTML =
      '<path fill="none" stroke="#1a1a14" stroke-opacity="0.13" stroke-width="1.3" vector-effect="non-scaling-stroke"/>' +
      '<path fill="none" stroke="#b8932a" stroke-opacity="0.6" stroke-width="1.6" stroke-linecap="round" vector-effect="non-scaling-stroke"/>';
    const [ink, gold] = svgT.querySelectorAll('path');
    const hills = [[180, 420, 7], [820, 980, 8], [380, 1420, 6]];
    const ptr = { x: -9999, y: -9999, tx: -9999, ty: -9999, last: -1e9 };   // hamar izlənən nöqtə
    let lift = 0;                                                            // qabarma gücü (0 → 1)

    const toView = (cx, cy) => {
      const m = svgT.getScreenCTM();
      if (!m) return null;
      const p = new DOMPoint(cx, cy).matrixTransform(m.inverse());
      return [p.x, p.y];
    };
    const onPtr = (e) => {
      const v = toView(e.clientX, e.clientY);
      if (!v) return;
      [ptr.tx, ptr.ty] = v;
      ptr.last = performance.now();
    };
    addEventListener('pointermove', onPtr, { passive: true });
    addEventListener('pointerdown', onPtr, { passive: true });

    function draw(time, snap) {
      const t = reduce ? 0 : time / 1000;
      const idle = time - ptr.last > 2200;
      if (idle && !reduce) {                       // gəzən görünməz kursor: Lissajous yolu
        ptr.tx = w * (0.5 + 0.34 * Math.sin(t * 0.21)) ;
        ptr.ty = h * (0.48 + 0.3 * Math.sin(t * 0.13 + 1.2));
      }
      if (ptr.x < -9000 || snap) { ptr.x = ptr.tx; ptr.y = ptr.ty; }
      const k = idle ? 0.04 : 0.23;                // 30 kadra görə: saniyədəki sürət 60 kadrdakı ilə eynidir
      ptr.x += (ptr.tx - ptr.x) * k; ptr.y += (ptr.ty - ptr.y) * k;
      lift += ((reduce ? 0 : idle ? 0.55 : 1) - lift) * 0.1;

      // Hamar əyri: nöqtələrin ortaları arasında kvadrat Bézier (künclər görünmür)
      const f = phone ? Math.round : (v) => v.toFixed(1);   // telefonda 1 vahid 0.4 px-dir
      const smooth = (P, closed) => {
        const m = (i) => [(P[i][0] + P[(i + 1) % P.length][0]) / 2, (P[i][1] + P[(i + 1) % P.length][1]) / 2];
        if (closed) {
          let s = `M${f(m(P.length - 1)[0])} ${f(m(P.length - 1)[1])}`;
          for (let i = 0; i < P.length; i++) { const q = m(i); s += ` Q${f(P[i][0])} ${f(P[i][1])} ${f(q[0])} ${f(q[1])}`; }
          return s + 'Z ';
        }
        let s = `M${f(P[0][0])} ${f(P[0][1])}`;
        for (let i = 1; i < P.length - 1; i++) { const q = m(i); s += ` Q${f(P[i][0])} ${f(P[i][1])} ${f(q[0])} ${f(q[1])}`; }
        return s + ` L${f(P[P.length - 1][0])} ${f(P[P.length - 1][1])} `;
      };
      const GR = 150 * lift;                       // yalnız barmağa bu qədər yaxın hissə qızılı yanır
      let dInk = '', dGold = '';
      hills.forEach(([cx, cy, n], hi) => {
        for (let r = 1; r <= n; r++) {
          const rad = (46 * r + 14 * r * r * 0.35) * (1 + 0.018 * Math.sin(t * 0.7 + r * 0.9 + hi));
          const P = [], close = [];
          for (let a = 0; a < N; a++) {
            const th = (a / N) * Math.PI * 2;
            const wob = 1 + 0.16 * Math.sin(3 * th + hi + r * 0.6 + t * 0.16)
              + 0.09 * Math.sin(5 * th + hi * 2.1 - t * 0.11) + 0.05 * Math.sin(7 * th + r + t * 0.23);
            let x = cx + Math.cos(th) * rad * 1.25 * wob, y = cy + Math.sin(th) * rad * wob;
            const dx = x - ptr.x, dy = y - ptr.y, d = Math.hypot(dx, dy) || 1;
            const push = lift * 70 * Math.exp(-(d * d) / (R * R));   // barmaq altında təpə qalxır
            x += (dx / d) * push; y += (dy / d) * push;
            P.push([x, y]);
            close.push(Math.hypot(x - ptr.x, y - ptr.y) < GR);
          }
          dInk += smooth(P, true);
          // qızılı: halqanın yalnız barmaq yanındakı ardıcıl parçaları
          const start = close.indexOf(false);
          if (start < 0) { dGold += smooth(P, true); continue; }
          let run = [];
          for (let j = 1; j <= N; j++) {
            const i = (start + j) % N;
            if (close[i]) run.push(P[i]);
            if ((!close[i] || j === N) && run.length > 2) dGold += smooth(run, false);
            if (!close[i]) run = [];
          }
        }
      });
      ink.setAttribute('d', dInk);
      gold.setAttribute('d', dGold);
    }
    whileSeen(watchEl, (snap) => draw(performance.now(), snap), phone ? 20 : 30);      // yavaş dalğa: 20–30 kadr kifayətdir
  }

  /* ── Hero: tam ekran Vüqar → ortada kart, "Vüqardan mesaj", axan yazı, imza; sonda səhnə rənginə keçid ── */
  function hero() {
    const stage = $('lgStage');
    if (!stage) return;
    const sticky = stage.querySelector('.lg-sticky'), frame = $('lgFrame'), head = $('lgHead'), hint = $('lgHint'), guide = $('avBasla');
    const msg = $('lgMsg'), marquee = $('lgMarquee'), sig = $('lgSig'), topoBg = stage.querySelector('.lg-topo');
    liveTopo($('lgTopoHero'), stage);
    const PHRASES = ['Hər kəs məşq etdirə bilər.', 'Amma hər kəs mentor ola bilməz.'];
    marquee.innerHTML = Array.from({ length: 6 }, (_, i) => `<span class="${i % 2 ? 'f' : 'o'}">${PHRASES[i % 2]}&nbsp;·&nbsp;</span>`).join('');
    const drawTo = makeSig('lgSig', 'lgPen', 'lgSigImg');

    // Kart: telefonda prototipdəki kimi (en 64%, hündürlük 44%); masaüstündə şaquli 4:5 kart
    let W, H, card, font;
    function layout() {
      W = innerWidth; H = sticky.clientHeight || innerHeight;   // 100svh qutusu: telefonda ünvan zolağı yığılanda innerHeight dəyişir
      const desk = W >= 900 && W > H;
      const ch = desk ? H * 0.56 : H * 0.44;
      const cw = desk ? Math.min(ch * 0.8, W * 0.5) : W * 0.64;
      const cy = H * 0.5;
      card = { cw, ch, cy, k: Math.max(cw / W, ch / H) };
      font = desk ? Math.min(W * 0.115, H * 0.12) : W * 0.115;
      msg.style.top = `${cy - ch / 2 - 64}px`;
      marquee.style.top = `${cy + ch / 2 + 26}px`;
      marquee.style.fontSize = `${Math.round(font)}px`;
      sig.style.top = `${cy + ch * 0.06}px`;
      sig.style.width = `${cw * 1.75}px`;
    }
    layout();
    new ResizeObserver(layout).observe(sticky);

    const T = { shrink: [0.02, 0.3], msg: [0.24, 0.34], draw: [0.32, 0.8], out: [0.86, 0.99] };
    const progress = () => { const r = stage.getBoundingClientRect(); return clamp01(-r.top / (stage.offsetHeight - innerHeight)); };
    function render(p) {
      const s = easeInOut(range(p, ...T.shrink));
      const o = easeInOut(range(p, ...T.out));
      const k = lerp(1, card.k, s) * (1 - 0.05 * o);
      const insetY = ((H - card.ch / card.k) / 2) * s;
      const insetX = Math.max(0, (W - card.cw / card.k) / 2) * s;
      frame.style.transform = `translate3d(0, ${(card.cy - H / 2) * s}px, 0) scale(${k})`;
      frame.style.clipPath = `inset(${insetY}px ${insetX}px ${insetY}px ${insetX}px round ${lerp(0, 10, s) / k}px)`;
      frame.style.filter = `grayscale(${s * 0.92}) brightness(${lerp(1, 0.86, s)})`;
      frame.style.opacity = String(1 - o);
      head.style.opacity = String(1 - range(p, 0.1, 0.18));
      hint.style.opacity = String(1 - range(p, 0, 0.04));
      const g = 1 - range(p, 0.03, 0.09);                // düymə hint-dən bir az gec sönür: ilk toxunuşda qaçmasın
      guide.style.opacity = String(g); guide.style.visibility = g > 0.02 ? 'visible' : 'hidden';
      const m = easeInOut(range(p, ...T.msg)) * (1 - o);
      msg.style.opacity = String(m);
      msg.style.transform = `translateY(${lerp(14, 0, m)}px)`;
      marquee.style.opacity = String(m);
      marquee.style.transform = `translate3d(${W * 0.05 - Math.max(0, p - 0.26) * font * 40}px, 0, 0)`;
      drawTo(easeInOut(range(p, ...T.draw)));
      sig.style.opacity = String(1 - o);
      topoBg.style.opacity = String(0.08 * (1 - o));
      const tone = s > 0.5 ? 'dark' : 'light';   // sonda fon tünd qalır: altında tünd "hekayə" bölməsi davam edir
      if (stage.dataset.tone !== tone) { stage.dataset.tone = tone; dispatchEvent(new Event('lg-tone')); }   // zolaq rəngini dərhal yeniləsin
    }
    let shown = progress();
    whileSeen(stage, (snap) => {
      const target = progress();
      shown = snap || reduce ? target : shown + (target - shown) * 0.085;
      if (Math.abs(target - shown) < 0.0004) shown = target;
      render(shown);
    });
  }

  /* ── Hekayə: "Hər kəsin potensialı var" yazısı + tələbə/komanda/Vüqar qalereyası + sitatlar ── */
  // Sözləri bir-bir açmaq üçün span-lara bölür (em kimi elementlər bütöv qalır)
  function words(node, step) {
    let k = 0;
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((part) => {
          if (!part.trim()) { frag.appendChild(document.createTextNode(part)); return; }
          const sp = document.createElement('span'); sp.className = 'w'; sp.textContent = part;
          sp.style.transitionDelay = `${k++ * step}ms`; frag.appendChild(sp);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) { n.classList.add('w'); n.style.transitionDelay = `${k++ * step}ms`; }
    });
  }
  function story() {
    const box = $('lgStory');
    if (!box) return;
    const once = (el, thr) => new IntersectionObserver(([e], io) => { if (e.isIntersecting) { el.classList.add('in'); io.disconnect(); } }, { threshold: thr }).observe(el);
    const stmt = $('lgStmt');
    words(stmt, 55); once(stmt.parentElement, 0.35);
    box.querySelectorAll('.lg-quote').forEach((q) => { words(q.querySelector('p'), 45); once(q, 0.6); });
    // Video 3 ekran qabaqdan yüklənir, yalnız ekrandaykən oynayır. O vaxta qədər ilk kadrı (poster) görünür.
    const loadVideo = (v) => { if (!v.src) { v.preload = 'auto'; v.src = v.dataset.src; } };
    const near = new IntersectionObserver((es, io) => es.forEach((e) => { if (e.isIntersecting) { loadVideo(e.target); io.unobserve(e.target); } }), { rootMargin: '300% 0px' });
    const vio = new IntersectionObserver((es) => es.forEach((e) => {
      const v = e.target;
      if (e.isIntersecting) { loadVideo(v); v.play().catch(() => {}); } else v.pause();
    }), { rootMargin: '200px 0px' });
    const cards = [...box.querySelectorAll('.lg-card')].map((el) => ({ el, m: el.querySelector('video, img'), speed: +el.dataset.speed || 0.1, ty: 0 }));
    cards.forEach((c) => { if (c.m.tagName === 'VIDEO') { near.observe(c.m); vio.observe(c.m); } });
    // Dərinlik: kartlar fərqli sürətlə üzür, ekranın ortasına gələndə rənglənir
    const gal = $('lgGallery');
    const TINTS = 24;                                     // rəng addımı: gözlə seçilmir, süzgəc isə hər kadrda yenidən çəkilmir
    whileSeen(gal, (snap) => {
      const H = innerHeight, mid = H / 2;
      // Əvvəl hamısı ölçülür, sonra yazılır: növbə ilə olsa, brauzer hər kart üçün üslubu yenidən hesablayır
      const boxes = cards.map((c) => c.el.getBoundingClientRect());
      cards.forEach((c, i) => {
        const r = boxes[i];
        if (r.bottom < -200 || r.top > H + 200) return;
        const off = (r.top + r.height / 2 - mid) / H;
        const target = reduce ? 0 : -off * c.speed * H * (innerWidth >= 900 ? 0.3 : 1);   // masaüstündə kartlar yan-yanadır: az üzsünlər ki, üst-üstə düşməsinlər
        c.ty = snap ? target : c.ty + (target - c.ty) * 0.12;
        const move = `translate3d(0, ${c.ty.toFixed(1)}px, 0)`;
        if (move !== c.move) { c.move = move; c.el.style.transform = move; }
        const col = Math.round(clamp01(1 - Math.abs(off) * 1.6) * TINTS) / TINTS;
        if (col !== c.col) { c.col = col; c.m.style.filter = `grayscale(${(1 - col).toFixed(2)}) brightness(${(0.78 + col * 0.22).toFixed(3)})`; }
      });
    });
  }

  /* ── Son bölmə: kəsikli kart, söz zolağı, imza scroll ilə yazılır, fiqur paralaks ── */
  function end() {
    const endEl = $('lgEnd');
    if (!endEl) return;
    const endCard = $('lgEndCard'), endMotto = $('lgEndMotto'), endFig = $('lgEndFig'), figBox = endFig.parentElement;
    topo($('lgEndTopo'), '#e8c96a', 0.1);
    const WORDS = ['MƏŞQ PLANI', 'QİDALANMA', 'BƏRPA', 'NƏZARƏT', 'ONLAYN FƏRDİ MƏŞQ', 'AZIMANDI TEAM'];
    $('lgEndStrip').innerHTML = [...WORDS, ...WORDS].map((w) => `<span>${w}</span>`).join('');
    // Lando kartı: yuxarıda ortada çıxıntı, aşağıda ortada daha enli çıxıntı; keçidlər S-əyrisi ilə
    function notchPath(w, h) {
      const t = 11, r = 14, f = 15, cx = w / 2, hb = h - t;
      const a = cx - Math.min(w * 0.22, 150), b = cx + Math.min(w * 0.22, 150), c = cx - Math.min(w * 0.34, 230), d = cx + Math.min(w * 0.34, 230);
      return `M0 ${t + r} Q0 ${t} ${r} ${t} L${a - f} ${t} C${a} ${t} ${a} 0 ${a + f} 0 L${b - f} 0 C${b} 0 ${b} ${t} ${b + f} ${t} `
        + `L${w - r} ${t} Q${w} ${t} ${w} ${t + r} L${w} ${hb - r} Q${w} ${hb} ${w - r} ${hb} L${d + f} ${hb} C${d} ${hb} ${d} ${h} ${d - f} ${h} `
        + `L${c + f} ${h} C${c} ${h} ${c} ${hb} ${c - f} ${hb} L${r} ${hb} Q0 ${hb} 0 ${hb - r} Z`;
    }
    new ResizeObserver(() => { endCard.style.clipPath = `path('${notchPath(endCard.offsetWidth, endCard.offsetHeight)}')`; }).observe(endCard);
    new IntersectionObserver(([e], io) => { if (e.isIntersecting) { endEl.classList.add('in'); io.disconnect(); } }, { threshold: 0.4 }).observe(endMotto);
    const endDraw = makeSig('lgEndSig', 'lgPen2', 'lgEndSigImg');
    let drawn = 0, figY = 0;
    whileSeen(endEl, (snap) => {
      const r = endMotto.getBoundingClientRect();
      const target = clamp01((innerHeight * 0.88 - r.top) / (innerHeight * 0.45));   // deviz ekrana girəndə imza yazılır
      drawn = snap || reduce ? target : drawn + (target - drawn) * 0.09;
      endDraw(easeInOut(drawn));
      const fr = endCard.getBoundingClientRect();
      const off = clamp01((innerHeight - fr.top) / (innerHeight + fr.height));          // 0 → 1 kart ekrandan keçdikcə
      const ty = (1 - off) * figBox.offsetHeight * 0.04;                               // az qalxır: şəklin altı (bel) kəsilməsin
      figY = snap || reduce ? ty : figY + (ty - figY) * 0.12;
      endFig.style.transform = `translate3d(-50%, ${figY.toFixed(1)}px, 0)`;
    });
  }

  /* ── Yuxarı zolaq: aşağı → gizlən, yuxarı → şüşə fonla qayıt; tünd bölmənin üstündə tünd şüşə ── */
  function bar() {
    const el = $('lgBar');
    if (!el) return;
    const toned = [...document.querySelectorAll('[data-tone]')];
    let lastY = scrollY, queued = false;
    const update = () => {
      queued = false;
      const y = scrollY, dy = y - lastY;
      const under = toned.find((s) => { const r = s.getBoundingClientRect(); return r.top <= 34 && r.bottom > 34; });   // yazmazdan əvvəl ölç
      if (Math.abs(dy) > 4) { el.classList.toggle('hide', dy > 0 && y > innerHeight * 0.4); lastY = y; }
      el.classList.toggle('float', y > innerHeight * 0.6);
      el.classList.toggle('dark', !!under && under.dataset.tone === 'dark');
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('lg-tone', queue);
    update();
  }

  /* ── Açılış keçidi (landonorris.com məntiqi) ──
     Qara ekran → kiçik V monoqramı ştrix-ştrix yazılır (qalın sol, nazik sağ — "Vugar" serif hərfi kimi)
     → ortada yükləmə xətti dolur və "Panel necə işləyir" düyməsinə çevrilir (js/acilis-duyme.js)
     → düymənin arxasından V pəncərə kimi çıxıb böyüyür və səhifəni açır, düymə öz yerinə enir. */
  function intro() {
    const box = $('lgIntro');
    if (!box) return;
    const start = () => document.body.classList.add('lg-loaded');
    const finish = () => { box.classList.add('done'); document.documentElement.classList.remove('lg-lock'); dispatchEvent(new Event('lg-intro-done')); };
    // Monoqram vahid kvadratda (0..1): qalın sol qol, nazik sağ qol, üfüqi kəsikli uclar, iti alt künc
    const ARM_L = [[0, 0], [0.29, 0], [0.565, 0.78], [0.5, 1]];
    const ARM_R = [[0.79, 0], [0.92, 0], [0.535, 1], [0.5, 1]];
    const poly = (P, x0, y0, s) => 'M' + P.map(([x, y]) => `${(x0 + x * s).toFixed(2)} ${(y0 + y * s).toFixed(2)}`).join(' L') + ' Z';
    const line = (P, x0, y0, s) => 'M' + P.map(([x, y]) => `${(x0 + x * s).toFixed(2)} ${(y0 + y * s).toFixed(2)}`).join(' L');
    function run() {
      if (reduce || scrollY > innerHeight) { finish(); start(); return; }   // səhifə ortadan açılıbsa keçidi göstərmə
      document.documentElement.classList.add('lg-lock');            // yüklənərkən scroll yoxdur
      box.style.animation = 'none';                                 // JS işləyir: CSS-in ehtiyat açılışı lazım deyil
      const W = innerWidth, H = innerHeight;
      $('lgIntroSvg').setAttribute('viewBox', `0 0 ${W} ${H}`);
      for (const id of ['lgHoleRect', 'lgGoldRect']) { $(id).setAttribute('width', W); $(id).setAttribute('height', H); }
      const s = Math.round(Math.min(64, Math.max(40, Math.min(W, H) * 0.11)));   // telefonda ~43 px, masaüstündə 64 px
      const btn = window.lgDuyme, spot = btn && btn.place();                    // yükləmə xətti düymənin yerində, ekranın ortasında durur
      const x0 = W / 2 - s / 2, y0 = spot ? spot.top - s - 22 : H * 0.47 - s / 2;
      $('lgInkL').setAttribute('d', poly(ARM_L, x0, y0, s));
      $('lgInkR').setAttribute('d', poly(ARM_R, x0, y0, s));
      $('lgHoleV').setAttribute('d', poly(ARM_L, x0, y0, s) + ' ' + poly(ARM_R, x0, y0, s));
      // Yazılış: hər qol öz mərkəz xətti boyunca açılan maska ilə görünür (sol yuxarıdan aşağı, sağ aşağıdan yuxarı)
      const pen = (id, P, w) => {
        const el = $(id);
        el.setAttribute('d', line(P, x0, y0, s)); el.setAttribute('stroke-width', (w * s).toFixed(1));
        const len = el.getTotalLength();
        el.setAttribute('stroke-dasharray', `${len.toFixed(2)} ${len.toFixed(2)}`); el.setAttribute('stroke-dashoffset', len.toFixed(2));
        return { el, len };
      };
      const L = pen('lgDrawLP', [[0.14, -0.08], [0.53, 1.08]], 0.5);
      const R = pen('lgDrawRP', [[0.51, 1.1], [0.87, -0.08]], 0.3);
      // Maska içindəki animasiyanı Chrome yenidən çəkmir — ona görə hər kadr atributu özümüz yazırıq
      const io = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
      let tDraw = 0;                                                   // saat ilk kadrdan başlayır: yükləmə ləngisə də yazılış atlanmır
      const drawTick = (now) => {
        if (!tDraw) tDraw = now;
        const e = now - tDraw;
        for (const [o, d, ms] of [[L, 180, 420], [R, 520, 320]]) {
          const k = Math.min(1, Math.max(0, (e - d) / ms));
          o.el.setAttribute('stroke-dashoffset', (o.len * (1 - io(k))).toFixed(2));
        }
        if (e < 860) requestAnimationFrame(drawTick); else drawn();
      };
      requestAnimationFrame(drawTick);
      $('lgInkG').animate([{ transform: 'translateY(4px)', opacity: 0.6 }, { transform: 'none', opacity: 1 }],
        { duration: 600, delay: 180, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'forwards' });

      // Pəncərə: V-nin qalın qolunun içindəki nöqtə mərkəz olur; o qədər böyüyür ki, qolun eni bütün ekranı örtsün
      const ox = x0 + 0.33 * s, oy = y0 + 0.45 * s;
      const S = Math.hypot(W, H) * 1.2 / (0.09 * s);
      $('lgHoleG').style.transformOrigin = `${ox}px ${oy}px`;
      let isReady = false;
      const drawn = () => {
        dispatchEvent(new Event('lg-intro-drawn'));                     // ağır modullar indi başlayır
        showLoad();
      };
      ready.then(() => { isReady = true; });
      // Şkala: həqiqi irəliləyişə yumşaq yaxınlaşır, gözləmədə yavaş-yavaş sürünür (donmuş görünmür), hazır olanda 100%-ə dolur
      function showLoad() {
        const el = $('lgLoad'), fill = $('lgLoadFill'), pct = $('lgLoadPct');
        if (spot) btn.put(el, spot);
        el.classList.add('on');
        let shown = 0, last = '', prev = 0;
        const tick = (now) => {
          const dt = prev ? Math.min(0.25, (now - prev) / 1000) : 0;   // vaxta görə: zəif telefonda az kadr olsa da eyni sürət
          prev = now;
          const real = isReady ? 1 : progress();
          shown += (real - shown) * (1 - Math.exp(-dt * (isReady ? 14 : 5)));
          if (!isReady && shown >= real - 0.004) shown = Math.min(shown + dt * 0.04, real + 0.12, 0.97);
          if (isReady && shown > 0.995) shown = 1;
          const txt = `${Math.round(shown * 100)}%`;
          if (txt !== last) { last = txt; pct.textContent = txt; }
          fill.style.transform = `scaleX(${shown.toFixed(4)})`;
          if (shown < 1) { requestAnimationFrame(tick); return; }
          turnIntoButton(el);
        };
        requestAnimationFrame(tick);
      }
      async function turnIntoButton(line) {
        line.classList.add('full');                                      // faiz sönür, yerinə yazı gəlir
        let land = null;
        try { land = spot && await btn.write(box, line, $('lgInkG')); } catch (e) { console.error('açılış düyməsi:', e); }   // düymə alınmasa da sayt açılsın
        reveal(land);
      }
      function reveal(land) {
        $('lgGoldRect').setAttribute('opacity', '1');                    // eyni kadrda: düz fon → V deşikli fon
        $('lgInkG').style.visibility = 'hidden';
        box.classList.add('open');
        start();
        const OPEN = { duration: 820, easing: 'cubic-bezier(.7,0,.16,1)', fill: 'forwards' };
        const toMid = `translate(${(W / 2 - ox).toFixed(1)}px, ${(H / 2 - oy).toFixed(1)}px)`;     // V ekranın ortasından, düymənin arxasından böyüyür
        const anim = $('lgHoleG').animate([{ transform: `${toMid} scale(0)` }, { transform: `${toMid} scale(1.6)`, offset: 0.24 }, { transform: `${toMid} scale(${S.toFixed(0)})` }],
          OPEN);
        Promise.all([anim.finished, land && land(OPEN.duration, OPEN.easing)]).finally(finish);
      }
    }
    // Pərdə hero şəkli VƏ bütün sayt (hər iki 3D səhnə, modellər, shader-lər, şəkillər və videolar) hazır olanda açılır: sonra scroll donmadan gedir.
    // Vaxt limiti yoxdur: nə qədər lazımdırsa dolur (js/yukle.js şəbəkə kəsiləndə təkrar cəhd edir).
    let imgOk, siteOk, siteK = 0, imgDone = false;
    const img = new Promise((r) => { imgOk = r; });
    const site = new Promise((r) => { siteOk = r; });
    const HERO = `${IMG}vuqar_gold_cutout.webp`, im = new Image(); im.onload = () => { imgDone = true; imgOk(); };
    im.onerror = () => setTimeout(() => { im.src = HERO; }, 2000);              // şəbəkə qayıdana qədər
    im.src = HERO;
    addEventListener('sahne-load', (e) => { siteK = Math.max(siteK, e.detail); });
    addEventListener('sahne-ready', () => siteOk(), { once: true });
    const medya = window.__medya;                          // js/yukle.js: şəkillər və videolar
    const progress = () => (imgDone ? 0.1 : 0) + 0.45 * siteK + 0.45 * medya.progress();
    const ready = Promise.all([img, site, medya.ready]);
    run();                                                     // skript body-nin sonundadır: SVG artıq DOM-dadır, modulları gözləmirik
  }

  window.lgTopo = topo;              // kalkulyator kartı da eyni xətləri işlədir (js/hesab.js)
  // Açılış birinci işə düşür: başqa hissədə xəta olsa da qara pərdə açılsın
  intro();
  for (const part of [hero, story, end, bar]) { try { part(); } catch (e) { console.error('lando:', part.name, e); } }
})();
