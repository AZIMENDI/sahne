// Kalkulyator bölməsi (#hesab): yağ faizi və kalori, üstdə iki düymə ilə keçid.
// Yağ faizi: US Navy formulu (boy, bel, boyun; qadında omba). Kalori: azimandi.com-dakı kimi — yağ faizi bilinəndə Katch-McArdle,
// yoxsa Mifflin-St Jeor; fəallıq əmsalları və məqsəd (−500 / 0 / +400 kkal) da saytla eynidir.
// Boy, çəki və cins iki kalkulyator arasında ortaqdır: birində dəyişən o birində də dəyişir.

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.getElementById('hesab');

const S = { sex: 'm', h: 178, w: 80, age: 28, waist: 86, neck: 39, hip: 98, act: 2, goal: 1, useFat: true, measured: false };   // measured: istifadəçi bel/boyun/ombanı özü girib
const F = {
  h: { label: 'Boy', unit: 'sm', min: 140, max: 215, step: 1 },
  w: { label: 'Çəki', unit: 'kq', min: 40, max: 180, step: 0.5 },
  age: { label: 'Yaş', unit: 'yaş', min: 15, max: 80, step: 1 },
  waist: { label: 'Bel', hint: 'göbək səviyyəsində', unit: 'sm', min: 55, max: 160, step: 0.5 },
  neck: { label: 'Boyun', hint: 'qırtlağın altından', unit: 'sm', min: 25, max: 55, step: 0.5 },
  hip: { label: 'Omba', hint: 'ən geniş yerindən', unit: 'sm', min: 70, max: 160, step: 0.5 },
};
const ACT = [
  ['Hərəkətsiz', 1.2, 'Hərəkətsiz (az və ya heç), ofis işi.'],
  ['1–3 gün', 1.375, 'Yüngül: həftədə 1–3 dəfə məşq.'],
  ['4–5 gün', 1.55, 'Orta: həftədə 4–5 dəfə məşq.'],
  ['6–7 gün', 1.725, 'Fəal: həftədə 6–7 dəfə məşq.'],
  ['Atlet', 1.9, 'Çox fəal: gündə 2 dəfə məşq və ya atlet.'],
];
const GOALS = [['Arıqlamaq', -500], ['Saxlamaq', 0], ['Kütlə yığmaq', 400]];
// Yağ faizi zonaları (ACE cədvəli); şkala min..max arasıdır
const ZONES = {
  m: { min: 2, max: 40, cuts: [6, 14, 18, 25], names: ['Vacib yağ', 'İdmançı', 'Fit', 'Orta', 'Yüksək'] },
  f: { min: 10, max: 48, cuts: [14, 21, 25, 32], names: ['Vacib yağ', 'İdmançı', 'Fit', 'Orta', 'Yüksək'] },
};
const WA = 'https://wa.me/46735635119?text=' + encodeURIComponent('Salam! Saytda kalkulyatorla hesabladım, fərdi plan üçün pulsuz konsultasiya istəyirəm.');

const NB = ' ';
const int = (x) => Math.round(x).toString().replace(/\B(?=(\d{3})+(?!\d))/g, NB);
const dec = (x) => x.toFixed(1).replace('.', ',');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const toNum = (t) => parseFloat(String(t).trim().replace(',', '.'));
const KCAL_MIN = { m: 1500, f: 1200 };   // tövsiyə bu həddən aşağı düşmür
const el = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };

/* ── Hesablamalar ── */
function bodyFat() {
  const { sex, h, waist, neck, hip } = S;
  const d = sex === 'm' ? waist - neck : waist + hip - neck;
  if (d <= 0) return null;
  const bf = sex === 'm'
    ? 495 / (1.0324 - 0.19077 * Math.log10(d) + 0.15456 * Math.log10(h)) - 450
    : 495 / (1.29579 - 0.35004 * Math.log10(d) + 0.221 * Math.log10(h)) - 450;
  return bf >= 2 && bf <= 60 ? bf : null;
}
function fatIssue() {
  const d = S.sex === 'm' ? S.waist - S.neck : S.waist + S.hip - S.neck;
  return d <= 0 ? 'Bel ölçüsü boyun ölçüsündən böyük olmalıdır.' : 'Bu ölçülər real nəticə vermir: bel və boyun ölçüsünü yenidən yoxla.';
}
function calories() {
  const bf = bodyFat();
  const katch = S.useFat && S.measured && bf != null;   // ölçülməmiş (standart) bel/boyunla "dəqiq" formul işlətmirik
  const bmr = katch ? 370 + 21.6 * S.w * (1 - bf / 100) : 10 * S.w + 6.25 * S.h - 5 * S.age + (S.sex === 'm' ? 5 : -161);
  const tdee = bmr * ACT[S.act][1];
  const raw = tdee + GOALS[S.goal][1];
  const target = Math.max(raw, KCAL_MIN[S.sex]);
  let p = S.w * (S.goal === 0 ? 2.2 : 2), f = S.w * 0.9;
  const pf = p * 4 + f * 9;
  if (pf > target) { const k = target / pf; p *= k; f *= k; }   // makrolar həmişə kalori ilə üst-üstə düşsün
  const c = Math.max(0, (target - p * 4 - f * 9) / 4);
  return { bf, katch, bmr, tdee, target, floored: target > raw, p, f, c };
}

/* ── Rəqəm yumşaq dəyişir ── */
function tween(node, to, fmt) {
  const from = node._v ?? to;
  node._v = to;
  cancelAnimationFrame(node._raf);
  if (reduce || from === to) { node.textContent = fmt(to); return; }
  const t0 = performance.now(), D = 520;
  const step = (now) => {
    const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 3);
    node.textContent = fmt(from + (to - from) * e);
    if (k < 1) node._raf = requestAnimationFrame(step);
  };
  node._raf = requestAnimationFrame(step);
}

function still(node, text) { cancelAnimationFrame(node._raf); node._v = undefined; node.textContent = text; }

/* Ekran oxuyucu üçün: animasiyalı rəqəmlər yox, son nəticə bir dəfə, 600 ms sonra */
function announcer(box) {
  const live = el('p', 'hs-sr');
  live.setAttribute('aria-live', 'polite');
  box.append(live);
  let t;
  return (text) => { clearTimeout(t); t = setTimeout(() => { if (live.textContent !== text) live.textContent = text; }, 600); };
}

/* ── Girişlər: sürüşgən + yazıla bilən rəqəm; eyni sahə hər iki paneldə sinxrondur ── */
const controls = {};   // key → [{ range, num }]
function field(key) {
  const c = F[key], id = `hs-${key}-${(controls[key] ||= []).length}`;
  const box = el('div', 'hs-field');
  box.dataset.key = key;
  const row = el('div', 'hs-row');
  const lab = el('label', '', `${c.label}${c.hint ? `<small>${c.hint}</small>` : ''}`);
  lab.htmlFor = id;
  const num = el('span', 'hs-num');
  const inp = el('input');
  Object.assign(inp, { type: 'text', inputMode: 'decimal', autocomplete: 'off', spellcheck: false });   // text: vergüllü onluq (80,5) itməsin
  inp.setAttribute('aria-label', `${c.label}, ${c.unit}`);
  num.append(inp, el('span', '', c.unit));
  row.append(lab, num);
  const range = el('input', 'hs-range');
  Object.assign(range, { type: 'range', id, min: c.min, max: c.max, step: c.step });
  box.append(row, range);
  controls[key].push({ range, num: inp });
  const set = (v, from) => {
    if (!Number.isFinite(v)) { sync(key); return; }   // boş və ya yanlış yazı: köhnə dəyər qayıdır
    S[key] = clamp(v, c.min, c.max);
    if (key === 'waist' || key === 'neck' || key === 'hip') S.measured = true;
    sync(key, from);
    update();
  };
  range.addEventListener('input', () => set(+range.value, range));
  inp.addEventListener('input', () => { const v = toNum(inp.value); if (v >= c.min && v <= c.max) set(v, inp); });
  inp.addEventListener('change', () => set(toNum(inp.value), null));
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') inp.blur(); });
  return box;
}
function sync(key, skip) {
  const c = F[key], v = S[key];
  for (const { range, num } of controls[key] || []) {
    if (range !== skip) range.value = v;
    if (num !== skip) num.value = Number.isInteger(v) ? String(v) : dec(v);
    range.style.setProperty('--p', `${((v - c.min) / (c.max - c.min)) * 100}%`);
  }
}
const segs = [];   // cins düymələri (hər paneldə bir dəst)
function sexSeg() {
  const wrap = el('div');
  wrap.append(el('span', 'hs-label', 'Cins'));
  const seg = el('div', 'hs-seg');
  seg.setAttribute('role', 'group');
  seg.setAttribute('aria-label', 'Cins');
  for (const [v, t] of [['m', 'Kişi'], ['f', 'Qadın']]) {
    const b = el('button', '', t);
    b.type = 'button';
    b.dataset.v = v;
    b.addEventListener('click', () => { S.sex = v; update(); });
    seg.append(b);
  }
  segs.push(seg);
  wrap.append(seg);
  return wrap;
}
function chips(label, list, key, helpFn) {
  const wrap = el('div');
  wrap.append(el('span', 'hs-label', label));
  const box = el('div', 'hs-chips');
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', label);
  list.forEach(([t], i) => {
    const b = el('button', '', t);
    b.type = 'button';
    b.addEventListener('click', () => { S[key] = i; update(); });
    box.append(b);
  });
  wrap.append(box);
  const help = helpFn ? el('p', 'hs-help') : null;
  if (help) wrap.append(help);
  return { wrap, paint: () => { [...box.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === S[key]))); if (help) help.textContent = helpFn(); } };
}

/* Telefonda nəticə girişlərin altında qalır: üstdə yapışan kiçik göstərici canlı rəqəmi göstərir, basanda nəticəyə aparır */
function peek(out) {
  const b = el('button', 'hs-peek');
  b.type = 'button';
  b.addEventListener('click', () => out.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }));
  return b;
}

/* ── Panellər ── */
function fatPanel(panel, goKcal) {
  const inBox = el('div', 'hs-in');
  const out = el('div', 'hs-out');
  const pk = peek(out);
  inBox.append(pk, sexSeg(), field('h'), field('waist'), field('neck'), field('hip'), field('w'));
  const say = announcer(out);
  out.innerHTML = `
    <span class="hs-label">Yağ faizin</span>
    <div class="hs-big"><span data-o="bf">—</span><em>%</em></div>
    <span class="hs-tag" data-o="zone">—</span>
    <div class="hs-gauge"><span class="hs-mark"></span><div class="hs-zones"></div><div class="hs-zl"></div></div>
    <div class="hs-stats">
      <div><b data-o="fm">—</b><span>Yağ kütləsi, kq</span></div>
      <div><b data-o="lm">—</b><span>Arıq kütlə, kq</span></div>
    </div>
    <p class="hs-sub" data-o="msg">Ölçünü səhər, yeməkdən əvvəl, lenti dartmadan al.</p>
    <button type="button" class="hs-link">Bu yağ faizi ilə kalorini hesabla →</button>
    <a class="btn gold" href="${WA}" target="_blank" rel="noopener">Fərdi plan üçün yaz</a>`;
  out.querySelector('.hs-link').addEventListener('click', goKcal);
  panel.append(inBox, out);
  const o = (k) => out.querySelector(`[data-o="${k}"]`);
  const zones = out.querySelector('.hs-zones'), zl = out.querySelector('.hs-zl'), mark = out.querySelector('.hs-mark');
  let builtFor = '';
  return () => {
    const Z = ZONES[S.sex], bf = bodyFat();
    panel.querySelector('[data-key="hip"]').hidden = S.sex === 'm';
    if (builtFor !== S.sex) {   // zonalar cinsə görə fərqlidir
      builtFor = S.sex;
      const edges = [Z.min, ...Z.cuts, Z.max];
      zones.innerHTML = zl.innerHTML = '';
      Z.names.forEach((n, i) => {
        const g = edges[i + 1] - edges[i];
        const z = el('i'); z.style.flex = g; zones.append(z);
        const s = el('span', '', n); s.style.flex = g; zl.append(s);
      });
    }
    if (bf == null) {
      still(o('bf'), '—'); still(o('fm'), '—'); still(o('lm'), '—');
      o('zone').textContent = 'Ölçüləri yoxla';
      [...zones.children, ...zl.children].forEach((z) => z.classList.remove('on'));
      o('msg').textContent = fatIssue();
      say(`Yağ faizi hesablanmadı. ${fatIssue()}`);
      out.style.setProperty('--glow', 0);
      pk.innerHTML = 'Yağ faizin <b>—</b>';
      return;
    }
    const zi = Z.cuts.filter((c) => bf >= c).length;
    tween(o('bf'), bf, dec);
    o('zone').textContent = Z.names[zi];
    [...zones.children].forEach((z, i) => z.classList.toggle('on', i === zi));
    [...zl.children].forEach((z, i) => z.classList.toggle('on', i === zi));
    mark.style.setProperty('--x', `${clamp((bf - Z.min) / (Z.max - Z.min), 0, 1) * 100}%`);
    tween(o('fm'), S.w * bf / 100, dec);
    tween(o('lm'), S.w * (1 - bf / 100), dec);
    pk.innerHTML = `Yağ faizin <b>${dec(bf)}%</b> · ${Z.names[zi]} <i>↓</i>`;
    say(`Yağ faizi ${dec(bf)} faiz, ${Z.names[zi]}.`);
    o('msg').textContent = 'Ölçünü səhər, yeməkdən əvvəl, lenti dartmadan al. Nəticə təxminidir (±3%).';
    out.style.setProperty('--glow', 1);
  };
}
function kcalPanel(panel) {
  const inBox = el('div', 'hs-in');
  const act = chips('Fəallıq', ACT, 'act', () => ACT[S.act][2]);
  const goal = chips('Məqsəd', GOALS, 'goal');
  const fatSeg = el('div');
  fatSeg.innerHTML = '<span class="hs-label">Formul</span><div class="hs-seg" role="group" aria-label="Formul"><button type="button" data-v="1"></button><button type="button" data-v="0">Mifflin-St Jeor</button></div>';
  fatSeg.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { S.useFat = b.dataset.v === '1'; update(); }));
  const out = el('div', 'hs-out');
  const pk = peek(out);
  inBox.append(pk, sexSeg(), field('age'), field('h'), field('w'), act.wrap, goal.wrap, fatSeg);
  const say = announcer(out);
  out.innerHTML = `
    <span class="hs-label" data-o="lab">Gündəlik kalori</span>
    <div class="hs-big"><span data-o="kcal">—</span><em>kkal</em></div>
    <span class="hs-tag" data-o="formula">—</span>
    <div class="hs-mac">
      <div style="--c:#e8c96a"><span>Protein</span><b data-o="p">—</b><i data-o="pw"></i></div>
      <div style="--c:#b8932a"><span>Yağ</span><b data-o="f">—</b><i data-o="fw"></i></div>
      <div style="--c:#f3eee4"><span>Karbohidrat</span><b data-o="c">—</b><i data-o="cw"></i></div>
    </div>
    <p class="hs-sub" data-o="sub"></p>
    <a class="btn gold" href="${WA}" target="_blank" rel="noopener">Qidalanma planı al</a>`;
  panel.append(inBox, out);
  const o = (k) => out.querySelector(`[data-o="${k}"]`);
  const g = (x) => `${int(x)} q`;
  return () => {
    const r = calories();
    act.paint(); goal.paint();
    const [yes, no] = fatSeg.querySelectorAll('button');
    const usable = S.measured && r.bf != null;
    yes.textContent = usable ? `Yağ faizimlə (${dec(r.bf)}%)` : 'Yağ faizimlə';
    yes.disabled = !usable;
    yes.title = usable ? '' : 'Əvvəl «Yağ faizi» bölməsində bel və boyun ölçünü gir';
    yes.setAttribute('aria-pressed', String(r.katch));
    no.setAttribute('aria-pressed', String(!r.katch));
    o('lab').textContent = `Gündəlik kalori · ${GOALS[S.goal][0].toLowerCase()}`;
    tween(o('kcal'), r.target, int);
    pk.innerHTML = `<b>${int(r.target)} kkal</b> · ${GOALS[S.goal][0].toLowerCase()} <i>↓</i>`;
    o('formula').textContent = r.katch ? 'Katch-McArdle · daha dəqiq' : 'Mifflin-St Jeor';
    tween(o('p'), r.p, g); tween(o('f'), r.f, g); tween(o('c'), r.c, g);
    const tot = r.p * 4 + r.f * 9 + r.c * 4 || 1;
    o('pw').style.setProperty('--w', `${(r.p * 4 / tot) * 100}%`);
    o('fw').style.setProperty('--w', `${(r.f * 9 / tot) * 100}%`);
    o('cw').style.setProperty('--w', `${(r.c * 4 / tot) * 100}%`);
    o('sub').innerHTML = r.floored
      ? `Hesab <b>${int(r.tdee + GOALS[S.goal][1])} kkal</b> çıxır, amma ${int(KCAL_MIN[S.sex])} kkal-dan az yemək tövsiyə olunmur. Saxlamaq üçün <b>${int(r.tdee)} kkal</b>.`
      : `Saxlamaq üçün <b>${int(r.tdee)} kkal</b>, bazal mübadilə <b>${int(r.bmr)} kkal</b>. Protein çəkinin hər kq-na ${S.goal === 0 ? '2,2' : '2'} q, yağ 0,9 q.`;
    say(`Gündəlik ${int(r.target)} kilokalori, ${GOALS[S.goal][0].toLowerCase()}.`);
    out.style.setProperty('--glow', 1);
  };
}

/* ── Keçid düymələri ── */
function init() {
  if (!root) return;
  const tabs = root.querySelector('.hs-tabs'), btns = [...tabs.querySelectorAll('[role="tab"]')];
  const panels = btns.map((b) => document.getElementById(b.getAttribute('aria-controls')));
  const show = (i, focus) => {
    btns.forEach((b, j) => { b.setAttribute('aria-selected', String(i === j)); b.tabIndex = i === j ? 0 : -1; });
    panels.forEach((p, j) => { p.hidden = i !== j; p.classList.toggle('enter', i === j); });
    tabs.dataset.on = String(i);
    if (focus) btns[i].focus();
    update();
  };
  btns.forEach((b, i) => {
    b.addEventListener('click', () => show(i));
    b.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      show((i + (e.key === 'ArrowRight' ? 1 : btns.length - 1)) % btns.length, true);
    });
  });
  const goKcal = () => {
    S.useFat = S.measured = true;
    show(1, true);
    if (tabs.getBoundingClientRect().top < 0) tabs.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };
  const paints = [fatPanel(panels[0], goKcal), kcalPanel(panels[1])];
  update = () => {
    segs.forEach((s) => s.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === S.sex))));
    paints.forEach((p) => p());
  };
  Object.keys(F).forEach((k) => sync(k));
  if (window.lgTopo) window.lgTopo(root.querySelector('.hs-topo'), '#e8c96a', 0.07);
  show(0);
  const wrap = root.querySelector('.hs-wrap');
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { wrap.classList.add('in'); io.disconnect(); } }, { threshold: 0.15 }).observe(wrap);
}
let update = () => {};
init();
