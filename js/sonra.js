// 3D səhnədən sonrakı bölmələr: Nəticələr (qapı → hizalanmış öncə/sonra kartları), Rəylər (şüşə kartlarda
// tələbələrin öz səsi), Sınaq paketi, son (imza). Hər modul öz işini görür; burada yalnız qurulur və açılış verilir.
// Rəqəmlər yalnız saytdakı Results.tsx-dəndir (ay, kq); rəylər tələbənin öz sözüdür.
import { doors } from './qapi.js';
import { RES, compareCard } from './muqayise.js';
import { fillReviews } from './reyler.js';
import { el, hideFar, onceVisible, phase, railControls, reduce, splitHeads, whileVisible } from './sonra-ui.js';

const $ = (id) => document.getElementById(id);

function results() {
  const rail = $('resRail');
  RES.forEach((r, i) => rail.append(compareCard(r, i)));
  railControls(rail, { prev: $('resPrev'), next: $('resNext'), count: $('resCount'), bar: $('resBar') });
  hideFar(rail);
}

function reviews() {
  const rail = $('reyRail'), dots = $('reyDots');
  fillReviews(rail);
  [...rail.children].forEach(() => dots.append(el('i')));
  railControls(rail, {
    prev: $('reyPrev'), next: $('reyNext'), count: $('reyCount'),
    onChange: (k) => [...dots.children].forEach((d, j) => d.classList.toggle('on', j === k)),
  });
  hideFar(rail);
  // Qaranlıq səhnə ekrana girəndə bir az kiçikdən tam ölçüyə açılır (vərəq kimi)
  const sheet = $('rey');
  let last = '';
  whileVisible(sheet, () => {
    const b = sheet.getBoundingClientRect();
    const k = (reduce.matches ? 1 : phase(1 - b.top / innerHeight, 0.05, 0.75)).toFixed(3);
    if (k !== last) { last = k; sheet.style.transform = `scale(${(0.94 + 0.06 * k).toFixed(4)})`; }   // CSS dəyişəni yox: o, hər kadrda bütün kartların üslubunu yenidən hesabladırdı
  });
}

/** Bloklar görünəndə bir dəfə açılır; sıra (rail) görünəndə kartları pillə-pillə gətirir. */
function reveal() {
  document.querySelectorAll('.sec-head, .trial, .rail, .res-foot, .sn-steps').forEach((n) => onceVisible(n, () => {
    n.classList.add('in');
    if (n.classList.contains('rail')) [...n.children].forEach((c) => c.classList.add('in'));
  }, 0.25));
}

// Səhifə daxili keçidlər (məs. "Sınağı başla" → #sinaq) yumşaq sürüşür
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]'), to = a && document.querySelector(a.getAttribute('href'));
  if (!to) return;
  e.preventDefault();
  to.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'start' });
});

results();
reviews();
splitHeads();
reveal();
doors();
document.documentElement.classList.add('js-sonra');
