// Bütün sayt açılışdan əvvəl yüklənir: 3D modullar gələn kimi şəkillər və videolar da endirilir, pərdə hamısını gözləyir.
// Videolar tam fayl kimi (blob) saxlanılır: sürüşəndə şəbəkə gözlənmir, iPhone da preload-u məhdudlaşdıra bilmir.
// Pərdə LIMIT_MS-dən çox gözləmir. Zəif internetdə şəkillər 3D ilə yarışmır: pərdə 3D ilə açılır, qalanı səhifədəki sıra ilə arxada gəlir.
(() => {
  const SLOW_MS = 6500;                                   // modullar bundan gec gəlirsə internet zəifdir
  const LIMIT_MS = 18000, AT_ONCE = 4, START_AT = 0.75;   // START_AT: 3D modulların bu hissəsi gələndə başlayır
  const saving = !!(navigator.connection && navigator.connection.saveData);
  let done = 0, total = 0, started = false, finish;
  const all = new Promise((r) => { finish = r; });
  window.__medya = {
    ready: saving ? Promise.resolve() : Promise.race([all, new Promise((r) => setTimeout(r, LIMIT_MS))]),
    progress: () => (saving ? 1 : total ? done / total : 0),
  };
  if (saving) return;                                     // istifadəçi trafikə qənaət rejimindədir

  const blobOf = async (url) => {
    const r = await fetch(url, { priority: 'low' });     // 3D səhnə növbədə qabaqdadır
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    return URL.createObjectURL(await r.blob());
  };
  const photo = (im) => {
    im.fetchPriority = 'low';
    im.loading = 'eager';
    return im.decode().catch(() => {});                   // açılmayan şəkil saytı saxlamasın
  };
  const clip = async (v) => {
    if (v.src) return;
    const b = await blobOf(v.dataset.src);
    if (!v.src) { v.preload = 'auto'; v.src = b; }
  };
  const wallVideo = async (v) => {
    if (v.preload !== 'none') return;                     // artıq yüklənir
    const b = await blobOf(v.src);
    if (v.preload === 'none') v.src = b;
  };
  const scene = () => new Promise((r) => {
    if (window.__sahne) { r(); return; }
    addEventListener('sahne-ready', r, { once: true });
  });

  async function run() {
    if (started) return;
    started = true;
    const media = [...document.querySelectorAll('img[loading=lazy], video[data-src]')].filter((m) => !m.closest('.no3d-pair'));
    const jobs = media.map((m) => () => (m.tagName === 'IMG' ? photo(m) : clip(m)));
    const WALL = 4;                                       // divarın videoları 3D səhnə qurulanda məlum olur
    total = jobs.length + WALL;
    const worker = async () => {
      for (let job = jobs.shift(); job; job = jobs.shift()) {
        try { await job(); } catch (e) { console.warn('media:', e.message); }
        done += 1;
      }
    };
    const wall = scene().then(() => Promise.all(((window.__sahne && window.__sahne.videos) || []).map((v) => wallVideo(v)
      .catch((e) => console.warn('media:', e.message)).then(() => { done += 1; }))));
    await Promise.all([wall, ...Array.from({ length: AT_ONCE }, worker)]);
    done = total;
    finish();
  }
  addEventListener('sahne-load', (e) => { 
    if (started || e.detail < START_AT) return;
    window.__medya.t = performance.now();
    if (window.__medya.t < SLOW_MS) run(); else { done = total = 1; finish(); }     // zəif: 'sahne-ready' gözlənir
  });
  addEventListener('sahne-ready', run, { once: true });
})();
