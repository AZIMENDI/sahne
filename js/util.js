// Ortaq köməkçilər: riyaziyyat, palitra, dumanlı materiallar, canvas teksturları.
import * as THREE from 'three';

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = (t) => t * t * (3 - 2 * t);
export const lerp = (a, b, t) => a + (b - a) * t;
/** p-nin [a, b] aralığındakı yeri, yumşaldılmış (0..1). */
export const phase = (p, a, b) => smooth(clamp((p - a) / (b - a), 0, 1));

/** DOM stili yalnız dəyişəndə yazılır (M12): elementdə son dəyər yadda saxlanır. */
export function setStyle(e, prop, val) {
  const k = '_s_' + prop;
  if (e[k] === val) return;
  e[k] = val;
  if (prop.startsWith('--')) e.style.setProperty(prop, val); else e.style[prop] = val;
}

/** prefers-reduced-motion: bir dəfə oxunur, sistem ayarı dəyişəndə yenilənir (A10). */
const reduceMq = matchMedia('(prefers-reduced-motion: reduce)');
export const motion = { reduce: reduceMq.matches };
reduceMq.addEventListener?.('change', (e) => { motion.reduce = e.matches; });

// Palitra (70–80% neytral krem, 10–20% qrafit, 5–10% qızılı vurğu)
export const PAL = {
  sky: 0xf4efe6,        // yuxarı fon
  fog: 0xe9e1d3,        // üfüq + duman
  floor: 0xe4dbca,
  ink: '#16140f',
  inkSoft: '#5a554b',
  card: '#fffdf9',
  gold: '#d4af37',      // forma vurğusu
  goldDeep: '#9c7c14',  // açıq fonda mətn/xətt
};
export const GOLD = new THREE.Color(PAL.gold);
export const FOG = { color: new THREE.Color(PAL.fog), near: 11, far: 36 };

// Uzaq şeylər fon rənginə qarışır (dərinlik) — standart materiallardakı scene.fog ilə eyni.
// haze: obyekti zorla dumana batırır (0 = adi, 1 = tam fon rəngi) — uzaq stansiyaları gizlətmək üçün.
const FOG_GLSL = `uniform vec3 fogCol; uniform float haze;
  vec3 fogged(vec3 c, float d){ return mix(c, fogCol, max(haze, clamp((d - ${FOG.near.toFixed(1)}) / ${(FOG.far - FOG.near).toFixed(1)}, 0.0, 0.95))); }`;
const VERT = `
  varying vec2 vUv; varying float vDist; varying vec3 vN;
  void main() {
    vUv = uv; vN = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vDist = length(mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;

/**
 * Şəkil/video/canvas səthi. size + radius → dəyirmi künclər (eyni vahiddə).
 * scan ≥ 0 olanda yuxarıdan aşağı qızılı skan xətti + tor; sheen → şüşə parıltısı.
 */
export function texMaterial(map, { rect = [0, 0, 1, 1], transparent = false, size = null, radius = 0, sheen = 0, shade = 0 } = {}) {
  const rounded = !!size && radius > 0;
  return new THREE.ShaderMaterial({
    transparent: transparent || rounded, depthWrite: !transparent,
    uniforms: {
      map: { value: map }, rect: { value: new THREE.Vector4(...rect) },
      dim: { value: 1 }, opacity: { value: 1 }, scan: { value: -1 }, shimmer: { value: -1 }, gold: { value: GOLD },
      fogCol: { value: FOG.color }, size: { value: new THREE.Vector2(...(size || [1, 1])) }, radius: { value: radius },
      sheen: { value: sheen }, haze: { value: 0 }, shade: { value: shade },
    },
    vertexShader: VERT,
    fragmentShader: `
      uniform sampler2D map; uniform vec4 rect; uniform float dim, opacity, scan, shimmer, radius, sheen, shade; uniform vec3 gold;
      uniform vec2 size; varying vec2 vUv; varying float vDist;
      ${FOG_GLSL}
      float roundMask() {
        if (radius <= 0.0) return 1.0;
        vec2 q = abs((vUv - 0.5) * size) - (size * 0.5 - radius);
        float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
        float aa = fwidth(d) * 0.75;
        return 1.0 - smoothstep(-aa, aa, d);
      }
      void main() {
        vec4 t = texture2D(map, rect.xy + vUv * rect.zw);
        vec3 c = t.rgb;
        float y = 1.0 - vUv.y;
        if (scan >= 0.0) {
          float done = step(y, scan);
          vec2 g = abs(fract(vUv * vec2(14.0, 18.0)) - 0.5);
          float grid = (1.0 - smoothstep(0.0, 0.035, min(g.x, g.y))) * done;
          c = mix(c, c * 0.9, done * 0.35) + gold * grid * 0.10;
          c += gold * smoothstep(0.016, 0.0, abs(y - scan)) * step(scan, 0.999);
        }
        if (shimmer >= 0.0) c += gold * 0.35 * smoothstep(0.05, 0.0, abs(y - shimmer));   // yumşaq təkrar skan
        if (shade > 0.0) {   // kino-isiq: açar yuxarı-soldan → yuxarı kənar açıq, aşağı kənar və künclər bir az tünd (forma, dərinlik)
          float k = mix(1.0 - shade, 1.0 + shade * 0.3, smoothstep(0.0, 1.0, vUv.y * 0.8 + (1.0 - vUv.x) * 0.2));
          float e = smoothstep(0.38, 0.5, max(abs(vUv.x - 0.5), abs(vUv.y - 0.5)));
          c *= k * (1.0 - shade * 0.5 * e);
        }
        if (sheen > 0.0) c += vec3(1.0) * sheen * smoothstep(0.35, 0.0, abs(vUv.x * 0.6 + y * 0.8 - 0.55)) * 0.5;
        gl_FragColor = vec4(fogged(c * dim, vDist), t.a * opacity * roundMask());
      }`,
  });
}

/**
 * Silindr üzərində çoxlu ekran bir çəkilişlə (minlərlə ayrı obyekt əvəzinə): hər ekranın bucağı, hündürlüyü, axın tərəfi və kafeli öz atributundadır.
 * list: [{ angle, y, dir, rect }]; border: qrafit çərçivənin eni.
 */
export function instancedScreens(map, list, { w, h, border, radius }) {
  const geo = new THREE.InstancedBufferGeometry();
  const plane = new THREE.PlaneGeometry(w + border * 2, h + border * 2);
  geo.index = plane.index; geo.setAttribute('position', plane.attributes.position);
  geo.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((s) => [s.angle, s.y, s.dir])), 3));
  geo.setAttribute('rect', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((s) => s.rect)), 4));
  geo.instanceCount = list.length;
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, half2: { value: new THREE.Vector2(w / 2, h / 2) }, radius: { value: radius }, shift: { value: 0 },
      fogCol: { value: FOG.color }, haze: { value: 0 } },
    vertexShader: `attribute vec3 place; attribute vec4 rect; uniform float radius, shift; varying vec2 vP; varying vec4 vR; varying float vDist;
      void main() {
        vP = position.xy; vR = rect;
        float a = place.x + place.z * shift, s = sin(a), c = cos(a);
        vec4 mv = modelViewMatrix * vec4(radius * s + position.x * c, place.y + position.y, -radius * c + position.x * s, 1.0);
        vDist = length(mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform sampler2D map; uniform vec2 half2; varying vec2 vP; varying vec4 vR; varying float vDist;
      ${FOG_GLSL}
      void main() {
        vec2 q = abs(vP) - half2;
        float e = max(q.x, q.y), aa = fwidth(e);
        vec3 pic = texture2D(map, vR.xy + clamp(vP / half2 * 0.5 + 0.5, 0.0, 1.0) * vR.zw).rgb;
        vec3 c = mix(pic, vec3(0.17, 0.16, 0.145), smoothstep(-aa, aa, e));
        gl_FragColor = vec4(fogged(c, vDist), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}

export function flatMaterial(color, { transparent = false } = {}) {
  return new THREE.ShaderMaterial({
    transparent, depthWrite: !transparent,
    uniforms: { color: { value: new THREE.Color(color) }, dim: { value: 1 }, opacity: { value: 1 }, fogCol: { value: FOG.color }, haze: { value: 0 } },
    vertexShader: VERT,
    fragmentShader: `
      uniform vec3 color; uniform float dim, opacity; varying float vDist;
      ${FOG_GLSL}
      void main() { gl_FragColor = vec4(fogged(color * dim, vDist), opacity); }`,
  });
}

/** Yumşaq kölgə: bulanıq dəyirmi düzbucaq (kartın/şəklin arxasında, fonla ayırır). */
let shadowTex = null;
export function shadowMaterial(opacity = 0.22) {
  if (!shadowTex) {
    shadowTex = canvasTexture(256, 256, (ctx) => {
      ctx.filter = 'blur(22px)'; ctx.fillStyle = '#000';
      ctx.beginPath(); ctx.roundRect(48, 48, 160, 160, 18); ctx.fill();
    }).tex;
  }
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { map: { value: shadowTex }, opacity: { value: opacity }, tint: { value: new THREE.Color(0x3a2f1c) } },
    vertexShader: VERT,
    fragmentShader: `uniform sampler2D map; uniform float opacity; uniform vec3 tint; varying vec2 vUv;
      void main(){ gl_FragColor = vec4(tint, texture2D(map, vUv).a * opacity); }`,
  });
}
/** Kölgə müstəvisi: obyektdən 1.6 dəfə böyük (bulanıq kənar üçün), arxada və bir az aşağıda. */
export function shadowPlane(w, h, opacity) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.6, h * 1.6), shadowMaterial(opacity));
  m.position.set(0.015, -0.035, -0.012);
  m.renderOrder = -1;
  return m;
}

/** Canvas teksturu: draw(ctx, w, h) çəkir; redraw(fn) yenidən çəkib GPU-ya göndərir. */
export function canvasTexture(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 8;
  const redraw = (fn = draw) => { ctx.clearRect(0, 0, w, h); fn(ctx, w, h); tex.needsUpdate = true; };
  redraw();
  return { canvas, ctx, tex, redraw };
}

/** Yazılı çip (krem, qızılı nöqtə): ph = səhnədə hündürlüyü (m). */
export function chip(text, ph = 0.085) {
  const font = '500 40px Onest', h = 84, padX = 34;
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = font;
  const w = Math.ceil(probe.measureText(text).width) + padX * 2 + 30;
  const ct = canvasTexture(w, h, (ctx) => {
    ctx.fillStyle = PAL.card; ctx.beginPath(); ctx.roundRect(3, 3, w - 6, h - 6, h / 2); ctx.fill();
    ctx.strokeStyle = 'rgba(22,20,15,.1)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = PAL.gold; ctx.beginPath(); ctx.arc(padX + 4, h / 2, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PAL.ink; ctx.font = font; ctx.textBaseline = 'middle'; ctx.fillText(text, padX + 28, h / 2 + 2);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(ph * w / h, ph), texMaterial(ct.tex, { transparent: true }));
}

export function imageTexture(img) {
  const tex = new THREE.Texture(img);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export function loadImage(url) {
  const img = new Image();
  img.src = url;
  return img.decode().then(() => img, () => { throw new Error(`Şəkil yüklənmədi: ${url}`); });
}

/** Obyektin (w×h) kadra sığması üçün kameranın məsafəsi. fill = kadrın hansı hissəsini tutsun. */
export function fitDistance(w, h, fillW, fillH, fovDeg, aspect) {
  const vf = THREE.MathUtils.degToRad(fovDeg);
  const hf = 2 * Math.atan(Math.tan(vf / 2) * aspect);
  return Math.max(h / fillH / 2 / Math.tan(vf / 2), w / fillW / 2 / Math.tan(hf / 2));
}

export function fovFromHorizontal(hDeg, aspect) {
  const v = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(hDeg) / 2) / aspect);
  return clamp(THREE.MathUtils.radToDeg(v), 34, 104);
}
