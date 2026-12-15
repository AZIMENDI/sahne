// Rəylər: tələbələrin öz WhatsApp səsi, şüşə (glass) kartlarda. Oynayanda: deyilən söz həmin an yanır,
// kart səsin gücü ilə qızılı işıqlanır, qonşu kartlar geri çəkilir, dalğa xəttində istənilən yerə keçmək olar.
// Söz vaxtları, səs zərfi və dalğa: rey-ses.js (səsin özündən çıxarılıb); yoxdursa sətir vaxtına görə paylanır.
import { REYLER } from './rey-data.js';
import { clamp, el, reduce } from './sonra-ui.js';

const SES = await import('./rey-ses.js').then((m) => m.SES).catch(() => ({}));
const OWN = { ceyhun: { chip: '2 ay · −9 kq', av: 'img/rey/ceyhun_av.webp' } };
const ICON = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l10.6-6.8a.8.8 0 0 0 0-1.4L9.2 4.5A.8.8 0 0 0 8 5.2Z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1.2"/><rect x="13.5" y="5" width="4" height="14" rx="1.2"/></svg>',
};
const LEAD = 0.06;                        // söz səsin başlanğıcından bir az əvvəl yansın (göz qulaqdan ləngdir)
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const decode = (b64) => (b64 ? Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0)) : null);

let playing = null;                       // eyni anda yalnız bir səs
const section = () => document.getElementById('rey');

/** Sətrin hər sözünün başlama vaxtı: rey-ses.js-dən, yoxdursa simvol sayına görə paylanır. */
function wordTimes(d, li) {
  const [a, b, text] = d.lines[li], toks = text.split(/\s+/);
  const given = SES[d.key]?.words?.[li];
  if (given && given.length === toks.length) return { toks, ts: given };
  const total = toks.reduce((s, w) => s + w.length + 1, 0);
  let acc = 0;
  return { toks, ts: toks.map((w) => { const t = a + (b - a) * (acc / total); acc += w.length + 1; return t; }) };
}

/** Dalğa: genişliyə görə sütun sayı, hər sütun öz hissəsinin maksimumu; fasiləsiz danışanda da
 *  (səs-küy dar zolaqda qalır) fərq görünsün deyə 10–95% aralığı bütün hündürlüyə açılır. */
function bars(peaks, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const s = Math.floor(i * peaks.length / n), e = Math.max(s + 1, Math.floor((i + 1) * peaks.length / n));
    out.push(Math.max(...peaks.slice(s, e)));
  }
  const sorted = [...out].sort((a, b) => a - b);
  const lo = sorted[Math.floor(sorted.length * 0.1)], hi = sorted[Math.floor(sorted.length * 0.95)] || 1;
  const k = (p) => clamp(0.14 + 0.86 * (p - lo) / Math.max(0.05, hi - lo), 0.1, 1);
  return out.map((p) => `<i style="--h:${Math.round(k(p) * 100)}%"></i>`).join('');
}

export function voiceCard(d, i) {
  const own = OWN[d.key];
  const c = el('article', 'rey-card' + (own ? ' is-own' : ''));
  c.style.setProperty('--i', Math.min(i, 4));
  c.innerHTML = `<span class="sheen" aria-hidden="true"></span>
    <header><span class="av">${own?.av ? `<img src="${own.av}" alt="" width="88" height="88">` : d.name[0]}</span>
      <div><b>${d.name}</b><small>${d.role}</small></div>${own ? `<em class="own">${own.chip}</em>` : ''}</header>
    <div class="txt"><blockquote>“${d.quote}”</blockquote><p class="cap" aria-hidden="true"></p></div>
    <div class="vb"><button type="button" class="pl" aria-label="${d.name}: səsli rəyi dinlə" aria-pressed="false">${ICON.play}</button>
      <div class="wf" role="slider" tabindex="0" aria-label="${d.name}: səsin yeri" aria-valuemin="0" aria-valuemax="${Math.round(d.dur)}" aria-valuenow="0">
        <div class="bars"></div><div class="bars fill" aria-hidden="true"></div></div>
      <time>${mmss(d.dur)}</time></div>
    <p class="err" role="status"></p>`;
  player(c, d);
  return c;
}

function player(c, d) {
  const btn = c.querySelector('.pl'), wf = c.querySelector('.wf'), time = c.querySelector('time');
  const cap = c.querySelector('.cap'), txt = c.querySelector('.txt'), err = c.querySelector('.err');
  const peaks = SES[d.key]?.peaks || d.peaks, env = decode(SES[d.key]?.env);
  let audio = null, raf = 0, line = -1, words = [], lvl = 0, scrollY = 0;

  new ResizeObserver(() => {
    const n = clamp(Math.floor(wf.clientWidth / 5), 20, 72);
    if (wf.dataset.n == n) return;
    wf.dataset.n = n;
    wf.querySelectorAll('.bars').forEach((b) => { b.innerHTML = bars(peaks, n); });
  }).observe(wf);

  const showLine = (li) => {
    line = li;
    if (li < 0) { cap.innerHTML = ''; words = []; return; }
    const { toks, ts } = wordTimes(d, li);
    cap.innerHTML = toks.map((w) => `<span>${w}</span> `).join('');
    words = [...cap.children].map((s, k) => ({ s, t: ts[k] }));
    scrollY = 0; cap.style.setProperty('--sy', '0px');
    cap.classList.remove('in'); void cap.offsetWidth; cap.classList.add('in');
  };
  const paint = () => {
    const t = audio.currentTime, p = clamp(t / d.dur, 0, 1);
    wf.style.setProperty('--p', p.toFixed(4));
    wf.setAttribute('aria-valuenow', Math.round(t));
    time.textContent = mmss(audio.paused && t === 0 ? d.dur : t);
    // danışıq başlamamışdan əvvəl də ilk cümlə sönük görünür (kart boş qalmasın)
    let li = 0;
    d.lines.forEach(([a], k) => { if (t >= a - 0.05) li = k; });
    if (li !== line) showLine(li);
    let cur = null;
    words.forEach((w) => { const said = t >= w.t - LEAD; w.s.classList.toggle('s', said); if (said) cur = w.s; });
    words.forEach((w) => w.s.classList.toggle('c', w.s === cur));
    if (cur) follow(cur);
    const target = env ? env[Math.min(env.length - 1, Math.floor(t * 25))] / 255 : 0.5;
    lvl += (target - lvl) * 0.35;
    c.style.setProperty('--lvl', lvl.toFixed(3));
    section().style.setProperty('--lvl', lvl.toFixed(3));
    if (!audio.paused) raf = requestAnimationFrame(paint);
  };
  // uzun sətirdə alt yazı yuxarı sürüşür ki, deyilən söz həmişə görünsün
  const follow = (w) => {
    const lh = parseFloat(getComputedStyle(cap).lineHeight) || 26;
    const want = Math.max(0, w.offsetTop - (txt.clientHeight - lh * 1.6));
    if (Math.abs(want - scrollY) > 2) { scrollY = want; cap.style.setProperty('--sy', `${-want}px`); }
  };
  const setState = (on) => {
    c.classList.toggle('on', on);
    section().classList.toggle('playing', on || !!document.querySelector('.rey-card.on'));
    btn.innerHTML = on ? ICON.pause : ICON.play;
    btn.setAttribute('aria-pressed', on);
    btn.setAttribute('aria-label', `${d.name}: ${on ? 'dayandır' : 'səsli rəyi dinlə'}`);
    if (!on) { cancelAnimationFrame(raf); c.style.setProperty('--lvl', 0); if (playing === stop) playing = null; }
  };
  const stop = () => { audio.pause(); setState(false); };
  const ensure = () => {
    if (audio) return audio;
    audio = new Audio(`media/rey/${d.key}.mp3`);
    audio.preload = 'auto';
    audio.addEventListener('waiting', () => btn.classList.add('ld'));
    audio.addEventListener('playing', () => { btn.classList.remove('ld'); err.textContent = ''; });
    audio.addEventListener('ended', () => { setState(false); audio.currentTime = 0; showLine(-1); paint(); });
    audio.addEventListener('error', () => { btn.classList.remove('ld'); err.textContent = 'Səs yüklənmədi. Bir az sonra yenə yoxla.'; setState(false); });
    return audio;
  };
  const play = () => {
    ensure();
    if (playing && playing !== stop) playing();
    playing = stop;
    btn.classList.add('ld');
    audio.play().then(() => { btn.classList.remove('ld'); setState(true); paint(); })
      .catch((e) => { btn.classList.remove('ld'); if (e.name !== 'AbortError') err.textContent = 'Səs açılmadı. Yenə bas.'; });
  };
  btn.addEventListener('click', () => (audio && !audio.paused ? stop() : play()));
  seekable(wf, d, (sec) => { ensure().currentTime = sec; if (audio.paused) play(); else paint(); });
  sheen(c);
}

/** Dalğa xətti: toxunub/çəkib istənilən saniyəyə keçmək; ox düymələri ±5 san. */
function seekable(wf, d, go) {
  const at = (e) => { const b = wf.getBoundingClientRect(); return clamp((e.clientX - b.left) / b.width, 0, 1) * d.dur; };
  wf.addEventListener('pointerdown', (e) => { wf.setPointerCapture(e.pointerId); wf.classList.add('drag'); go(at(e)); });
  wf.addEventListener('pointermove', (e) => { if (wf.classList.contains('drag')) go(at(e)); });
  const up = () => wf.classList.remove('drag');
  wf.addEventListener('pointerup', up); wf.addEventListener('pointercancel', up);
  wf.addEventListener('keydown', (e) => {
    const now = +wf.getAttribute('aria-valuenow');
    const k = { ArrowLeft: now - 5, ArrowRight: now + 5, Home: 0 }[e.key];
    if (k != null) { e.preventDefault(); go(clamp(k, 0, d.dur - 0.5)); }
  });
}

/** Şüşənin parıltısı: masaüstündə siçanı izləyir (yalnız rəng qatları, tilt yoxdur). */
function sheen(c) {
  if (reduce.matches) return;
  c.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const b = c.getBoundingClientRect();
    c.style.setProperty('--mx', `${((e.clientX - b.left) / b.width * 100).toFixed(1)}%`);
    c.style.setProperty('--my', `${((e.clientY - b.top) / b.height * 100).toFixed(1)}%`);
  });
}

export function fillReviews(rail) {
  REYLER.forEach((d, i) => rail.append(voiceCard(d, i)));
}
