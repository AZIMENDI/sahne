// 3D səhnələrin kadr sürəti və keyfiyyəti (hər iki WebGL səhnəsi üçün ortaq).
// 120–240 Hz ekranda hər kadrı çəkmək zəif qrafikanı (Intel) boğurdu: 0.2–0.5 saniyəlik donmalar olurdu.
const FPS = 60;
const MAX_RATIO = 2;
const LEVELS = [1, 0.8, 0.65];   // piksel sıxlığının payı
const MIN_RATIO = 1;
const SLOW_MS = 36;                     // bundan uzun kadr donmadır (iPhone enerji rejimində normal kadr 33 ms-dir)
const WINDOW = 60, SLOW_SHARE = 0.08;   // 60 kadrın 5-i donubsa pəncərə pisdir
const BAD_WINDOWS = 2;                  // ardıcıl iki pis pəncərə = davamlı yük: keyfiyyət bir pillə enir (tək ilişmə aydınlığı azaltmasın)
const GAP_MS = 1000;                    // bundan uzun fasilə yükdən deyil (gizli vərəq)

let level = 0;
const listeners = new Set();
export const pixelRatio = () => {
  const full = Math.min(devicePixelRatio || 1, MAX_RATIO);
  return Math.max(Math.min(MIN_RATIO, full), full * LEVELS[level]);
};
/** Keyfiyyət enəndə çağırılır: səhnə öz ölçüsünü yeniləsin. */
export const onQuality = (fn) => listeners.add(fn);

/** Kadrın vaxtıdırmı? Saniyədə 60-dan çox çəkmir və gec kadrları sayır. */
export function pacer() {
  let next = 0, prev = 0, frames = 0, slow = 0, bad = 0;
  return (now) => {
    if (now < next - 2) return false;
    next = Math.max(next, now - 1000 / FPS) + 1000 / FPS;
    const gap = now - prev; prev = now;
    if (gap > GAP_MS) { frames = slow = 0; return true; }
    frames += 1;
    if (gap > SLOW_MS) slow += 1;
    if (frames < WINDOW) return true;
    bad = slow / frames > SLOW_SHARE ? bad + 1 : 0;
    frames = slow = 0;
    if (bad >= BAD_WINDOWS && level < LEVELS.length - 1) {
      bad = 0;
      const before = pixelRatio();
      level += 1;
      if (pixelRatio() < before) listeners.forEach((fn) => fn());
    }
    return true;
  };
}
