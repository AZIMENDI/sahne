// Bütün sayt açılışdan əvvəl yüklənir: 3D modullar gələn kimi şəkillər və videolar da endirilir, pərdə hamısını gözləyir.
// Videolar tam fayl kimi (blob) saxlanılır: sürüşəndə şəbəkə gözlənmir, iPhone da preload-u məhdudlaşdıra bilmir.
// Vaxt limiti yoxdur: sayt yalnız hər şey yüklənəndən sonra açılır. İnternet kəsilsə qayıdana qədər təkrar cəhd edir;
// yalnız serverdə olmayan, xarab və ya cihazın yaddaşına sığmayan fayl ötürülür, yoxsa sayt heç vaxt açılmazdı.
(() => {
  addEventListener('offline', () => { lost = true; });
  const AT_ONCE = 4, START_AT = 0.75;                     // START_AT: 3D modulların bu hissəsi gələndə başlayır
  const RETRY_MS = 1500, RETRY_MAX_MS = 8000;
  const STALL_MS = 45000;                                 // bu qədər heç bir bayt gəlməsə bağlantı ölüb, yenidən başlayır
  const SERVER_TRIES = 4;                                 // serverin müvəqqəti xətası (5xx, 429) üçün
  let started = false, lost = false, finish;              // lost: yüklənərkən şəbəkə kəsilib
  let parts = [];                                         // hər faylın yüklənmiş payı, 0..1
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  window.__medya = {
    ready: new Promise((r) => { finish = r; }),
    progress: () => (parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : 0),
  };

  const DEVICE_TRIES = 5;                                 // internet var, fayl yenə alınmır: cihazın yaddaşı dolub
  const online = () => fetch(location.href, { method: 'HEAD', cache: 'no-store' }).then(() => true, () => false);

  /** Faylı axıra qədər oxuyur; şəbəkə xətasında qayıdana qədər təkrarlayır. */
  async function fetchAll(url, onPart = () => {}) {
    for (let n = 1; ; n += 1) {
      let r = null, timer = 0;
      const stop = new AbortController();
      const alive = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(), STALL_MS); };
      try {
        alive();
        r = await fetch(url, { priority: 'low', signal: stop.signal });   // 3D səhnə növbədə qabaqdadır
        if (r.ok) return await readBlob(r, (k) => { alive(); onPart(k); });
      } catch (e) { r = null; lost = true; console.warn('şəbəkə, yenidən cəhd:', url, e.message); } finally { clearTimeout(timer); }
      const temporary = !r || ((r.status >= 500 || r.status === 429) && n < SERVER_TRIES);
      if (!temporary) throw new Error(`${r.status} ${url}`);
      if (!r && n >= DEVICE_TRIES && await online()) throw new Error(`cihaz faylı saxlaya bilmir: ${url}`);
      await wait(Math.min(RETRY_MAX_MS, RETRY_MS * n));
    }
  }
  async function readBlob(r, onPart) {
    const size = +r.headers.get('content-length');
    if (!size || !r.body) return r.blob();
    const reader = r.body.getReader(), chunks = [];
    let got = 0;
    for (let s = await reader.read(); !s.done; s = await reader.read()) {
      chunks.push(s.value); got += s.value.length;
      onPart(Math.min(1, got / size));
    }
    return new Blob(chunks, { type: r.headers.get('content-type') || '' });
  }

  const photo = async (im) => {
    im.fetchPriority = 'low';
    im.loading = 'eager';
    try { await im.decode(); } catch {
      await fetchAll(im.currentSrc || im.src);            // şəbəkə qayıdana qədər gözləyir; fayl yoxdursa xəta atır
      im.src = im.src;                                    // indi keşdədir
      await im.decode();
    }
  };
  /** SVG içindəki şəkil (hero, imza): yüklənib-yüklənmədiyini bildirmir, ona görə fayl gələndən sonra ünvan təzələnir. */
  const svgImage = async (el, onPart) => {
    const href = el.getAttribute('href'), failed = lost;
    await fetchAll(href, onPart);
    if (failed || lost) el.setAttribute('href', href);
  };
  const clip = async (v, onPart) => {
    const blob = await fetchAll(v.dataset.src, onPart);
    if (!v.paused) return;                                // artıq oynayır: yarıda kəsmə
    v.preload = 'auto'; v.src = URL.createObjectURL(blob);
  };
  const PREWARM_MAX_MS = 20000;
  const FIRST_FRAME_MS = 6000;                            // iPhone oynatmadan kadr açmaya bilər: burada ilişib qalma
  /** Divar: fayl tam gəlir və ilk kadr açılır ki, səhnəyə çatanda qara və ya bulanıq ekran görünməsin. */
  const wallVideo = async (v, onPart) => {
    const blob = await fetchAll(v.src, onPart);
    if (!v.paused) return;
    const opened = new Promise((ok) => ['loadeddata', 'error'].forEach((e) => v.addEventListener(e, ok, { once: true })));
    v.preload = 'auto'; v.src = URL.createObjectURL(blob);
    await Promise.race([opened, wait(FIRST_FRAME_MS)]);
  };
  const scene = () => new Promise((r) => {
    if (window.__sahne) { r(); return; }
    addEventListener('sahne-ready', r, { once: true });
  });

  async function run() {
    if (started) return;
    started = true;
    const media = [...document.querySelectorAll('img, svg image[href], video[data-src]')].filter((m) => !m.closest('.no3d-pair'));
    const WALL = 5;                                       // ən çoxu: divarın videoları 3D səhnə qurulanda məlum olur
    parts = new Array(media.length + WALL + 1).fill(0);   // +1: səhnələrin gizli ilk çəkilişi (100% ondan sonra)
    const load = async (i, job) => {
      try { await job((k) => { parts[i] = k; }); } catch (e) { console.warn('media ötürüldü:', e.message); }
      parts[i] = 1;
    };
    const kinds = { IMG: photo, image: svgImage, VIDEO: clip };
    const queue = media.map((m, i) => () => load(i, (part) => kinds[m.tagName](m, part)));
    const worker = async () => { for (let job = queue.shift(); job; job = queue.shift()) await job(); };
    const wall = scene().then(() => {
      const list = (window.__sahne && window.__sahne.videos) || [];
      for (let i = list.length; i < WALL; i++) parts[media.length + i] = 1;   // telefonda video azdır (3)
      return Promise.all(list.map((v, i) => load(media.length + i, (part) => wallVideo(v, part))));
    });
    await Promise.all([wall, ...Array.from({ length: AT_ONCE }, worker)]);
    // 3D səhnənin sonradan yaratdığı şəkillər (komanda kartları) də boş qalmasın
    const late = [...document.images].filter((im) => !im.closest('.no3d-pair') && !(im.complete && im.naturalWidth));
    await Promise.all(late.map((im) => photo(im).catch((e) => console.warn('media ötürüldü:', e.message))));
    try { if (window.__sahne) await Promise.race([window.__sahne.prewarm(), wait(PREWARM_MAX_MS)]); } catch (e) { console.warn('isitmə alınmadı:', e.message); }
    parts.fill(1);
    finish();
  }
  addEventListener('sahne-load', (e) => { if (e.detail >= START_AT) run(); });
  addEventListener('sahne-ready', run, { once: true });
})();
