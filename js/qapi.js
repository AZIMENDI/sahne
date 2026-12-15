// Nəticələr qapısı: səhnə qaranlığa enir, iki qanad ortadakı işıqlı tikişdən açılır, arxada üç nəticə kartı
// qaranlıqdan işığa çıxır. İşığın mənbəyi tikişdir: qanadların iç kənarı qızılı parlayır, kartlar açıldıqca işıqlanır.
// Sürüşmə dəyəri yumşaldılır (səhnədəki kimi), dövrə yalnız bölmə ekrandaykən işləyir.
import { clamp, phase, reduce, whileVisible } from './sonra-ui.js';

export function doors() {
  const sec = document.getElementById('resOpen');
  const pin = sec.querySelector('.ro-pin');
  const fan = [...sec.querySelectorAll('.ro-fan figure')];
  const l = sec.querySelector('.ro-door.l'), r = sec.querySelector('.ro-door.r'), seam = sec.querySelector('.ro-seam');
  const behind = sec.querySelector('.ro-behind');
  let qs = 0;
  const draw = (q) => {
    const o = phase(q, 0.1, 0.56);
    pin.style.setProperty('--lit', Math.sin(Math.PI * clamp(o * 1.15, 0, 1)).toFixed(3));
    seam.style.opacity = (phase(q, 0, 0.06) * (1 - phase(q, 0.14, 0.26))).toFixed(3);
    l.style.transform = `translate3d(${(-o * 56).toFixed(2)}vw,0,0) rotateY(${(o * 62).toFixed(2)}deg)`;
    r.style.transform = `translate3d(${(o * 56).toFixed(2)}vw,0,0) rotateY(${(-o * 62).toFixed(2)}deg)`;
    const dark = 1 - phase(q, 0.12, 0.48);
    fan.forEach((f, i) => {
      const k = i - 1, s = phase(q, 0.22 + Math.abs(k) * 0.06, 0.66 + Math.abs(k) * 0.06);
      f.style.transform = `translate3d(${(k * s * 64).toFixed(2)}%, ${((1 - s) * 40 + Math.abs(k) * s * 14).toFixed(1)}px, 0) rotate(${(k * s * 8).toFixed(2)}deg) scale(${(0.84 + 0.16 * s - Math.abs(k) * s * 0.08).toFixed(3)})`;
      f.style.setProperty('--dark', (dark * 0.62 + Math.abs(k) * 0.12 * (1 - dark)).toFixed(3));
    });
    const out = phase(q, 0.84, 1);
    behind.style.transform = `translate3d(0, ${(-out * 6).toFixed(2)}vh, 0)`;
    behind.style.opacity = (1 - out * 0.3).toFixed(3);
    sec.querySelector('.ro-line').style.opacity = (phase(q, 0.6, 0.74) * (1 - out)).toFixed(3);
  };
  const progress = () => {
    const b = sec.getBoundingClientRect();
    return clamp(-b.top / (b.height - innerHeight), 0, 1);
  };
  draw(0);
  whileVisible(sec, (dt) => {
    const q = progress();
    qs = reduce.matches ? q : qs + (q - qs) * (1 - Math.exp(-dt * 9));
    if (Math.abs(q - qs) < 0.0004) qs = q;
    draw(qs);
  });
}
