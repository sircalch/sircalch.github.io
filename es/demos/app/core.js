// Motor compartido de las demos (Andrés Monreal Ciencia).
// Escena Three.js con brillo, materiales holograma, capítulos, subtítulos,
// etiquetas 3D, barra de acción, quiz, sonido sintetizado e idioma ES/EN.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { refsFor } from './refs.js';

export { THREE };
export const lang = (document.documentElement.lang || 'es').toLowerCase().startsWith('en') ? 'en' : 'es';
export const t = (o) => (o == null ? '' : typeof o === 'string' ? o : (o[lang] ?? o.es));
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
export const ease = (k) => (k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const params = new URLSearchParams(location.search);
export const isThumb = params.has('thumb');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

// ---------- materiales ----------
const timed = [];
export function holoMat(color, o = {}) {
  const m = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) }, uTime: { value: 0 }, uOpacity: { value: o.opacity ?? .1 },
      uRim: { value: o.rim ?? .9 }, uPow: { value: o.power ?? 2.2 }, uScan: { value: o.scan ?? .12 },
      uBoost: { value: 0 }, uInt: { value: o.intensity ?? 1 }, uScanF: { value: o.scanFreq ?? 40 }
    },
    vertexShader: `#include <clipping_planes_pars_vertex>
varying vec3 vN;varying vec3 vV;varying vec3 vW;
      void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 mv=viewMatrix*w;vV=mv.xyz;vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*mv;vec4 mvPosition=mv;
      #include <clipping_planes_vertex>
      }`,
    fragmentShader: `uniform vec3 uColor;uniform float uTime,uOpacity,uRim,uPow,uScan,uBoost,uInt,uScanF;varying vec3 vN;varying vec3 vV;varying vec3 vW;
      #include <clipping_planes_pars_fragment>
     
      void main(){
      #include <clipping_planes_fragment>
      float f=pow(1.-abs(dot(normalize(vN),normalize(-vV))),uPow);
      float s=smoothstep(.85,1.,.5+.5*sin(vW.y*uScanF-uTime*2.5));
      float a=uOpacity*1.6+f*uRim*.75+s*uScan*.6+uBoost*.35;
      float lit=.55+.45*max(dot(normalize(vN),normalize(vec3(.4,.8,.5))),0.);
      vec3 c=uColor*(.32+f*.95+uBoost*1.2)*uInt*lit;
      gl_FragColor=vec4(c,clamp(a,0.,1.));}`,
    clipping: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
  });
  timed.push(m); return m;
}
export function lineMat(color, opacity = .35) {
  return new THREE.LineBasicMaterial({ color, transparent: true, opacity: opacity * .7, blending: THREE.AdditiveBlending, depthWrite: false });
}
export function glowMat(color, opacity = 1) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity: opacity * .75, blending: THREE.AdditiveBlending, depthWrite: false });
}
// Material para tubos: un pulso brillante que recorre el tubo (uv.x = 0..1 a lo largo)
export function pulseMat(color, o = {}) {
  const m = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uProg: { value: -1 }, uBase: { value: o.base ?? .18 }, uTrail: { value: o.trail ?? .35 }, uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform vec3 uColor;uniform float uProg,uBase,uTrail;varying vec2 vUv;
      void main(){float d=uProg-vUv.x;float head=smoothstep(.06,0.,abs(d));float trail=d>0.?exp(-d/uTrail)*.55:0.;
      if(uProg<0.||uProg>1.6)trail=0.;float a=uBase+head*1.4+trail*.8;gl_FragColor=vec4(uColor*(.8+head*1.1),clamp(a,0.,1.));}`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
  });
  return m;
}
let _sprite;
export function glowTexture() {
  if (_sprite) return _sprite;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.75)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); _sprite = new THREE.CanvasTexture(c); return _sprite;
}
export function pointsMat(color, size = .08, opacity = 1) {
  return new THREE.PointsMaterial({ color, size, map: glowTexture(), transparent: true, opacity: opacity * .8, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true });
}
// ---------- modelos anatómicos reales (BodyParts3D, CC BY-SA 2.1 JP) ----------
// Paquete: <name>.json (manifiesto) + <name>.bin (posiciones uint16 cuantizadas + índices).
// Ejes BodyParts3D (mm): X = izquierda del paciente, Y = posterior, Z = superior → three: (X, Z, −Y).
export const BP3D_CREDIT = { es: 'Modelos anatómicos: BodyParts3D, © The Database Center for Life Science, CC BY-SA 2.1 JP', en: 'Anatomical models: BodyParts3D, © The Database Center for Life Science, CC BY-SA 2.1 JP' };
// progreso real de descarga de modelos (suma de todos los paquetes en curso)
const dl = { total: 0, done: 0, cb: null };
async function fetchBuf(url) {
  const r = await fetch(url); const len = +r.headers.get('content-length') || 0;
  if (!r.body || !len) { const b = await r.arrayBuffer(); dl.total += b.byteLength; dl.done += b.byteLength; dl.cb?.(dl.done / dl.total); return b; }
  // si el servidor comprime (Content-Encoding), el cuerpo llega descomprimido y es más largo que content-length
  dl.total += len; const reader = r.body.getReader(), chunks = []; let off = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); off += value.length; dl.done += Math.min(value.length, Math.max(0, len - (off - value.length))); dl.cb?.(Math.min(1, dl.done / dl.total)); }
  const out = new Uint8Array(off); let p = 0; for (const c of chunks) { out.set(c, p); p += c.length; }
  return out.buffer;
}
export async function loadPack(name, o = {}) {
  const base = new URL(`models/${name}`, import.meta.url);
  const man = await fetch(base + '.json').then((r) => r.json());
  let parts;
  if (man.v === 2) { // meshoptimizer + gzip (≈ 3 veces más ligero)
    const gz = await fetchBuf(base + '.mo.bin');
    const g8 = new Uint8Array(gz); // algunos servidores (GitHub Pages) ya lo entregan descomprimido
    const raw = g8[0] === 0x1f && g8[1] === 0x8b ? new Uint8Array(await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : g8;
    await MeshoptDecoder.ready;
    parts = Object.entries(man.mo).map(([k, P]) => { const vb = new Uint8Array(P.nv * 8), ib = new Uint8Array(P.ni * 4);
      MeshoptDecoder.decodeVertexBuffer(vb, P.nv, 8, raw.subarray(P.vb[0], P.vb[0] + P.vb[1])); MeshoptDecoder.decodeIndexBuffer(ib, P.ni, 4, raw.subarray(P.ib[0], P.ib[0] + P.ib[1]));
      return [k, { nv: P.nv, ni: P.ni, q: new Uint16Array(vb.buffer), st: 4, idx: new Uint32Array(ib.buffer) }]; });
  } else {
    const buf = await fetchBuf(base + '.bin');
    parts = Object.entries(man.parts).map(([k, P]) => [k, { nv: P.nv, ni: P.ni, q: new Uint16Array(buf, P.pos, P.nv * 3), st: 3, idx: P.idx32 ? new Uint32Array(buf, P.idx, P.ni) : new Uint16Array(buf, P.idx, P.ni) }]);
  }
  const s = o.scale ?? 1 / 45, c = o.center ?? man.min.map((m, i) => m + man.extent[i] / 2);
  const toThree = (p) => new THREE.Vector3((p[0] - c[0]) * s, (p[2] - c[2]) * s, -(p[1] - c[1]) * s);
  const out = { geo: {}, toThree, scale: s };
  for (const [key, P] of parts) {
    const q = P.q, st = P.st, pos = new Float32Array(P.nv * 3);
    for (let i = 0; i < P.nv; i++) {
      const X = man.min[0] + q[i * st] / 65535 * man.extent[0], Y = man.min[1] + q[i * st + 1] / 65535 * man.extent[1], Z = man.min[2] + q[i * st + 2] / 65535 * man.extent[2];
      pos[i * 3] = (X - c[0]) * s; pos[i * 3 + 1] = (Z - c[2]) * s; pos[i * 3 + 2] = -(Y - c[1]) * s;
    }
    let idx = P.idx;
    const crop = o.crop?.[key] ?? o.cropAll;
    if (crop) { // conserva caras cuyo centro está dentro de la caja (mm)
      const lo = toThree([crop[0][0], crop[1][1], crop[0][2]]), hi = toThree([crop[1][0], crop[0][1], crop[1][2]]);
      const keep = []; for (let f = 0; f < idx.length; f += 3) { let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { const v = idx[f + k]; x += pos[v * 3]; y += pos[v * 3 + 1]; z += pos[v * 3 + 2]; } x /= 3; y /= 3; z /= 3;
        if (x >= lo.x && x <= hi.x && y >= lo.y && y <= hi.y && z >= Math.min(lo.z, hi.z) && z <= Math.max(lo.z, hi.z)) keep.push(idx[f], idx[f + 1], idx[f + 2]); }
      idx = idx instanceof Uint32Array ? new Uint32Array(keep) : new Uint16Array(keep);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeVertexNormals();
    // vértices coincidentes (mallas partidas): se promedian las normales para que no se vea la costura en la iluminación
    { const nr = g.attributes.normal, grp = new Map(), q = 1 / 1e-4; for (let i = 0; i < P.nv; i++) { const k = Math.round(pos[i * 3] * q) + ',' + Math.round(pos[i * 3 + 1] * q) + ',' + Math.round(pos[i * 3 + 2] * q); const l = grp.get(k); if (l) l.push(i); else grp.set(k, [i]); }
      for (const l of grp.values()) if (l.length > 1) { let x = 0, y = 0, z = 0; for (const i of l) { x += nr.getX(i); y += nr.getY(i); z += nr.getZ(i); } const m = Math.hypot(x, y, z) || 1; for (const i of l) nr.setXYZ(i, x / m, y / m, z / m); } }
    g.computeBoundingBox(); g.computeBoundingSphere();
    // UV esféricas (para textura de tejido y relieve)
    const ctr = g.boundingSphere.center, uv = new Float32Array(P.nv * 2);
    for (let i = 0; i < P.nv; i++) { const dx = pos[i * 3] - ctr.x, dy = pos[i * 3 + 1] - ctr.y, dz = pos[i * 3 + 2] - ctr.z, r = Math.hypot(dx, dy, dz) || 1; uv[i * 2] = Math.atan2(dz, dx) / (2 * Math.PI) + .5; uv[i * 2 + 1] = Math.acos(dy / r) / Math.PI; }
    // costura de la proyección: los triángulos que cruzan u = 0/1 repiten sus vértices con u + 1 (la textura es repetible), así no aparecen rayas ni zigzags
    if (!/skin|thigh|shank/i.test(key)) { const nor = g.attributes.normal.array, ix = idx, ex = new Map(), xp = [], xn = [], xu = []; const ni = new Uint32Array(ix.length);
      for (let f = 0; f < ix.length; f += 3) { const u0 = uv[ix[f] * 2], u1 = uv[ix[f + 1] * 2], u2 = uv[ix[f + 2] * 2], wrap = Math.max(u0, u1, u2) - Math.min(u0, u1, u2) > .5;
        for (let k = 0; k < 3; k++) { const v = ix[f + k]; if (wrap && uv[v * 2] < .5) { let n2 = ex.get(v); if (n2 === undefined) { n2 = P.nv + xu.length / 2; ex.set(v, n2); xp.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); xn.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]); xu.push(uv[v * 2] + 1, uv[v * 2 + 1]); } ni[f + k] = n2; } else ni[f + k] = v; } }
      if (xu.length) { const cat = (a2, b2) => { const o2 = new Float32Array(a2.length + b2.length); o2.set(a2); o2.set(b2, a2.length); return o2; };
        g.setAttribute('position', new THREE.BufferAttribute(cat(pos, xp), 3)); g.setAttribute('normal', new THREE.BufferAttribute(cat(nor, xn), 3)); g.setAttribute('uv', new THREE.BufferAttribute(cat(uv, xu), 2)); g.setIndex(new THREE.BufferAttribute(ni, 1)); }
      else g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); } else g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (name === 'body' && key === 'skin') taubinSmooth(g, 12); // piel del cuerpo sin facetas al acercarse
    out.geo[key] = name === 'body' && key === 'skin' ? refineHead(g, s, c) : g;
  }
  return out;
}

// Cabeza y cuello del cuerpo: parte cada arista (~7 mm) a la mitad siguiendo la curvatura, para que de cerca no se vean facetas,
// y levanta unos milímetros la zona del cabello. Los triángulos vecinos se parten a juego para no abrir grietas.
export const hairLine = (y) => y < -165 ? 1600 : y < -110 ? 1600 + (y + 165) / 55 * -45 : y < -55 ? 1555 : 1555 - Math.min(1, (y + 55) / 55) * 65; // altura (mm) donde empieza el cabello, según adelante/atrás
function refineHead(g, s, c) {
  const P0 = g.attributes.position, weld = new Map(), pos = [], map = new Int32Array(P0.count);
  for (let i = 0; i < P0.count; i++) { const k = Math.round(P0.getX(i) * 1e4) + ',' + Math.round(P0.getY(i) * 1e4) + ',' + Math.round(P0.getZ(i) * 1e4); let j = weld.get(k); if (j === undefined) { j = pos.length / 3; weld.set(k, j); pos.push(P0.getX(i), P0.getY(i), P0.getZ(i)); } map[i] = j; }
  const src = g.index.array, ix = []; for (let f = 0; f < src.length; f += 3) { const a = map[src[f]], b2 = map[src[f + 1]], d = map[src[f + 2]]; if (a !== b2 && b2 !== d && d !== a) ix.push(a, b2, d); }
  const nb = new THREE.BufferGeometry(); nb.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); nb.setIndex(ix); nb.computeVertexNormals(); const N = nb.attributes.normal.array;
  const yMin = (1420 - c[2]) * s, mids = new Map(), key = (a, b2) => a < b2 ? a * 1e6 + b2 : b2 * 1e6 + a;
  const mid = (a, b2) => { const k = key(a, b2); let m = mids.get(k); if (m !== undefined) return m;
    const q = [0, 1, 2].map((i) => (pos[a * 3 + i] + pos[b2 * 3 + i]) / 2), out = q.slice();
    for (const v of [a, b2]) { let d = 0; for (let i = 0; i < 3; i++) d += (q[i] - pos[v * 3 + i]) * N[v * 3 + i]; for (let i = 0; i < 3; i++) out[i] -= .375 * d * N[v * 3 + i]; } // hacia los planos tangentes de los extremos
    m = pos.length / 3; pos.push(...out); mids.set(k, m); return m; };
  for (let f = 0; f < ix.length; f += 3) { const t = [ix[f], ix[f + 1], ix[f + 2]]; if (t.every((v) => pos[v * 3 + 1] > yMin)) for (let k = 0; k < 3; k++) mid(t[k], t[(k + 1) % 3]); }
  const out = [];
  for (let f = 0; f < ix.length; f += 3) {
    let t = [ix[f], ix[f + 1], ix[f + 2]], m = [0, 1, 2].map((k) => mids.get(key(t[k], t[(k + 1) % 3]))); const n = m.filter((v) => v !== undefined).length;
    if (n === 0) { out.push(...t); continue; }
    for (let r = 0; r < 3; r++) { if ((n === 1 && m[0] !== undefined) || (n === 2 && m[2] === undefined) || n === 3) break; t = [t[1], t[2], t[0]]; m = [m[1], m[2], m[0]]; }
    const [a, b2, d] = t, [ab, bd, da] = m;
    if (n === 1) out.push(a, ab, d, ab, b2, d);
    else if (n === 2) out.push(ab, b2, bd, a, ab, bd, a, bd, d);
    else out.push(a, ab, da, ab, b2, bd, da, bd, d, ab, bd, da);
  }
  const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ng.setIndex(out); taubinSmooth(ng, 3); ng.computeVertexNormals();
  const p = ng.attributes.position, nr = ng.attributes.normal; // grosor del cabello
  for (let i = 0; i < p.count; i++) { const y = -p.getZ(i) / s + c[1], z = p.getY(i) / s + c[2], k = Math.min(1, Math.max(0, (z - hairLine(y)) / 14)) * 4.5 * s; if (k > 0) p.setXYZ(i, p.getX(i) + nr.getX(i) * k, p.getY(i) + nr.getY(i) * k, p.getZ(i) + nr.getZ(i) * k);
    const ex = (Math.abs(p.getX(i) / s + c[0]) - 32) / 13, ez = (z - 1525) / 8, lidK = y < -150 ? Math.max(0, 1 - ex * ex - ez * ez) * 3.5 * s : 0; if (lidK > 0) p.setZ(i, p.getZ(i) + lidK); }
  ng.computeVertexNormals(); ng.computeBoundingBox(); ng.computeBoundingSphere();
  const ctr = ng.boundingSphere.center, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const dx = p.getX(i) - ctr.x, dy = p.getY(i) - ctr.y, dz = p.getZ(i) - ctr.z, r = Math.hypot(dx, dy, dz) || 1; uv[i * 2] = Math.atan2(dz, dx) / (2 * Math.PI) + .5; uv[i * 2 + 1] = Math.acos(dy / r) / Math.PI; }
  ng.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return ng;
}

// ---------- materiales realistas ----------
let _noise;
function noiseTex() {
  if (_noise) return _noise; const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), img = g.createImageData(n, n);
  const v = new Float32Array(n * n);
  for (let o = 0; o < 4; o++) {
    const s = 2 ** (o + 2), grid = []; for (let i = 0; i <= s; i++) { grid[i] = []; for (let j = 0; j <= s; j++) grid[i][j] = Math.random(); }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const gx = x / n * s, gy = y / n * s, ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix, fy = gy - iy; const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      const a = grid[iy][ix], b = grid[iy][(ix + 1) % s], cc = grid[(iy + 1) % s][ix], d = grid[(iy + 1) % s][(ix + 1) % s];
      v[y * n + x] += (a + (b - a) * ux + (cc - a) * uy + (a - b - cc + d) * ux * uy) / 2 ** o;
    }
  }
  for (let i = 0; i < n * n; i++) { const k = Math.min(255, v[i] / 1.9 * 255); img.data.set([k, k, k, 255], i * 4); }
  g.putImageData(img, 0, 0); _noise = new THREE.CanvasTexture(c); _noise.wrapS = _noise.wrapT = THREE.RepeatWrapping; _noise.repeat.set(3, 3); return _noise;
}
const _tints = {};
function tintTex(c1, c2, streak = 6) {
  const key = c1 + c2 + streak; if (_tints[key]) return _tints[key];
  const src = noiseTex().image, n = src.width, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d');
  g.drawImage(src, 0, 0); const d = g.getImageData(0, 0, n, n), A = new THREE.Color(c1), B = new THREE.Color(c2);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); const cells = streak > 0 ? [] : Array.from({ length: 70 }, () => [rnd() * n, rnd() * n]);
  for (let i = 0; i < n * n; i++) {
    const x = i % n, y = (i / n) | 0, v = d.data[i * 4] / 255;
    // streak > 0: fibras (músculo); streak 0: superficie moteada con lobulillos (pulmón), sin franjas
    let k;
    if (streak > 0) { const st = .5 + .5 * Math.sin((y / n) * Math.PI * 2 * streak + v * 9 + x / n * 3); k = Math.min(1, Math.max(0, v * .7 + st * .45 - .15)); }
    else { let d1 = 1e9, d2 = 1e9; for (const [px, py] of cells) { let dx = Math.abs(x - px), dy = Math.abs(y - py); dx = Math.min(dx, n - dx); dy = Math.min(dy, n - dy); const d = Math.hypot(dx, dy); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
      const edge = Math.max(0, 1 - (d2 - d1) / 2.2); k = Math.min(1, Math.max(0, .42 + (v - .5) * .9 - edge * .32)); }
    d.data[i * 4] = (A.r + (B.r - A.r) * k) * 255; d.data[i * 4 + 1] = (A.g + (B.g - A.g) * k) * 255; d.data[i * 4 + 2] = (A.b + (B.b - A.b) * k) * 255;
  }
  g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); _tints[key] = t; return t;
}
const PRESETS = {
  muscle: { color: '#ffffff', tint: ['#5e0f17', '#a8323a', 7], roughness: .48, clearcoat: .35, clearcoatRoughness: .4, sheen: .5, sheenColor: '#ff8a8a', bump: 1.2 },
  artery: { color: '#9a2a33', roughness: .5, clearcoat: .22, clearcoatRoughness: .45, bump: .25 },
  vein: { color: '#4a4f86', roughness: .52, clearcoat: .2, clearcoatRoughness: .5, bump: .25 },
  fat: { color: '#e3c27a', roughness: .6, sheen: .4, sheenColor: '#fff2c4', bump: 1.2 },
  lung: { color: '#ffffff', tint: ['#a85a64', '#eab0b2', 0], roughness: .78, sheen: .7, sheenColor: '#ffe4e6', bump: 2.2 },
  diaphragm: { color: '#ffffff', tint: ['#7d1f27', '#b8474f', 18], roughness: .5, clearcoat: .3, sheen: .5, sheenColor: '#ff9a9a', bump: 1 },
  skin: { color: '#bd7c62', roughness: .58, sheen: .45, sheenColor: '#f3cdb8', clearcoat: .06, clearcoatRoughness: .5, bump: .12 }, // color liso: el mapa de tinte dejaba zigzags donde la proyección de textura da la vuelta
  nail: { color: '#efcfc4', roughness: .22, clearcoat: 1, bump: .1 },
  bone: { color: '#dccfb0', roughness: .6, clearcoat: .05, bump: .45 },
  cartilage: { color: '#c9b4aa', roughness: .4, clearcoat: .5, bump: .3 },
  tendon: { color: '#b3a07f', roughness: .42, sheen: .5, sheenColor: '#efe4cc', bump: .6 },
  plastic: { color: '#b9c0c8', roughness: .55, clearcoat: .25, clearcoatRoughness: .4 },
  plasticDark: { color: '#2a313c', roughness: .38, clearcoat: .4 },
  plasticTint: { color: '#38bdf8', roughness: .45, clearcoat: .2, clearcoatRoughness: .5 },
  clampYellow: { color: '#f2c230', roughness: .35, clearcoat: .5 },
  rubber: { color: '#1d232b', roughness: .7 },
  metal: { color: '#7d848d', metalness: .9, roughness: .38 },
  glass: { color: '#eaf6ff', roughness: .06, transmission: 1, thickness: .15, ior: 1.45 },
  bagPlastic: { color: '#f4fbff', roughness: .12, transmission: .92, thickness: .1, ior: 1.4 },
  fluid: { color: '#cfeeff', roughness: .05, transmission: .85, thickness: .6, ior: 1.33 },
  tube: { color: '#f2fbff', roughness: .1, transmission: .8, thickness: .05, ior: 1.4 }
};
export function realMat(kind, over = {}) {
  const p = { ...(PRESETS[kind] || PRESETS.plastic), ...over }; const bump = p.bump, tint = p.tint; delete p.bump; delete p.tint;
  if (over.color && tint) { p.color = over.color; }
  if (p.sheenColor) p.sheenColor = new THREE.Color(p.sheenColor); p.color = new THREE.Color(p.color);
  const m = new THREE.MeshPhysicalMaterial(p);
  if (bump) { m.bumpMap = noiseTex(); m.bumpScale = bump; }
  if (tint && !over.color) m.map = tintTex(...tint);
  return m;
}
const xrayItems = []; let xrayOn = false;
export const xray = { get on() { return xrayOn; }, k: 0 };
export function realMesh(geo, kind, o = {}) {
  const m = new THREE.Mesh(geo, kind.isMaterial ? kind : realMat(kind, o.opts)); m.castShadow = m.receiveShadow = o.shadow !== false;
  if (o.ghost !== false) xrayItems.push({ real: m, holoParts: [], ghost: o.ghost ?? .12, shadow: o.shadow !== false }); return m;
}
export function holoMesh(geo, color, o = {}) {
  const g = new THREE.Group();
  if (!o.real && o.solid !== false) { const sc = new THREE.Color(color).multiplyScalar(.16); const back = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: sc, roughness: .55, metalness: .1, transparent: true, opacity: o.solidOpacity ?? .35, depthWrite: false })); back.renderOrder = -1; g.add(back); }
  let real = null;
  if (o.real) { real = new THREE.Mesh(geo, o.real.isMaterial ? o.real : realMat(o.real, o.realOpts)); real.castShadow = real.receiveShadow = o.shadow !== false; }
  const mesh = new THREE.Mesh(geo, holoMat(color, o)); g.add(mesh);
  if (o.edges !== false) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo, o.edgeAngle ?? 28), lineMat(color, o.edgeOpacity ?? .35)); g.add(e); g.userData.edges = e; }
  if (o.wire) { const w = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: o.wire, blending: THREE.AdditiveBlending, depthWrite: false })); g.add(w); }
  g.userData.mat = mesh.material; g.userData.mesh = mesh;
  if (real) { let holoParts = [...g.children]; if (o.noHolo) { holoParts.forEach((h) => g.remove(h)); holoParts = []; } g.add(real); g.userData.real = real; xrayItems.push({ real, holoParts, ghost: o.ghost ?? .1, shadow: o.shadow !== false }); holoParts.forEach((h) => (h.visible = xrayOn)); }
  return g;
}
// Rayos X de piel con una sola capa: primero solo profundidad y luego la piel, así no se ve la maraña de superficies internas del modelo.
// g: grupo de holoMesh (con noHolo); onFrame: ctx.onFrame de la demo. Los huesos y músculos (dibujados antes) siguen viéndose.
export function xrayShell(g, onFrame, o = {}) {
  const real = g.userData.real, pre = new THREE.Mesh(real.geometry, new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, side: real.material.side, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 }));
  pre.renderOrder = 5; real.renderOrder = 6; g.add(pre);
  // contorno tenue sobre esa misma capa: la silueta del cuerpo se lee sobre el fondo oscuro
  const rim = new THREE.Mesh(real.geometry, holoMat(o.color ?? '#ffc3a0', { opacity: .004, rim: o.rim ?? .42, power: 2.4, scan: 0, intensity: .7 })); rim.renderOrder = 7; g.add(rim);
  onFrame(() => { pre.visible = rim.visible = xray.k > .05; rim.material.uniforms.uRim.value = (o.rim ?? .42) * xray.k; rim.material.uniforms.uOpacity.value = .004 * xray.k; }); return g;
}
// Rostro: labios, cejas, párpados y fosas nasales como tinte suave sobre la piel real (sin geometría nueva). cen/sc: los de loadPack('body').
export function faceTint(mat, cen, sc, dbg = 0) {
  const prev = mat.onBeforeCompile, pk = mat.customProgramCacheKey, NL = String.fromCharCode(10);
  mat.onBeforeCompile = (sh, r) => { prev?.(sh, r);
    sh.uniforms.uFC = { value: new THREE.Vector4(cen[0], cen[1], cen[2], sc) };
    sh.vertexShader = 'varying vec3 vFm;' + NL + 'uniform vec4 uFC;' + NL + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + NL + ' vFm = vec3(position.x / uFC.w + uFC.x, -position.z / uFC.w + uFC.y, position.y / uFC.w + uFC.z);');
    sh.fragmentShader = 'varying vec3 vFm;' + NL + 'float ell(vec2 p, vec2 r) { return 1.0 - smoothstep(0.55, 1.0, length(p / r)); }' + NL + 'float hN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 h = vec4(0.0, 1.0, 57.0, 58.0) + dot(i, vec3(1.0, 57.0, 113.0)); vec4 a = fract(sin(h) * 43758.5453), b = fract(sin(h + 113.0) * 43758.5453); vec4 m = mix(a, b, f.z); return mix(mix(m.x, m.y, f.x), mix(m.z, m.w, f.x), f.y); }' + NL + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>' + NL + `
      { vec3 m = vFm; float fr = 1.0 - smoothstep(-175.0, -150.0, m.y); fr *= step(1440.0, m.z) * (1.0 - step(1700.0, m.z)); float ax = abs(m.x);
        float lips = ell(vec2(m.x, m.z - 1472.0), vec2(25.0, 9.5)) * fr;
        float brow = ell(vec2(ax - 33.0, m.z - 1542.0), vec2(21.0, 4.5)) * fr;
        float lid = ell(vec2(ax - 32.0, m.z - 1524.0 - 3.0 * (ax - 32.0) * (ax - 32.0) / 225.0), vec2(16.0, 1.9)) * fr; /* línea de pestañas: ojo cerrado */
        float nos = ell(vec2(ax - 8.0, m.z - 1489.0), vec2(4.5, 2.6)) * fr;
        float head = smoothstep(1410.0, 1450.0, m.z);
        // tono desigual, como piel real: manchas amplias y grano fino; mejillas, nariz y orejas más rosadas
        diffuseColor.rgb *= 0.955 + 0.06 * hN(m / 22.0) + 0.03 * hN(m / 4.0);
        float warm = max(max(ell(vec2(ax - 40.0, m.z - 1508.0), vec2(30.0, 24.0)), ell(vec2(m.x, m.z - 1497.0), vec2(17.0, 14.0))) * fr, smoothstep(62.0, 72.0, ax) * head * (1.0 - step(1560.0, m.z)));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.06, 0.84, 0.82), warm * 0.55);
        float beard = (1.0 - smoothstep(-175.0, -150.0, m.y)) * head * (1.0 - smoothstep(1476.0, 1496.0, m.z)) * step(1430.0, m.z) * (1.0 - ell(vec2(m.x, m.z - 1472.0), vec2(29.0, 13.0)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.15, 0.13), beard * smoothstep(0.35, 0.85, hN(m / 1.6)) * 0.3);
        // cabello corto: línea de nacimiento irregular y mechones
        float hy = m.y, hl = hy < -165.0 ? 1600.0 : hy < -110.0 ? 1600.0 - (hy + 165.0) / 55.0 * 45.0 : hy < -55.0 ? 1555.0 : 1555.0 - min(1.0, (hy + 55.0) / 55.0) * 65.0;
        float hair = smoothstep(-5.0, 7.0, m.z - hl + (hN(m / 6.0) - 0.5) * 9.0 + (hN(m / 2.0) - 0.5) * 5.0) * head;
        float strand = hN(vec3(m.x / 1.3, m.y / 5.0, m.z / 2.2));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.030, 0.018, 0.012), vec3(0.150, 0.092, 0.055), strand), hair * 0.95);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.46, 0.17, 0.17), lips * 0.85);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.08, 0.05), brow * (0.55 + 0.35 * hN(vec3(m.x / 1.2, m.y / 4.0, m.z / 1.6))));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.09, 0.06), lid * 0.75);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.24, 0.07, 0.07), ell(vec2(m.x, m.z - 1472.0), vec2(22.0, 1.5)) * fr * 0.75); // entre los labios
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.10, 0.08), nos * 0.25);
        ${dbg > 2 ? 'float zl = step(mod(m.z, 20.0), 1.4); float zr = step(mod(m.z, 100.0), 2.2); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.0), zl * fr); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.0, 0.0), zr * fr); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.0, 0.4, 1.0), step(abs(m.x - 32.0), 1.2) * fr); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.0, 1.0, 0.0), step(abs(m.x), 1.2) * fr);' : ''}
        ${dbg > 1 ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.0, 1.0, 0.0), lips); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.0, 0.0), brow); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.0, 0.3, 1.0), lid); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 1.0, 0.0), nos);' : ''} }`);
  };
  mat.customProgramCacheKey = () => (pk ? pk.call(mat) : '') + 'face' + dbg; mat.needsUpdate = true; return mat;
}
// Manga de tela ajustada a la piel real: anillos del contorno de la piel a lo largo de un eje, con holgura y dobladillo.
// geo: geometría de la piel; p0: punto del eje; dir: dirección del eje (hacia donde sigue la manga);
// from/to: tramo a cubrir sobre el eje; extra: cuánto se prolonga después de «to» (tapa cortes del modelo).
// Almohada: planta rectangular redondeada, centro abultado, bordes delgados con costura y hueco donde apoya la cabeza.
// Mide 2×2×2 en unidades locales (como una esfera de radio 1), así se escala igual que antes.
export function pillowGeo(dent = .28) {
  const g = new THREE.SphereGeometry(1, 72, 36), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const rx = Math.sign(x) * Math.abs(x) ** .42, rz = Math.sign(z) * Math.abs(z) ** .42;
    const puff = Math.pow(Math.max(0, 1 - rx * rx), .55) * Math.pow(Math.max(0, 1 - rz * rz), .55);
    let yy = y * (.16 + .84 * puff);
    if (y > 0) yy -= dent * puff * Math.exp(-(rx * rx) / .16 - (rz * rz) / .22) * y;
    yy += .025 * Math.sin(rx * 9 + rz * 3) * Math.sin(rz * 7) * puff * Math.sign(y); // arrugas suaves de la tela
    p.setXYZ(i, rx, yy, rz); }
  g.computeVertexNormals(); return g;
}
// Disuelve (con trama) un material según su posición en el mundo: los vasos recortados no atraviesan el piso ni terminan en un corte plano ni en puntas rasgadas.
//   opts.below = [y0, y1]: opaco por encima de y0, desaparece en y1 (< y0).  opts.above = [y0, y1]: opaco por debajo de y0, desaparece en y1 (> y0).
//   opts.far = [cx, cy, cz, r0, r1]: opaco dentro de r0 del centro, desaparece a r1.
export function fadeBy(mat, opts) {
  const NL = String.fromCharCode(10), f = (n) => Number(n).toFixed(3), parts = [];
  if (opts.below) parts.push(`smoothstep(${f(opts.below[1])}, ${f(opts.below[0])}, vFw.y)`);
  if (opts.above) parts.push(`1.0 - smoothstep(${f(opts.above[0])}, ${f(opts.above[1])}, vFw.y)`);
  if (opts.xlow) parts.push(`smoothstep(${f(opts.xlow[1])}, ${f(opts.xlow[0])}, vFw.x)`);
  if (opts.far) parts.push(`1.0 - smoothstep(${f(opts.far[3])}, ${f(opts.far[4])}, distance(vFw, vec3(${f(opts.far[0])}, ${f(opts.far[1])}, ${f(opts.far[2])})))`);
  const expr = parts.length ? parts.map((p) => `(${p})`).join(' * ') : '1.0';
  if (opts.alpha) { mat.userData.keepT = true; mat.transparent = true; mat.depthWrite = false; } // desvanecido real (alfa), sin trama
  mat.onBeforeCompile = (sh) => { sh.vertexShader = 'varying vec3 vFw;' + NL + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + NL + ' vFw = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = 'varying vec3 vFw;' + NL + (opts.alpha ? sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>' + NL + ` gl_FragColor.a *= ${expr}; if (gl_FragColor.a < 0.02) discard;`) : sh.fragmentShader.replace('void main() {', 'void main() {' + NL + ' float fh = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));' + NL + ` if (fh > ${expr}) discard;`)); };
  mat.customProgramCacheKey = () => 'fade' + JSON.stringify(opts) + (opts.alpha ? 'a' : ''); mat.needsUpdate = true; return mat; }
export const fadeBelow = (mat, y0, y1) => fadeBy(mat, { below: [y0, y1] });
export const pillowMat = () => new THREE.MeshPhysicalMaterial({ color: '#b9c4ce', roughness: .9, sheen: .4, sheenRoughness: .7, sheenColor: new THREE.Color('#e8eef3') });
export function fitSleeve(geo, p0, dir, from, to, o = {}) {
  const d = dir.clone().normalize(), e1 = new THREE.Vector3(1, 0, 0); if (Math.abs(d.x) > .9) e1.set(0, 1, 0); e1.addScaledVector(d, -e1.dot(d)).normalize(); const e2 = d.clone().cross(e1);
  const pa = geo.attributes.position, v = new THREE.Vector3(), N = o.segments ?? 72, steps = o.steps ?? 10, grow = o.grow ?? .02, slab = o.slab ?? (to - from) / steps;
  const rings = [];
  for (let s = 0; s <= steps; s++) {
    const h = from + (to - from) * s / steps, r = new Float32Array(N), cen = new THREE.Vector3(); let n = 0;
    for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i).sub(p0); const t = v.dot(d); if (Math.abs(t - h) > slab) continue; if (o.keep && !o.keep(v.clone().add(p0))) continue; cen.add(v.addScaledVector(d, -t)); n++; }
    if (n) cen.multiplyScalar(1 / n);
    for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i).sub(p0); const t = v.dot(d); if (Math.abs(t - h) > slab) continue; if (o.keep && !o.keep(v.clone().add(p0))) continue; v.addScaledVector(d, -t).sub(cen); const a = Math.atan2(v.dot(e2), v.dot(e1)); const b = ((Math.round(a / (Math.PI * 2) * N) % N) + N) % N; r[b] = Math.max(r[b], v.length()); }
    for (let k = 0; k < 3; k++) for (let i = 0; i < N; i++) if (!r[i]) { let a = 1; while (!r[(i + a) % N] && a < N) a++; r[i] = r[(i + a) % N]; }
    for (let k = 0; k < 4; k++) { const cp = r.slice(); for (let i = 0; i < N; i++) r[i] = Math.max(cp[i], (cp[(i + N - 1) % N] + 2 * cp[i] + cp[(i + 1) % N]) / 4); }
    rings.push({ h, r, cen: cen.clone() });
  }
  // holgura uniforme y anillos monótonos (la tela no se mete en los huecos)
  for (let s = 1; s < rings.length; s++) for (let i = 0; i < N; i++) rings[s].r[i] = Math.max(rings[s].r[i], rings[s - 1].r[i] * .97);
  if (o.extra) { const L2 = rings[rings.length - 1]; for (let k = 1; k <= 3; k++) rings.push({ h: to + o.extra * k / 3, r: L2.r.map((x) => x * (1 + .02 * k)), cen: L2.cen.clone() }); }
  const pt = (rg, i, add) => { const a = i / N * Math.PI * 2, rr = rg.r[i] + grow + add; return p0.clone().addScaledVector(d, rg.h).add(rg.cen).addScaledVector(e1, Math.cos(a) * rr).addScaledVector(e2, Math.sin(a) * rr); };
  const pos = [], idx = [], uv = [];
  rings.forEach((rg, s) => { for (let i = 0; i <= N; i++) { const q = pt(rg, i % N, 0); pos.push(q.x, q.y, q.z); uv.push(i / N, s / (rings.length - 1)); } });
  for (let s = 0; s < rings.length - 1; s++) for (let i = 0; i < N; i++) { const a = s * (N + 1) + i, b = a + 1, c2 = a + N + 1, e = c2 + 1; idx.push(a, b, c2, b, e, c2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const mat = o.material || new THREE.MeshPhysicalMaterial({ color: o.color ?? '#7f9cbc', roughness: .9, sheen: .5, sheenColor: new THREE.Color('#dfe9f5'), side: THREE.DoubleSide });
  const grp = new THREE.Group(), shell = new THREE.Mesh(g, mat); shell.castShadow = shell.receiveShadow = true; grp.add(shell);
  // dobladillo: borde enrollado en la abertura
  const hemR = o.hem ?? grow * 1.2, hemPts = []; for (let i = 0; i < N; i++) hemPts.push(pt(rings[0], i, hemR * .4));
  const hem = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hemPts, true), N * 2, hemR, 10, true), mat); hem.castShadow = true; grp.add(hem);
  return grp;
}
// Costura entre dos piezas de piel: pares de vértices que coinciden en reposo, para promediar sus normales
// después de cada deformación (así no se ve una línea en la unión).
// Suelda el borde de dos piezas de malla simplificadas por separado: cada vértice del borde de B se mueve
// al vértice del borde de A más cercano (si está a menos de maxDist). Así no queda abertura en la unión.
export function weldBorders(ga, gb, maxDist) {
  const border = (g) => { const ix = g.index.array, cnt = new Map(), k = (a, b) => (a < b ? a * 4294967 + b : b * 4294967 + a);
    for (let f = 0; f < ix.length; f += 3) for (const [a, b] of [[ix[f], ix[f + 1]], [ix[f + 1], ix[f + 2]], [ix[f + 2], ix[f]]]) cnt.set(k(a, b), (cnt.get(k(a, b)) || 0) + 1);
    const set = new Set(); for (let f = 0; f < ix.length; f += 3) for (const [a, b] of [[ix[f], ix[f + 1]], [ix[f + 1], ix[f + 2]], [ix[f + 2], ix[f]]]) if (cnt.get(k(a, b)) === 1) { set.add(a); set.add(b); } return [...set]; };
  const pa = ga.attributes.position, pb = gb.attributes.position, A = border(ga), B = border(gb), m2 = maxDist * maxDist; let n = 0;
  for (const j of B) { let best = -1, bd = m2; for (const i of A) { const d = (pa.getX(i) - pb.getX(j)) ** 2 + (pa.getY(i) - pb.getY(j)) ** 2 + (pa.getZ(i) - pb.getZ(j)) ** 2; if (d < bd) { bd = d; best = i; } }
    if (best >= 0) { pb.setXYZ(j, pa.getX(best), pa.getY(best), pa.getZ(best)); n++; } }
  pb.needsUpdate = true; gb.computeVertexNormals(); return n;
}
// Subdivide una malla indexada una vez: cada arista recibe un vértice nuevo (regla de Loop: 3/8 de los extremos + 1/8 de los vértices opuestos;
// en bordes o aristas no regulares, el punto medio). Los vértices originales no se mueven, así las uniones entre piezas siguen coincidiendo.
export function subdivideSmooth(geo) {
  const P = geo.attributes.position, UV = geo.attributes.uv, idx = geo.index.array, nv = P.count, edges = new Map(); // clave: a*nv+b (a<b) → índice del vértice nuevo / caras
  const key = (a, b) => (a < b ? a * nv + b : b * nv + a), opp = new Map();
  for (let f = 0; f < idx.length; f += 3) for (let k = 0; k < 3; k++) { const a = idx[f + k], b = idx[f + (k + 1) % 3], c = idx[f + (k + 2) % 3], e = key(a, b); const l = opp.get(e); if (l) l.push(c); else opp.set(e, [c]); }
  const pos = Array.from(P.array), uv = UV ? Array.from(UV.array) : null; let n = nv;
  const mid = (a, b) => { const e = key(a, b); let v = edges.get(e); if (v !== undefined) return v; v = n++; edges.set(e, v); const o = opp.get(e), reg = o && o.length === 2;
    for (let c = 0; c < 3; c++) pos.push(reg ? .375 * (P.array[a * 3 + c] + P.array[b * 3 + c]) + .125 * (P.array[o[0] * 3 + c] + P.array[o[1] * 3 + c]) : .5 * (P.array[a * 3 + c] + P.array[b * 3 + c]));
    if (uv) for (let c = 0; c < 2; c++) uv.push(.5 * (UV.array[a * 2 + c] + UV.array[b * 2 + c])); return v; };
  const out = new Uint32Array(idx.length * 4);
  for (let f = 0, o = 0; f < idx.length; f += 3) { const a = idx[f], b = idx[f + 1], c = idx[f + 2], ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
    out.set([a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca], o); o += 12; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(out, 1)); g.computeVertexNormals(); weldNormals(g); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}
// Suavizado de Taubin (alisa facetas sin encoger la pieza): los vértices coincidentes se mueven juntos y los bordes abiertos quedan fijos.
export function taubinSmooth(geo, passes = 8) {
  const p = geo.attributes.position, ix = geo.index.array, n = p.count, id = new Int32Array(n), m = new Map();
  for (let i = 0; i < n; i++) { const k = Math.round(p.getX(i) * 1e4) + ',' + Math.round(p.getY(i) * 1e4) + ',' + Math.round(p.getZ(i) * 1e4); if (!m.has(k)) m.set(k, i); id[i] = m.get(k); }
  const nb = Array.from({ length: n }, () => new Set()), edges = new Map();
  for (let f = 0; f < ix.length; f += 3) for (let k = 0; k < 3; k++) { const a = id[ix[f + k]], b = id[ix[f + (k + 1) % 3]]; if (a === b) continue; nb[a].add(b); nb[b].add(a); const e = a < b ? a * n + b : b * n + a; edges.set(e, (edges.get(e) || 0) + 1); }
  const fixed = new Uint8Array(n); for (const [e, c] of edges) if (c === 1) { fixed[Math.floor(e / n)] = 1; fixed[e % n] = 1; }
  let P = Float64Array.from(p.array);
  for (let it = 0; it < passes * 2; it++) { const w = it % 2 ? -.53 : .5, Q = P.slice(); for (let i = 0; i < n; i++) { if (id[i] !== i || fixed[i] || !nb[i].size) continue; for (let c = 0; c < 3; c++) { let s = 0; for (const j of nb[i]) s += P[j * 3 + c]; Q[i * 3 + c] += w * (s / nb[i].size - P[i * 3 + c]); } } P = Q; }
  for (let i = 0; i < n; i++) p.setXYZ(i, P[id[i] * 3], P[id[i] * 3 + 1], P[id[i] * 3 + 2]);
  p.needsUpdate = true; geo.computeVertexNormals(); weldNormals(geo); geo.computeBoundingBox(); geo.computeBoundingSphere(); return geo;
}
// Promedia las normales de los vértices coincidentes (costuras de la textura) para que no se marquen con la luz.
function weldNormals(g) {
  const p = g.attributes.position, nr = g.attributes.normal, grp = new Map();
  for (let i = 0; i < p.count; i++) { const k = Math.round(p.getX(i) * 1e4) + ',' + Math.round(p.getY(i) * 1e4) + ',' + Math.round(p.getZ(i) * 1e4); const l = grp.get(k); if (l) l.push(i); else grp.set(k, [i]); }
  for (const l of grp.values()) if (l.length > 1) { let x = 0, y = 0, z = 0; for (const i of l) { x += nr.getX(i); y += nr.getY(i); z += nr.getZ(i); } const m = Math.hypot(x, y, z) || 1; for (const i of l) nr.setXYZ(i, x / m, y / m, z / m); }
}
// Recorta un material en una franja de la altura de reposo (atributo aBy): descarta fragmentos con lo < aBy < hi. Se encadena con un onBeforeCompile existente.
export function addBandCut(m, lo, hi) {
  const prev = m.onBeforeCompile, pk = m.customProgramCacheKey, NL = String.fromCharCode(10);
  m.onBeforeCompile = (sh, r) => { prev?.(sh, r); if (!sh.vertexShader.includes('attribute float aBy;')) sh.vertexShader = 'attribute float aBy;' + NL + 'varying float vBy;' + NL + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + NL + 'vBy = aBy;');
    if (!sh.fragmentShader.includes('varying float vBy;')) sh.fragmentShader = 'varying float vBy;' + NL + sh.fragmentShader;
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'void main() {' + NL + ` if (vBy > ${lo.toFixed(4)} && vBy < ${hi.toFixed(4)}) discard;`); };
  m.customProgramCacheKey = () => (pk ? pk.call(m) : '') + `band${lo.toFixed(3)}_${hi.toFixed(3)}`; m.needsUpdate = true;
}
// Manga de piel continua sobre una unión de mallas (la rodilla): corta el contorno real por planos horizontales entre yc ± half y teje una
// sola superficie. En el centro se suaviza (borra grietas y dientes); en los extremos sigue la piel original.
export function skinSleeve(geos, yc, half, cut, { na = 180, ny = 80, soft = .11, split = true } = {}) {
  const raw = [];
  const tris = [];
  for (const [gi, g] of geos.entries()) { const p = g.attributes.position, ix = g.index.array; for (let f = 0; f < ix.length; f += 3) { const t = [ix[f], ix[f + 1], ix[f + 2]].map((i) => [p.getX(i), p.getY(i), p.getZ(i)]);
    if (Math.max(t[0][1], t[1][1], t[2][1]) >= yc - half && Math.min(t[0][1], t[1][1], t[2][1]) <= yc + half) tris.push((t.gi = gi, t)); } }
  const ys = Array.from({ length: ny }, (_, k) => yc - half + 2 * half * k / (ny - 1));
  const segs = ys.map((y) => { const out = []; for (const t of tris) { if (split && ((t.gi === 0 && y < yc - .04) || (t.gi === 1 && y > yc + .04))) continue; /* arriba manda la malla del muslo, abajo la de la pierna */ const q = []; for (let e = 0; e < 3; e++) { const a = t[e], b = t[(e + 1) % 3]; if ((a[1] - y) * (b[1] - y) < 0) { const s = (y - a[1]) / (b[1] - a[1]); q.push([a[0] + (b[0] - a[0]) * s, a[2] + (b[2] - a[2]) * s]); } } if (q.length === 2) out.push(q); } return out; });
  let C = segs.map((S) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const s of S) for (const [x, z] of s) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return S.length ? [(x0 + x1) / 2, (z0 + z1) / 2] : null; });
  C = C.map((c, k) => c || C[k - 1] || C.find(Boolean));
  for (let it = 0; it < 12; it++) C = C.map((c, k) => { const a = C[Math.max(0, k - 1)], b = C[Math.min(ny - 1, k + 1)]; return [(a[0] + 2 * c[0] + b[0]) / 4, (a[1] + 2 * c[1] + b[1]) / 4]; });
  const R = segs.map((S, k) => { const [cx, cz] = C[k]; const r = Array.from({ length: na }, (_, j) => { const th = j / na * Math.PI * 2, dx = Math.cos(th), dz = Math.sin(th); let best = 0;
      for (const [a, b] of S) { const ex = b[0] - a[0], ez = b[1] - a[1], den = dx * ez - dz * ex; if (Math.abs(den) < 1e-12) continue; const ax = a[0] - cx, az = a[1] - cz, t = (ax * ez - az * ex) / den, u = (ax * dz - az * dx) / den; if (u >= -1e-4 && u <= 1.0001 && t > best) best = t; } return best; });
    const ok = r.map((v, j) => [v, j]).filter(([v]) => v > 0);
    const full = r.map((v, j) => { if (v > 0 || !ok.length) return v; let lo = 1, hi = 1; while (!(r[(j - lo + na) % na] > 0)) lo++; while (!(r[(j + hi) % na] > 0)) hi++; return (r[(j - lo + na) % na] * hi + r[(j + hi) % na] * lo) / (lo + hi); });
    raw[k] = full; return full.map((_, j) => { const w = []; for (let d = -3; d <= 3; d++) w.push(full[(j + d + na) % na]); return w.sort((a, b) => a - b)[3]; }); });
  let Sm = R; for (let it = 0; it < 24; it++) Sm = Sm.map((r, k) => r.map((v, j) => (4 * v + Sm[Math.max(0, k - 1)][j] + Sm[Math.min(ny - 1, k + 1)][j] + r[(j + 1) % na] + r[(j - 1 + na) % na]) / 8));
  let Lt = R; for (let it = 0; it < 3; it++) Lt = Lt.map((r) => r.map((v, j) => (r[(j - 1 + na) % na] + 2 * v + r[(j + 1) % na]) / 4));
  const pos = [], ix = [];
  ys.forEach((y, k) => { const d = Math.abs(y - yc), mid = 1 - smooth(soft * .5, soft, d), ends = smooth(soft, cut - .015, d), off = .0007; // holgura constante: si el borde se hunde, su inclinación se ve como una raya
    for (let j = 0; j < na; j++) { const th = j / na * Math.PI * 2, base = Lt[k][j] + (raw[k][j] - Lt[k][j]) * ends, r = base + (Sm[k][j] - base) * mid + off; pos.push(C[k][0] + Math.cos(th) * r, y, C[k][1] + Math.sin(th) * r); } });
  for (let k = 0; k < ny - 1; k++) for (let j = 0; j < na; j++) { const a = k * na + j, b = k * na + (j + 1) % na; ix.push(a, a + na, b, b, a + na, b + na); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}
// Fundido con trama entre dos mallas que se solapan (muslo/pierna): en la zona yc ± half cada píxel lo pinta solo una de las dos (según un ruido y la altura de
// reposo aBy), así no hay rendijas ni lucha de profundidad y los bordes irregulares de las mallas quedan ocultos. keepAbove = true para la malla de arriba.
export function addDitherBlend(m, yc, half, keepAbove) {
  const prev = m.onBeforeCompile, pk = m.customProgramCacheKey, NL = String.fromCharCode(10);
  m.onBeforeCompile = (sh, r) => { prev?.(sh, r); if (!sh.vertexShader.includes('attribute float aBy;')) sh.vertexShader = 'attribute float aBy;' + NL + 'varying float vBy;' + NL + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + NL + 'vBy = aBy;');
    if (!sh.fragmentShader.includes('varying float vBy;')) sh.fragmentShader = 'varying float vBy;' + NL + sh.fragmentShader;
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'void main() {' + NL + ' float dn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));' + NL + ` float dt = smoothstep(${(yc - half).toFixed(4)}, ${(yc + half).toFixed(4)}, vBy);` + NL + (keepAbove ? ' if (dn >= dt) discard;' : ' if (dn < dt) discard;')); };
  m.customProgramCacheKey = () => (pk ? pk.call(m) : '') + `dith${yc.toFixed(3)}_${half.toFixed(3)}_${keepAbove ? 1 : 0}`; m.needsUpdate = true;
}
// Las caras traseras de un material (lo que se ve por una rendija) se pintan de un tono oscuro de carne: la grieta se lee como un pliegue de la piel y no como un hueco claro.
export function addBackfaceTint(m, hex, k = .8) {
  const prev = m.onBeforeCompile, pk = m.customProgramCacheKey, c = new THREE.Color(hex), NL = String.fromCharCode(10);
  m.onBeforeCompile = (sh, r) => { prev?.(sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>' + NL + ` if (!gl_FrontFacing) gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)}), ${k.toFixed(2)});`); };
  m.customProgramCacheKey = () => (pk ? pk.call(m) : '') + 'backtint' + hex; m.needsUpdate = true;
}
// Quita las tapas planas internas de una malla (p. ej. la unión de las dos piezas de la aorta): busca la altura con más triángulos horizontales
// (más de minFaces, y que no sea un extremo de la malla) y los elimina.
export function removeInternalCaps(geo, minFaces = 80) {
  const p = geo.attributes.position, ix = geo.index.array, bins = new Map(); geo.computeBoundingBox(); const y0 = geo.boundingBox.min.y, y1 = geo.boundingBox.max.y, H = Math.max(1e-6, y1 - y0), flat = [];
  for (let f = 0; f < ix.length; f += 3) { const a = ix[f], b = ix[f + 1], c = ix[f + 2], ux = p.getX(b) - p.getX(a), uy = p.getY(b) - p.getY(a), uz = p.getZ(b) - p.getZ(a), vx = p.getX(c) - p.getX(a), vy = p.getY(c) - p.getY(a), vz = p.getZ(c) - p.getZ(a), nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, L = Math.hypot(nx, ny, nz) || 1;
    if (Math.abs(ny / L) > .97) { const y = (p.getY(a) + p.getY(b) + p.getY(c)) / 3, k = Math.round((y - y0) / H * 200); bins.set(k, (bins.get(k) || 0) + 1); flat.push([f, k]); } }
  let best = -1, bc = 0; for (const [k, c] of bins) { const cc = c + (bins.get(k - 1) || 0) + (bins.get(k + 1) || 0); if (k > 4 && k < 196 && cc > bc) { bc = cc; best = k; } }
  if (best < 0 || bc < minFaces) return geo; const drop = new Set(flat.filter(([, k]) => Math.abs(k - best) <= 1).map(([f]) => f)), keep = []; for (let f = 0; f < ix.length; f += 3) if (!drop.has(f)) keep.push(ix[f], ix[f + 1], ix[f + 2]);
  geo.setIndex(keep); geo.computeVertexNormals(); return geo;
}
// Une las piezas encimadas de un vaso (la aorta): recorta la franja yc ± half y teje en cada rama un tubo continuo, todo en la misma geometría.
// branch(x, z) dice a qué rama pertenece cada triángulo en la zona (0, 1, ...).
export function bridgeSeam(geo, yc, branches, branch, half = .17) {
  const p = geo.attributes.position, ix = geo.index.array; geo.computeVertexNormals();
  const names = Object.keys(geo.attributes), data = names.map((k) => Array.from(geo.attributes[k].array)), size = names.map((k) => geo.attributes[k].itemSize), out = [], made = new Map(); let nv = p.count;
  const cross = (a, b, y) => { const key = (a < b ? a + '_' + b : b + '_' + a) + '_' + y; let v = made.get(key); if (v !== undefined) return v; v = nv++; made.set(key, v); const t = (y - p.getY(a)) / (p.getY(b) - p.getY(a));
    names.forEach((k, j) => { for (let c = 0; c < size[j]; c++) data[j].push(data[j][a * size[j] + c] * (1 - t) + data[j][b * size[j] + c] * t); }); return v; };
  const clip = (tri, y, s) => { const q = []; for (let e = 0; e < 3; e++) { const a = tri[e], b = tri[(e + 1) % 3], ia = (p.getY(a) - y) * s >= 0, ib = (p.getY(b) - y) * s >= 0; if (ia) q.push(a); if (ia !== ib) q.push(cross(a, b, y)); } for (let k = 2; k < q.length; k++) out.push(q[0], q[k - 1], q[k]); };
  const parts = Array.from({ length: branches }, () => []);
  for (let f = 0; f < ix.length; f += 3) { const t = [ix[f], ix[f + 1], ix[f + 2]], ys = t.map((i) => p.getY(i));
    if (Math.max(...ys) <= yc - half || Math.min(...ys) >= yc + half) { out.push(...t); continue; }
    clip(t, yc + half, 1); clip(t, yc - half, -1);
    parts[branch((p.getX(t[0]) + p.getX(t[1]) + p.getX(t[2])) / 3, (p.getZ(t[0]) + p.getZ(t[1]) + p.getZ(t[2])) / 3)].push(...t); }
  for (const part of parts) { if (!part.length) continue; const sub = new THREE.BufferGeometry(); sub.setAttribute('position', p); sub.setIndex(part);
    const sl = skinSleeve([sub], yc, half + .015, half, { na: 96, ny: 48, soft: .12, split: false }), n = sl.attributes.position.count, base = nv; nv += n;
    names.forEach((k, j) => { const src = sl.attributes[k]; for (let i = 0; i < n * size[j]; i++) data[j].push(src ? src.array[i] : 0); }); for (const i of sl.index.array) out.push(base + i); }
  const g = new THREE.BufferGeometry(); names.forEach((k, j) => g.setAttribute(k, new THREE.Float32BufferAttribute(data[j], size[j]))); g.setIndex(out); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}
// Limpieza de vasos recortados: quita trozos sueltos pequeños y guarda en aEdge la distancia de cada vértice al borde abierto (el corte dentado) para disolverlo.
export function cleanCutVessel(geo, minFaces = 120) {
  const p = geo.attributes.position, ix = geo.index.array, n = p.count, id = new Int32Array(n), m = new Map();
  for (let i = 0; i < n; i++) { const k = Math.round(p.getX(i) * 1e4) + ',' + Math.round(p.getY(i) * 1e4) + ',' + Math.round(p.getZ(i) * 1e4); if (!m.has(k)) m.set(k, i); id[i] = m.get(k); }
  const par = Int32Array.from({ length: n }, (_, i) => i), find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
  for (let f = 0; f < ix.length; f += 3) { const a = find(id[ix[f]]); par[find(id[ix[f + 1]])] = a; par[find(id[ix[f + 2]])] = a; }
  const size = new Map(); for (let f = 0; f < ix.length; f += 3) { const r = find(id[ix[f]]); size.set(r, (size.get(r) || 0) + 1); }
  const keep = []; for (let f = 0; f < ix.length; f += 3) if (size.get(find(id[ix[f]])) >= minFaces) keep.push(ix[f], ix[f + 1], ix[f + 2]);
  const edges = new Map(); for (let f = 0; f < keep.length; f += 3) for (let k = 0; k < 3; k++) { const a = id[keep[f + k]], b = id[keep[f + (k + 1) % 3]], key = a < b ? a * n + b : b * n + a; edges.set(key, (edges.get(key) || 0) + 1); }
  const rim = new Set(); for (const [key, c] of edges) if (c === 1) { rim.add(Math.floor(key / n)); rim.add(key % n); }
  const R = [...rim], d = new Float32Array(n).fill(1);
  for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let best = 1; for (const j of R) { const dx = p.getX(j) - x, dy = p.getY(j) - y, dz = p.getZ(j) - z, q = dx * dx + dy * dy + dz * dz; if (q < best) best = q; } d[i] = Math.sqrt(best); }
  geo.setIndex(keep); geo.setAttribute('aEdge', new THREE.BufferAttribute(d, 1)); return geo;
}
// Quita islas flotantes: considera solo lo que se ve (dentro de la esfera de desvanecido y, si hay, detrás del plano de corte)
// y conserva las piezas que siguen unidas al tronco (algún vértice a menos de `core` del centro).
export function pruneFloating(geo, { center = [0, .3, 0], r1 = 2, core = 1, plane = null, minFaces = 40 } = {}) {
  const p = geo.attributes.position, ix = geo.index.array, n = p.count, id = new Int32Array(n), m = new Map(), d = new Float32Array(n), see = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.round(x * 1e4) + ',' + Math.round(y * 1e4) + ',' + Math.round(z * 1e4); if (!m.has(k)) m.set(k, i); id[i] = m.get(k);
    d[i] = Math.hypot(x - center[0], y - center[1], z - center[2]); see[i] = d[i] < r1 && (!plane || plane.normal.x * x + plane.normal.y * y + plane.normal.z * z + plane.constant >= 0) ? 1 : 0; }
  const par = Int32Array.from({ length: n }, (_, i) => i), find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
  const vis = []; for (let f = 0; f < ix.length; f += 3) if (see[ix[f]] || see[ix[f + 1]] || see[ix[f + 2]]) vis.push(f);
  for (const f of vis) { const t = [ix[f], ix[f + 1], ix[f + 2]].filter((i) => see[i]); for (let k = 1; k < t.length; k++) par[find(id[t[k]])] = find(id[t[0]]); }
  const root = (f) => find(id[see[ix[f]] ? ix[f] : see[ix[f + 1]] ? ix[f + 1] : ix[f + 2]]), size = new Map(), near = new Set();
  for (const f of vis) { const r = root(f); size.set(r, (size.get(r) || 0) + 1); if (Math.min(d[ix[f]], d[ix[f + 1]], d[ix[f + 2]]) < core) near.add(r); }
  const keep = []; for (const f of vis) { const r = root(f); if (near.has(r) && size.get(r) >= minFaces) keep.push(ix[f], ix[f + 1], ix[f + 2]); }
  geo.setIndex(keep); return geo;
}
// Vasos como en una pieza de anatomía: se recortan limpios (a una longitud `len` medida a lo largo del vaso desde su tronco, y/o planos), se quitan las islas sueltas y cada
// boca abierta se remata con el borde de la pared y una luz oscura, en vez de disolverse (que dejaba ver el interior como una solapa).
// Devuelve una geometría nueva con colores por vértice (usar material.vertexColors = true).
// Prolonga hacia abajo la raíz del tronco pulmonar para que entre en la pared y no quede una rendija sobre la válvula.
// Punta de una rama pulmonar que el corte a lo largo dejaba aplanada como una lámina: se recorta un poco antes.
export const PULM_ENDS = [{ p: [.76, .76, -1.22], n: [-.22, -.88, -.42], r: .55 }];
export function sinkPulmRoot(geo, drop = .2) {
  const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (x > -.4 && x < 1.1 && z > -.2 && z < 1 && y > .35 && y < 1.2) p.setY(i, y - drop * smooth(1.2, .85, y)); }
  p.needsUpdate = true; geo.computeBoundingBox(); geo.computeBoundingSphere(); return geo;
}
export function cutStumps(geo, { center = [0, .3, 0], from = .8, len = 0, planes = [], ends = [], prune = false, core = 1, openRim = .2 } = {}) {
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const names = ['position', 'normal', 'uv'].filter((k) => geo.attributes[k]), size = names.map((k) => geo.attributes[k].itemSize), data = names.map((k) => Array.from(geo.attributes[k].array));
  const P = data[0], C = new THREE.Vector3(...center); let nv = geo.attributes.position.count, idx = Array.from(geo.index.array);
  if (len) { names.push('geod'); size.push(1); data.push(alongVessel(geo, C, from)); } // cortar a lo largo del vaso deja bocas redondas (una esfera dejaría canales abiertos en las ramas que la rozan)
  const G = len ? data[data.length - 1] : null;
  const surfaces = [...(len ? [(i) => len - G[i]] : []), ...planes.map((pl) => (i) => pl.normal.x * P[i * 3] + pl.normal.y * P[i * 3 + 1] + pl.normal.z * P[i * 3 + 2] + pl.constant),
    ...ends.map(({ p, n, r }) => (i) => { const dx = P[i * 3] - p[0], dy = P[i * 3 + 1] - p[1], dz = P[i * 3 + 2] - p[2]; return dx * dx + dy * dy + dz * dz < r * r ? -(dx * n[0] + dy * n[1] + dz * n[2]) / Math.hypot(...n) : 1; })]; // ends: recorte local de la punta de una rama (solo dentro de la esfera)
  const clip = (sd) => {
    const out = [], made = new Map();
    const cross = (a, b) => { if (a > b) [a, b] = [b, a]; const key = a + '_' + b; let v = made.get(key); if (v !== undefined) return v; v = nv++; made.set(key, v); const da = sd(a), t = da / (da - sd(b)); names.forEach((_, j) => { for (let c = 0; c < size[j]; c++) data[j].push(data[j][a * size[j] + c] * (1 - t) + data[j][b * size[j] + c] * t); }); return v; };
    for (let f = 0; f < idx.length; f += 3) { const tri = [idx[f], idx[f + 1], idx[f + 2]], q = []; for (let e = 0; e < 3; e++) { const a = tri[e], b = tri[(e + 1) % 3], ia = sd(a) >= 0, ib = sd(b) >= 0; if (ia) q.push(a); if (ia !== ib) q.push(cross(a, b)); } for (let k = 2; k < q.length; k++) out.push(q[0], q[k - 1], q[k]); }
    idx = out;
  };
  surfaces.forEach(clip);
  const mk = () => { const g = new THREE.BufferGeometry(); names.forEach((k, j) => { if (k !== 'geod') g.setAttribute(k, new THREE.Float32BufferAttribute(data[j], size[j])); }); g.setIndex(idx); return g; };
  if (prune) idx = Array.from(pruneFloating(mk(), { center, r1: 1e9, core }).index.array);
  const openLoops = () => {
  // bocas abiertas: aristas de un solo triángulo, encadenadas con su sentido
  const id = new Int32Array(nv), m = new Map(); for (let i = 0; i < nv; i++) { const k = Math.round(P[i * 3] * 2e3) + ',' + Math.round(P[i * 3 + 1] * 2e3) + ',' + Math.round(P[i * 3 + 2] * 2e3); if (!m.has(k)) m.set(k, i); id[i] = m.get(k); }
  const half = new Map(); for (let f = 0; f < idx.length; f += 3) for (let k = 0; k < 3; k++) { const a = id[idx[f + k]], b = id[idx[f + (k + 1) % 3]]; if (a !== b) half.set(a + '_' + b, [a, b]); }
  const next = new Map(); for (const [, [a, b]] of half) if (!half.has(b + '_' + a)) { const l = next.get(a); if (l) l.push(b); else next.set(a, [b]); }
  const loops = [];
  const into = new Map(); for (const l of next.values()) for (const b of l) into.set(b, (into.get(b) || 0) + 1);
  const gap = (a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
  for (const first of [...next.keys()].sort((a, b) => (next.get(b).length - (into.get(b) || 0)) - (next.get(a).length - (into.get(a) || 0)))) { // primero los extremos de contornos casi cerrados // un ciclo se separa en cuanto el recorrido vuelve a un vértice ya visitado (bocas que se tocan en un punto)
    while (next.get(first)?.length) { const path = [first]; let v = next.get(first).pop();
      while (v !== undefined) { const k = path.indexOf(v); if (k >= 0) loops.push(path.splice(k)); path.push(v); if (path.length === 1 && !next.get(v)?.length) break; v = next.get(v)?.pop(); }
      if (path.length > 5 && gap(path[0], path[path.length - 1]) < .16) loops.push(path); } // contorno con un hueco pequeño: se cierra
  }
  return { id, half, loops };
  };
  // segunda pasada: cada boca cortada a lo largo se vuelve a cortar con un plano propio, un poco hacia dentro, para que el borde sea plano y sin picos
  if (len) {
    const { id, half, loops } = openLoops(), nbr = new Map(); for (const [, [a, b]] of half) for (const [u, v] of [[a, b], [b, a]]) { const l = nbr.get(u); if (l) l.push(v); else nbr.set(u, [v]); }
    const flat = [];
    for (const loop of loops) {
      if (loop.length < 8 || loop.filter((i) => Math.abs(len - G[i]) < .004).length < loop.length * .5) continue;
      const pts = loop.map((i) => new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])), mid = pts.reduce((a, q) => a.add(q), new THREE.Vector3()).divideScalar(pts.length), rad = pts.reduce((a, q) => a + q.distanceTo(mid), 0) / pts.length;
      if (rad < .12) continue;
      const N = new THREE.Vector3(); pts.forEach((a, k) => N.add(a.clone().sub(mid).cross(pts[(k + 1) % pts.length].clone().sub(mid)))); N.normalize().negate();
      const R = 1.7 * rad + .08, near = new Set(loop.map((i) => id[i])), q = new THREE.Vector3(); let front = [...near];
      while (front.length) { const nf = []; for (const a of front) for (const b of nbr.get(a) || []) if (!near.has(b) && G[b] > len - rad - .12 && q.set(P[b * 3], P[b * 3 + 1], P[b * 3 + 2]).distanceTo(mid) < R) { near.add(b); nf.push(b); } front = nf; }
      const keys = new Set([...near].map((i) => [0, 1, 2].map((c) => Math.round(P[i * 3 + c] * 2e3)).join()));
      flat.push({ keys, mid, N, back: Math.min(.09, .3 * rad) });
    }
    for (const { keys, mid, N, back } of flat) {
      const mine = new Map(), isMine = (i) => { let v = mine.get(i); if (v === undefined) { v = keys.has([0, 1, 2].map((c) => Math.round(P[i * 3 + c] * 2e3)).join()); mine.set(i, v); } return v; };
      const sd = (i) => (isMine(i) ? -((P[i * 3] - mid.x) * N.x + (P[i * 3 + 1] - mid.y) * N.y + (P[i * 3 + 2] - mid.z) * N.z) - back : 1);
      clip(sd); surfaces.push((i) => { const dx = P[i * 3] - mid.x, dy = P[i * 3 + 1] - mid.y, dz = P[i * 3 + 2] - mid.z; return Math.hypot(dx, dy, dz) < .8 ? dx * N.x + dy * N.y + dz * N.z + back : 1; });
    }
    if (prune) idx = Array.from(pruneFloating(mk(), { center, r1: 1e9, core }).index.array);
  }
  const { id, half, loops } = openLoops();
  const col = new Array(nv * 3).fill(1), twins = new Map(); for (let i = 0; i < nv; i++) { const l = twins.get(id[i]); if (l) l.push(i); else twins.set(id[i], [i]); }
  const vert = (p, n, shade, uv) => { names.forEach((k, j) => { const v = k === 'position' ? p.toArray() : k === 'normal' ? n.toArray() : k === 'geod' ? [0] : uv; data[j].push(...v); }); col.push(shade, shade, shade); return nv++; };
  const nb = new Map(); for (const [, [a, b]] of half) for (const [u, v] of [[a, b], [b, a]]) { const l = nb.get(u); if (l) l.push(v); else nb.set(u, [v]); }
  for (const loop of loops) {
      const start = loop[0]; if (loop.length < 3) continue;
      const pts = loop.map((i) => new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])), mid = pts.reduce((a, q) => a.add(q), new THREE.Vector3()).divideScalar(pts.length);
      const rad = pts.reduce((a, q) => a + q.distanceTo(mid), 0) / pts.length;
      const onCut = loop.filter((i) => surfaces.some((sd) => Math.abs(sd(i)) < .004)).length > loop.length * .5;
      if (!onCut && !(mid.distanceTo(C) > 1 && (rad < .22 || (len && mid.distanceTo(C) > 1.1)))) continue; // las uniones con el corazón quedan como están
      const N = new THREE.Vector3(); pts.forEach((a, k) => { const b = pts[(k + 1) % pts.length]; N.add(a.clone().sub(mid).cross(b.clone().sub(mid))); }); N.normalize().negate(); // hacia fuera de la boca
      // boca limpia: el contorno se alisa y se aplana (sin dientes), moviendo con él la pared que lo toca
      if (loop.length > 5) { for (let it = 0, N2 = Math.min(14, loop.length / 3); it < N2; it++) { const cp = pts.map((q) => q.clone()); pts.forEach((q, k) => q.copy(cp[k]).multiplyScalar(2).add(cp[(k + 1) % cp.length]).add(cp[(k + cp.length - 1) % cp.length]).multiplyScalar(.25)); }
        pts.forEach((q) => { const h = q.clone().sub(mid).dot(N); if (Math.abs(h) < 1.2 * rad) q.addScaledVector(N, -h); });
        loop.forEach((i, k) => { for (const j of twins.get(i)) { P[j * 3] = pts[k].x; P[j * 3 + 1] = pts[k].y; P[j * 3 + 2] = pts[k].z; } });
        // la pared vecina que quedó asomando más allá del borde alisado se recoge hasta el plano de la boca
        const seen = new Set(loop.map((i) => id[i])); let front = [...seen];
        for (let r = 0; r < 4; r++) { const nf = []; for (const a of front) for (const b of nb.get(a) || []) if (!seen.has(b)) { seen.add(b); nf.push(b);
          const q = new THREE.Vector3(P[b * 3], P[b * 3 + 1], P[b * 3 + 2]), h = q.clone().sub(mid).dot(N); if (h > 0 && h < rad && q.distanceTo(mid) < 2 * rad) { q.addScaledVector(N, -h - .004); for (const j of twins.get(b)) { P[j * 3] = q.x; P[j * 3 + 1] = q.y; P[j * 3 + 2] = q.z; } } }
          front = nf; } }
      const uv = names.includes('uv') ? [data[names.indexOf('uv')][start * 2], data[names.indexOf('uv')][start * 2 + 1]] : null;
      const ring = (k, depth, shade) => pts.map((q) => vert(q.clone().lerp(mid, k).addScaledVector(N, -depth * rad), N, shade, uv));
      const band = (a, b) => { for (let k = 0; k < pts.length; k++) { const j = (k + 1) % pts.length; idx.push(a[j], a[k], b[k], a[j], b[k], b[j]); } };
      const fan = (a, depth, shade) => { const c0 = vert(mid.clone().addScaledVector(N, -depth * rad), N, shade, uv); for (let k = 0; k < pts.length; k++) idx.push(a[(k + 1) % pts.length], a[k], c0); };
      const edge = ring(0, 0, 1.12);
      if (rad < .035) { fan(edge, -.3, .8); continue; } // ramita: punta cerrada
      const big = rad > openRim && planes.some((pl) => Math.abs(pl.normal.x * mid.x + pl.normal.y * mid.y + pl.normal.z * mid.z + pl.constant) < .02);
      const lip = ring(big ? .09 : .24, -.04, 1.12); band(edge, lip);
      if (big) continue; // la boca grande del corte queda abierta: por ahí se ve la válvula
      const wallIn = ring(.24, -.04, .42), deep = ring(.42, .55, .24); band(wallIn, deep); fan(deep, .75, .14);
  }
  for (let i = col.length / 3; i < nv; i++) col.push(1, 1, 1);
  const g = mk(); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}
// Distancia de cada vértice a lo largo de la superficie desde los que están a menos de `from` del centro (Dijkstra, algo alisada).
function alongVessel(geo, C, from) {
  const p = geo.attributes.position, ix = geo.index.array, n = p.count, id = new Int32Array(n), m = new Map();
  for (let i = 0; i < n; i++) { const k = Math.round(p.getX(i) * 2e3) + ',' + Math.round(p.getY(i) * 2e3) + ',' + Math.round(p.getZ(i) * 2e3); if (!m.has(k)) m.set(k, i); id[i] = m.get(k); }
  const nb = Array.from({ length: n }, () => new Set()); for (let f = 0; f < ix.length; f += 3) for (let k = 0; k < 3; k++) { const a = id[ix[f + k]], b = id[ix[f + (k + 1) % 3]]; if (a !== b) { nb[a].add(b); nb[b].add(a); } }
  const d = new Float64Array(n).fill(1e3), heap = [], v = new THREE.Vector3(), w = new THREE.Vector3(), src = new Uint8Array(n);
  const push = (q, i) => { heap.push([q, i]); let k = heap.length - 1; while (k) { const u = (k - 1) >> 1; if (heap[u][0] <= heap[k][0]) break; [heap[u], heap[k]] = [heap[k], heap[u]]; k = u; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { let s = k; const l = 2 * k + 1, r = l + 1; if (l < heap.length && heap[l][0] < heap[s][0]) s = l; if (r < heap.length && heap[r][0] < heap[s][0]) s = r; if (s === k) break; [heap[s], heap[k]] = [heap[k], heap[s]]; k = s; } } return top; };
  for (let i = 0; i < n; i++) if (id[i] === i && nb[i].size && v.fromBufferAttribute(p, i).distanceTo(C) < from) { d[i] = 0; src[i] = 1; push(0, i); }
  while (heap.length) { const [q, i] = pop(); if (q > d[i]) continue; v.fromBufferAttribute(p, i); for (const j of nb[i]) { const e = q + v.distanceTo(w.fromBufferAttribute(p, j)); if (e < d[j]) { d[j] = e; push(e, j); } } }
  for (let it = 0; it < 12; it++) { const cp = d.slice(); for (let i = 0; i < n; i++) if (id[i] === i && !src[i] && nb[i].size) { let s = 0; for (const j of nb[i]) s += cp[j]; d[i] = (cp[i] + s / nb[i].size) / 2; } }
  return Array.from({ length: n }, (_, i) => d[id[i]]);
}
// Cuádriceps: de la rótula hacia abajo el músculo es tendón. Se tiñe de color tendón (sin brillo de activación) para que no cuelgue como una lengua roja.
export function quadTendon(mat, geo, patY) {
  const p = geo.attributes.position; if (!geo.attributes.aTen) geo.setAttribute('aTen', new THREE.BufferAttribute(Float32Array.from({ length: p.count }, (_, i) => smooth(patY + .3, patY + .08, p.getY(i))), 1));
  const prev = mat.onBeforeCompile, pk = mat.customProgramCacheKey, NL = String.fromCharCode(10), col = new THREE.Color(PRESETS.tendon.color);
  mat.onBeforeCompile = (sh, r) => { prev?.(sh, r); sh.uniforms.uTen = { value: col }; sh.vertexShader = 'attribute float aTen;' + NL + 'varying float vTen;' + NL + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + NL + ' vTen = aTen;');
    sh.fragmentShader = 'uniform vec3 uTen;' + NL + 'varying float vTen;' + NL + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + NL + ' diffuseColor.rgb = mix(diffuseColor.rgb, uTen, vTen); totalEmissiveRadiance *= 1.0 - vTen;'); };
  mat.customProgramCacheKey = () => (pk ? pk.call(mat) : '') + 'qten'; mat.needsUpdate = true; return mat;
}
// Pesos [muslo, pierna, rótula] de un vértice del cuádriceps: arriba como la piel, junto a la rótula se mueve con ella y por debajo se estira hasta la tibia.
export function quadWeights(y, patY, kw) {
  if (y >= patY) { const f = smooth(patY + .7, patY + .1, y); return [(1 - f) * kw, (1 - f) * (1 - kw), f]; }
  const g = smooth(patY - .04, patY - .38, y); return [0, g, 1 - g];
}
export function fadeEdges(mat, width = .14) {
  const prev = mat.onBeforeCompile, pk = mat.customProgramCacheKey, NL = String.fromCharCode(10); mat.userData.keepT = true; mat.transparent = true;
  mat.onBeforeCompile = (sh, r) => { prev?.(sh, r); sh.vertexShader = 'attribute float aEdge;' + NL + 'varying float vEdge;' + NL + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + NL + ' vEdge = aEdge;');
    sh.fragmentShader = 'varying float vEdge;' + NL + sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>' + NL + ` gl_FragColor.a *= smoothstep(0.0, ${width.toFixed(3)}, vEdge); if (gl_FragColor.a < 0.02) discard;`); };
  mat.customProgramCacheKey = () => (pk ? pk.call(mat) : '') + 'edge' + width; mat.needsUpdate = true; return mat;
}
export function seamPairs(ga, gb, eps = 1e-4) {
  const pa = ga.attributes.position, pb = gb.attributes.position, key = (x, y, z) => `${Math.round(x / eps)},${Math.round(y / eps)},${Math.round(z / eps)}`, m = new Map(), A = [], B = [];
  for (let i = 0; i < pa.count; i++) m.set(key(pa.getX(i), pa.getY(i), pa.getZ(i)), i);
  for (let j = 0; j < pb.count; j++) { const i = m.get(key(pb.getX(j), pb.getY(j), pb.getZ(j))); if (i !== undefined) { A.push(i); B.push(j); } }
  return { A, B, ga, gb };
}
export function fixSeam(sp) {
  const na = sp.ga.attributes.normal, nb = sp.gb.attributes.normal; if (!na || !nb) return;
  for (let k = 0; k < sp.A.length; k++) { const i = sp.A[k], j = sp.B[k]; let x = na.getX(i) + nb.getX(j), y = na.getY(i) + nb.getY(j), z = na.getZ(i) + nb.getZ(j); const L = Math.hypot(x, y, z) || 1; x /= L; y /= L; z /= L; na.setXYZ(i, x, y, z); nb.setXYZ(j, x, y, z); }
  na.needsUpdate = nb.needsUpdate = true;
}
export function gridFloor(color = '#2dd4bf', size = 40, y = 0) {
  // piso de estudio: superficie mate oscura con luz central suave y una rejilla técnica muy tenue
  const m = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) } },
    vertexShader: `varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform vec3 uColor;varying vec3 vW;
      float grid(vec2 p,float s){vec2 g=abs(fract(p/s-.5)-.5)/fwidth(p/s);return 1.-min(min(g.x,g.y),1.);}
      void main(){float d=length(vW.xz);float fade=1.-smoothstep(1.5,13.,d);
      vec3 base=mix(vec3(.075,.08,.095),vec3(.028,.03,.038),smoothstep(0.,9.,d));
      float gl=grid(vW.xz,1.)*.05+grid(vW.xz,5.)*.07;
      vec3 c=base+mix(vec3(.5),uColor,.25)*gl;
      gl_FragColor=vec4(c,fade*.92);}`,
    transparent: true, depthWrite: false
  });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(size, size), m); p.rotation.x = -Math.PI / 2; p.position.y = y - .003; p.renderOrder = -2; return p;
}
// Flecha brillante (cilindro + cono) para vectores de fuerza
export function arrow(color) {
  const g = new THREE.Group(); const mat = glowMat(color, .95);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, 1, 12), mat); shaft.position.y = .5;
  const head = new THREE.Mesh(new THREE.ConeGeometry(.075, .2, 16), mat);
  g.add(shaft, head);
  g.set = (from, dir, len) => {
    g.position.copy(from); const L = Math.max(.001, len);
    shaft.scale.y = Math.max(.001, L - .18); shaft.position.y = shaft.scale.y / 2; head.position.y = L - .1;
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()); g.visible = len > .02;
  };
  return g;
}

// ---------- sonido ----------
export const sound = {
  ctx: null, on: false,
  enable(v) { this.on = v; if (v && !this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)(); if (this.ctx && v) this.ctx.resume(); },
  beep(f = 880, d = .09, type = 'sine', g = .06) {
    if (!this.on || !this.ctx) return; const c = this.ctx, o = c.createOscillator(), a = c.createGain();
    o.type = type; o.frequency.value = f; a.gain.setValueAtTime(0, c.currentTime); a.gain.linearRampToValueAtTime(g, c.currentTime + .008);
    a.gain.exponentialRampToValueAtTime(.0001, c.currentTime + d); o.connect(a).connect(c.destination); o.start(); o.stop(c.currentTime + d + .02);
  },
  noise(d = .5, g = .04, freq = 900) {
    if (!this.on || !this.ctx) return; const c = this.ctx, n = c.sampleRate * d, b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0);
    for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; a.gain.value = g;
    s.connect(f).connect(a).connect(c.destination); s.start();
  },
  // golpe grave con caída de tono (ruidos cardiacos)
  thump(f = 55, d = .12, g = .22) {
    if (!this.on || !this.ctx) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), a = c.createGain(), lp = c.createBiquadFilter();
    o.type = 'sine'; o.frequency.setValueAtTime(f * 1.6, t); o.frequency.exponentialRampToValueAtTime(f, t + d * .6); lp.type = 'lowpass'; lp.frequency.value = 180;
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .012); a.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(lp).connect(a).connect(c.destination); o.start(t); o.stop(t + d + .03);
  },
  // aire: ruido filtrado con envolvente suave (respiración)
  breath(d = 1.5, g = .05, freq = 650) {
    if (!this.on || !this.ctx) return; const c = this.ctx, n = Math.floor(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0);
    for (let i = 0; i < n; i++) { const k = i / n; x[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * k) ** 1.5; }
    const s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = .7; a.gain.value = g;
    s.connect(f).connect(a).connect(c.destination); s.start();
  }
};

// ---------- demo ----------
export function createDemo(cfg) {
  const L = {
    back: { es: 'Volver a las demos', en: 'Back to demos' }, sound: { es: 'Sonido', en: 'Sound' }, chapters: { es: 'Capítulos', en: 'Chapters' },
    chapter: { es: 'Capítulo', en: 'Chapter' }, loading: { es: 'Cargando', en: 'Loading' }, hint: { es: 'Arrastra para girar · rueda o pellizco para acercar', en: 'Drag to orbit · scroll or pinch to zoom' },
    other: { es: 'Read in English', en: 'Leer en español' }, prev: { es: 'Capítulo anterior', en: 'Previous chapter' }, next: { es: 'Capítulo siguiente', en: 'Next chapter' },
    pause: { es: 'Pausar narración', en: 'Pause narration' }, edu: { es: 'Material educativo · no es consejo médico', en: 'Educational material · not medical advice' }
  };
  const accent = cfg.accent || '#2dd4bf';
  document.documentElement.style.setProperty('--accent', accent);
  document.title = `${t(cfg.title)} | ${lang === 'en' ? 'Demos' : 'Demos'} | Andrés Monreal Ciencia`;
  if (isThumb) document.body.classList.add('thumb');

  // Loader
  const loader = el('div', '', `<div class="mark"><div class="logo"><i></i><i></i><i></i></div><div class="brand">AM Ciencia</div><div class="name">${t(cfg.title)}</div><div class="bar"><b></b></div><div class="pct">0%</div></div><div class="foot">© 2026 Andrés Monreal Ciencia · ${t(L.edu)}</div>`);
  loader.id = 'loader'; document.body.appendChild(loader);
  const setLoad = (p) => { loader.querySelector('.bar b').style.width = p + '%'; loader.querySelector('.pct').textContent = Math.round(p) + '%'; };
  setLoad(8);
  // Si algo falla, explicarlo en el propio cargador en vez de dejarlo congelado
  const fail = (why) => {
    loader.classList.remove('done'); loader.classList.add('failed');
    const tx = why === 'webgl'
      ? (lang === 'en' ? 'Your browser or device cannot show 3D graphics (WebGL is off or not supported). Try an up-to-date Chrome, Edge, Firefox or Safari, or turn on hardware acceleration.' : 'Tu navegador o equipo no puede mostrar gráficos 3D (WebGL está desactivado o no es compatible). Prueba con Chrome, Edge, Firefox o Safari actualizados, o activa la aceleración por hardware.')
      : (lang === 'en' ? 'The 3D model could not load. Check your connection and try again.' : 'No se pudo cargar el modelo 3D. Revisa tu conexión e inténtalo de nuevo.');
    loader.querySelector('.bar').remove(); loader.querySelector('.pct').outerHTML = `<p class="err" role="alert">${tx}</p><div class="erra"><button type="button" class="retry">${lang === 'en' ? 'Try again' : 'Reintentar'}</button><a href="${cfg.backHref || '../'}">${lang === 'en' ? 'Back to demos' : 'Volver a las demos'}</a></div>`;
    loader.querySelector('.retry').onclick = () => location.reload();
  };
  const hasGL = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } })();
  if (!hasGL) { fail('webgl'); throw new Error('WebGL no disponible'); }

  // Render
  const canvas = el('canvas', 'stage'); document.body.prepend(canvas);
  canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', `${t(cfg.title)} — ${lang === 'en' ? 'interactive 3D model; drag to rotate' : 'modelo 3D interactivo; arrastra para girar'}`);
  document.body.appendChild(el('div', 'vignette'));
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: isThumb });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = (cfg.exposure ?? 1) * .82;
  const scene = new THREE.Scene();
  { const c = document.createElement('canvas'); c.width = 16; c.height = 512; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, cfg.bgTop || '#1b2231'); gr.addColorStop(.55, cfg.bgMid || '#0e131c'); gr.addColorStop(1, cfg.bg || '#06080c'); g.fillStyle = gr; g.fillRect(0, 0, 16, 512);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; scene.background = tx; }
  scene.fog = new THREE.FogExp2(cfg.bg || '#06080c', (cfg.fog ?? .045) * .6);
  const camera = new THREE.PerspectiveCamera(cfg.fov ?? 40, 1, .05, 200);
  const cam0 = cfg.camera || { pos: [0, 2, 8], target: [0, 1, 0] };
  camera.position.set(...cam0.pos);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = .07; controls.target.set(...cam0.target);
  controls.minDistance = cfg.minDist ?? 1.2; controls.maxDistance = (cfg.maxDist ?? 18) * (innerWidth < innerHeight ? 2.4 : portraitK()); controls.enablePan = false; controls.rotateSpeed = .6;
  controls.maxPolarAngle = Math.PI * .92;
  // multimuestreo 4× en el posprocesado: bordes suaves sin perder el brillo selectivo
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType }));
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), (cfg.bloom?.strength ?? .7) * .45, cfg.bloom?.radius ?? .4, Math.max(.85, cfg.bloom?.threshold ?? .85));
  // un solo píxel no numérico (NaN o infinito) que entre al brillo deja toda la imagen negra: se limpia antes
  composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main() { vec4 c = texture2D(tDiffuse, vUv); if (any(isnan(c)) || any(isinf(c))) c = vec4(0.0, 0.0, 0.0, 1.0); gl_FragColor = vec4(min(c.rgb, vec3(60.0)), c.a); }' }));
  composer.addPass(bloom); composer.addPass(new OutputPass());
  renderer.localClippingEnabled = true; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = cfg.envIntensity ?? .3;
  scene.add(new THREE.HemisphereLight('#dfe9ff', '#1a1410', .35));
  const key = new THREE.DirectionalLight('#fff3e6', cfg.keyLight ?? 1.9); key.position.set(4, 7, 5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 6, bottom: -4, near: 1, far: 25 }); key.shadow.bias = -.0004; key.shadow.radius = 4; scene.add(key);
  const rim = new THREE.DirectionalLight('#9cc8ff', 1.4); rim.position.set(-5, 3, -6); scene.add(rim);
  const fill = new THREE.DirectionalLight('#ffd9c2', .45); fill.position.set(-4, 1, 6); scene.add(fill);
  if (cfg.floorY != null) { const sh = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: .38 })); sh.rotation.x = -Math.PI / 2; sh.position.y = cfg.floorY + .002; sh.receiveShadow = true; scene.add(sh); }

  function resize() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight); renderer.setSize(w, h, false); composer.setSize(w, h); controls.maxDistance = (cfg.maxDist ?? 18) * (w < h ? 2.4 : portraitK());
    bloom.resolution.set(w / 2, h / 2); camera.aspect = w / h;
    // pantallas verticales: abrir el campo de visión para conservar el encuadre horizontal (con tope para no deformar)
    const f0 = cfg.fov ?? 40, asp = w / h, vf = 2 * Math.atan(Math.tan(f0 * Math.PI / 360) * Math.max(1, 1.2 / asp)) * 180 / Math.PI;
    camera.fov = Math.min(vf, f0 * 1.45); camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();

  // Cámara animada
  // en pantallas muy verticales el campo de visión tiene tope; lo que falta se compensa alejando la cámara
  function portraitK(wide) {
    const f0 = (cfg.fov ?? 40) * Math.PI / 360, asp = innerWidth / innerHeight; if (isThumb || !(asp > 0) || !Number.isFinite(asp)) return 1;
    const base = Math.tan(f0) * Math.max(1, 1.2 / asp), got = Math.tan(Math.min(Math.atan(base), f0 * 1.45));
    // vistas generales anchas (paciente acostado): en vertical piden más aspecto con cam.wide
    if (wide <= 1 && asp < 1) return wide; // sujeto alto (pierna, corazón): en celular no hace falta alejarse
    if (wide && asp < 1) return Math.min(2.4, Math.max(1, Math.tan(f0) * wide / asp / got));
    return Math.min(1.5, Math.max(1, base / got) ** .75);
  }
  let fly = null;
  function flyTo(pos, target, dur = 1.8, wide) {
    if (!pos) return; const p0 = camera.position.clone(), t0 = controls.target.clone();
    const t1 = new THREE.Vector3(...(target || [t0.x, t0.y, t0.z])), p1 = new THREE.Vector3(...pos);
    p1.sub(t1).multiplyScalar(portraitK(wide)).add(t1);
    fly = { p0, t0, p1, t1, k: 0, dur: reduced ? .01 : dur };
  }

  // HUD
  const top = el('div', 'topbar');
  const back = el('a', 'rbtn glass', '←'); back.href = cfg.backHref || '../'; back.setAttribute('aria-label', t(L.back)); back.title = t(L.back);
  const pill = el('div', 'pill glass', `<button class="nav prev" type="button" aria-label="${t(L.prev)}">‹</button><span class="ic"></span><span class="tt"><b>${t(cfg.shortTitle && innerWidth < 640 ? cfg.shortTitle : cfg.title)}</b><small></small></span><button class="nav next" type="button" aria-label="${t(L.next)}">›</button>`);
  const tr = el('div', 'tr');
  const sbtn = el('button', 'rbtn glass', '♪'); sbtn.type = 'button'; sbtn.setAttribute('aria-pressed', 'false'); sbtn.setAttribute('aria-label', t(L.sound)); sbtn.title = t(L.sound);
  const mbtn = el('button', 'rbtn glass', '☰'); mbtn.type = 'button'; mbtn.setAttribute('aria-label', t(L.chapters)); mbtn.setAttribute('aria-expanded', 'false');
  const xbtn = el('button', 'rbtn glass', '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8"/><path d="M12 4v16M4 12h16" opacity=".5"/></svg>'); xbtn.type = 'button';
  const XL = { es: 'Rayos X: ver por dentro', en: 'X-ray: see inside' }; xbtn.setAttribute('aria-label', t(XL)); xbtn.title = t(XL); xbtn.setAttribute('aria-pressed', 'false');
  const setX = (v) => { xrayOn = v; xbtn.setAttribute('aria-pressed', String(v)); xrayItems.forEach((it) => it.holoParts.forEach((h) => (h.visible = v))); };
  xbtn.onclick = () => setX(!xrayOn);
  tr.append(xbtn, sbtn, mbtn); top.append(back, pill, tr); document.body.appendChild(top);
  const menu = el('nav', 'menu glass'); menu.setAttribute('aria-label', t(L.chapters)); document.body.appendChild(menu);
  sbtn.onclick = () => { const v = !sound.on; sound.enable(v); sbtn.setAttribute('aria-pressed', String(v)); };
  mbtn.onclick = () => { const o = menu.classList.toggle('open'); mbtn.setAttribute('aria-expanded', String(o)); };

  const bottom = el('div', 'bottom');
  const caption = el('div', 'caption glass', `<div class="ch"><span class="lab"></span><span class="dashes"></span></div><div class="line" aria-live="polite"></div>`);
  const action = el('div', 'action glass');
  bottom.append(caption, action); document.body.appendChild(bottom);
  const hint = el('div', 'hint', t(L.hint)); document.body.appendChild(hint);
  const labelsLayer = el('div'); labelsLayer.id = 'labels'; labelsLayer.setAttribute('aria-hidden', 'true'); document.body.appendChild(labelsLayer);
  const toastEl = el('div', 'toast glass'); document.body.appendChild(toastEl);
  let toastT;
  function toast(msg, ms = 2200) { toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), ms); }

  // Etiquetas 3D
  const labels = [];
  function label(name, detail, at, color = accent) {
    const e = el('div', 'lbl glass hide', `<i class="d" style="background:${color};color:${color}"></i><b>${t(name)}</b>${detail ? `<span>${t(detail)}</span>` : ''}`);
    labelsLayer.appendChild(e); const L1 = { e, at, show: true, set(v) { this.show = v; } }; labels.push(L1); return L1;
  }
  const v3 = new THREE.Vector3();
  function placeLabels() {
    const w = innerWidth, h = innerHeight, sr = document.querySelector('.side')?.getBoundingClientRect(); // panel lateral
    for (const l of labels) {
      if (l.at.isObject3D) l.at.getWorldPosition(v3); else v3.copy(l.at);
      v3.project(camera); const vis = l.show && v3.z < 1 && Math.abs(v3.x) < 1.1 && Math.abs(v3.y) < 1.1;
      l.e.classList.toggle('hide', !vis);
      if (vis) {
        // mantener la etiqueta completa dentro de la pantalla (en móvil se salían por los bordes)
        if (!l.wid || ++l.wc > 60) { l.wid = l.e.offsetWidth; l.hgt = l.e.offsetHeight; l.wc = 0; }
        const hw = l.wid / 2 + 6, x = Math.min(Math.max((v3.x * .5 + .5) * w + (l.right ? l.wid / 2 + 8 : 0), hw), Math.max(hw, w - hw)); // right: la etiqueta empieza junto al ancla
        const y = Math.max((-v3.y * .5 + .5) * h + (l.right ? l.hgt * .9 : 0), 66 + l.hgt * 1.4);
        let lx = x; if (w > 760 && sr && sr.width && x - l.wid / 2 < sr.right + 6 && y - l.hgt * 1.4 < sr.bottom + 4 && y - l.hgt * .4 > sr.top) lx = sr.right + 6 + l.wid / 2; // que el panel no la tape
        vis_.push({ l, x: lx, y, hw: l.wid / 2 + 3 });
      }
    }
    // separar etiquetas que se enciman: de arriba abajo, la de abajo se recorre lo justo
    vis_.sort((a, b) => a.y - b.y);
    for (let i = 0; i < vis_.length; i++) {
      const A = vis_[i]; let ny = A.y;
      for (let j = 0; j < i; j++) { const B = vis_[j], gap = Math.max(A.l.hgt, B.l.hgt) + 4; if (Math.abs(A.x - B.x) < A.hw + B.hw && ny - B.y < gap) ny = B.y + gap; }
      const off = ny - A.y; A.l.off = (A.l.off ?? off) + (off - (A.l.off ?? off)) * .25; A.y += A.l.off;
      A.l.e.style.transform = `translate(${A.x}px,${A.y}px) translate(-50%,-140%)`;
    }
    vis_.length = 0;
  }
  const vis_ = [];
  function showLabels(names) { labels.forEach((l, i) => l.set(names === 'all' || (names || []).includes(i))); }

  // Panel lateral
  function side(title, h = 110) {
    const s = el('div', 'side glass', `<h3><span>${t(title)}</span><span class="r"></span></h3>`);
    const c = el('canvas'); c.width = 640; c.height = h * 2; c.style.height = h + 'px'; s.appendChild(c); document.body.appendChild(s);
    return { root: s, canvas: c, ctx: c.getContext('2d'), right: s.querySelector('.r') };
  }

  // Barra de acción
  const ui = {
    clear() { action.innerHTML = ''; },
    metric(label, unit) {
      const m = el('div', 'metric', `<b>--</b><span><em>${t(unit)}</em>${t(label)}</span>`); action.appendChild(m);
      const b = m.querySelector('b'); return (v) => { b.textContent = v; };
    },
    button(label, onClick, o = {}) {
      const b = el('button', 'abtn', t(label)); b.type = 'button';
      if (o.toggle) { b.setAttribute('aria-pressed', String(!!o.value)); b.onclick = () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(v)); onClick(v); }; }
      else b.onclick = onClick;
      action.appendChild(b); return b;
    },
    hold(label, onChange) {
      const b = el('button', 'hold', `<i></i>${t(label)}`); b.type = 'button'; let d = false;
      const set = (v) => { if (v === d) return; d = v; b.classList.toggle('down', v); onChange(v); };
      b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); set(true); });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => b.addEventListener(ev, () => set(false)));
      b.addEventListener('keydown', (e) => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); set(true); } });
      b.addEventListener('keyup', (e) => { if (e.code === 'Space' || e.code === 'Enter') set(false); });
      b.addEventListener('contextmenu', (e) => e.preventDefault());
      action.appendChild(b); return b;
    },
    seg(options, value, onChange) {
      const s = el('div', 'seg'); s.setAttribute('role', 'group');
      options.forEach((o) => { const b = el('button', '', t(o.label)); b.type = 'button'; b.setAttribute('aria-pressed', String(o.value === value));
        b.onclick = () => { [...s.children].forEach((x) => x.setAttribute('aria-pressed', String(x === b))); onChange(o.value); }; s.appendChild(b); });
      action.appendChild(s); return s;
    },
    slider(label, o, onInput) {
      const w = el('label', 'slider'); const sp = el('span'); const i = el('input'); i.type = 'range';
      Object.assign(i, { min: o.min, max: o.max, step: o.step ?? 1, value: o.value });
      const fmt = o.fmt || ((v) => v); const upd = () => { sp.textContent = `${t(label)}: ${fmt(+i.value)}`; };
      i.oninput = () => { upd(); onInput(+i.value); }; upd(); w.append(sp, i); action.appendChild(w);
      return { input: i, set(v) { i.value = v; upd(); } };
    }
  };

  // Quiz
  const quizEl = el('div', 'quiz glass'); quizEl.setAttribute('role', 'dialog'); quizEl.setAttribute('aria-modal', 'false'); document.body.appendChild(quizEl);
  function quiz(questions, onDone) {
    let i = 0, score = 0; quizEl.classList.add('open');
    const show = () => {
      const q = questions[i];
      quizEl.innerHTML = `<div class="k">${lang === 'en' ? 'Quiz' : 'Ponte a prueba'} · ${i + 1}/${questions.length}</div><h2>${t(q.q)}</h2><div class="opts"></div><p class="fb" aria-live="polite"></p><div class="foot"></div>`;
      const opts = quizEl.querySelector('.opts'), fb = quizEl.querySelector('.fb'), foot = quizEl.querySelector('.foot');
      const order = q.o.map((_, k) => k); for (let k = order.length - 1; k > 0; k--) { const r = Math.floor(Math.random() * (k + 1)); [order[k], order[r]] = [order[r], order[k]]; } // orden al azar: la correcta no se adivina por su lugar
      order.forEach((j) => { const b = el('button', 'opt', t(q.o[j])); b.type = 'button'; b.onclick = () => {
        [...opts.children].forEach((x, k) => { x.disabled = true; if (order[k] === q.a) x.classList.add('ok'); });
        if (j === q.a) { score++; sound.beep(990, .12); } else { b.classList.add('bad'); sound.beep(220, .2, 'square', .03); }
        fb.textContent = (j === q.a ? (lang === 'en' ? 'Right. ' : 'Correcto. ') : (lang === 'en' ? 'Not quite. ' : 'No exactamente. ')) + t(q.e);
        const n = el('button', 'abtn', i < questions.length - 1 ? (lang === 'en' ? 'Next' : 'Siguiente') : (lang === 'en' ? 'See score' : 'Ver resultado')); n.type = 'button';
        n.onclick = () => { if (++i < questions.length) show(); else end(); }; foot.appendChild(n); n.focus(); }; opts.appendChild(b); });
    };
    const end = () => {
      quizEl.innerHTML = `<div class="k">${lang === 'en' ? 'Score' : 'Resultado'}</div><h2>${score} / ${questions.length}</h2><div class="foot"></div>`;
      const foot = quizEl.querySelector('.foot');
      const r = el('button', 'abtn', lang === 'en' ? 'Try again' : 'Repetir'); r.type = 'button'; r.onclick = () => { i = 0; score = 0; show(); };
      const c = el('button', 'abtn', lang === 'en' ? 'Close' : 'Cerrar'); c.type = 'button'; c.onclick = () => { quizEl.classList.remove('open'); onDone && onDone(score); };
      foot.append(r, c);
    };
    show();
  }
  const closeQuiz = () => quizEl.classList.remove('open');

  // Enlace a la siguiente demo (mismo idioma, orden de la galería)
  const ORDER = [['corazon', 'heart'], ['pulsioximetro', 'pulse-oximeter'], ['goteo', 'iv-drip'], ['pulmones', 'lungs'], ['rodilla', 'knee'], ['valvulas', 'heart-valves'], ['marcha', 'gait'], ['ventilador', 'ventilator'], ['tensiometro', 'blood-pressure'], ['desfibrilador', 'defibrillator'], ['ecg', 'ecg-12-lead']];
  const TITLES = { corazon: ['El corazón eléctrico', 'The electric heart'], pulsioximetro: ['La luz que mide el oxígeno', 'The light that measures oxygen'], goteo: ['Gota a gota', 'Drop by drop'], pulmones: ['Cómo respiras', 'How you breathe'],
    rodilla: ['La rodilla como palanca', 'The knee as a lever'], valvulas: ['Válvulas y ruidos del corazón', 'Heart valves and sounds'], marcha: ['Marcha paso a paso', 'Gait, step by step'], ventilador: ['Dentro del ventilador', 'Inside the ventilator'],
    tensiometro: ['Tomar la presión arterial', 'Taking blood pressure'], desfibrilador: ['El desfibrilador (DEA)', 'The defibrillator (AED)'], ecg: ['El ECG de 12 derivaciones', 'The 12-lead ECG'] };
  // Para saber más: referencias verificadas (PubMed) de cada demo
  const demoSlug = location.pathname.split('/').filter(Boolean).pop(), refs = refsFor(demoSlug);
  const refsEl = el('div', 'refs glass'); refsEl.setAttribute('role', 'dialog'); refsEl.setAttribute('aria-modal', 'true'); refsEl.setAttribute('aria-label', lang === 'en' ? 'Further reading' : 'Para saber más'); document.body.appendChild(refsEl);
  const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function openRefs() {
    if (!refs.length) return;
    refsEl.innerHTML = `<div class="rh"><div><span class="k">${lang === 'en' ? 'Further reading' : 'Para saber más'}</span><h2>${lang === 'en' ? 'Research behind this demo' : 'Investigación detrás de esta demo'}</h2></div><button type="button" class="x" aria-label="${lang === 'en' ? 'Close' : 'Cerrar'}">×</button></div>
      <ol>${refs.map((r) => `<li><p class="why">${esc(lang === 'en' ? r.en : r.es)}</p><a class="tt" href="https://doi.org/${esc(r.doi)}" target="_blank" rel="noopener">${esc(r.t)}</a><p class="src">${esc(r.a)} <i>${esc(r.j)}</i>. ${r.y};${esc(r.v)}.</p>
        <p class="lk"><a href="https://doi.org/${esc(r.doi)}" target="_blank" rel="noopener">DOI ${esc(r.doi)}</a> · <a href="https://pubmed.ncbi.nlm.nih.gov/${esc(r.pmid)}/" target="_blank" rel="noopener">PubMed</a>${r.oa ? ` · <span class="oa">${lang === 'en' ? 'free full text' : 'texto completo gratis'}</span>` : ''}</p></li>`).join('')}</ol>
      <p class="note">${lang === 'en' ? 'References verified in PubMed. Teaching material: it does not replace clinical training or guidelines.' : 'Referencias verificadas en PubMed. Material educativo: no sustituye la formación clínica ni las guías.'}</p>`;
    refsEl.classList.add('open'); refsEl.querySelector('.x').onclick = closeRefs; refsEl.querySelector('.x').focus();
  }
  function closeRefs() { refsEl.classList.remove('open'); }
  function nextDemoLink() {
    if (refs.length) { const b = el('button', 'abtn refs-btn', lang === 'en' ? 'Further reading' : 'Para saber más'); b.type = 'button'; b.onclick = openRefs; action.appendChild(b); }
    const slug = location.pathname.split('/').filter(Boolean).pop(); const i = ORDER.findIndex((o) => o.includes(slug)); if (i < 0) return;
    const nx = ORDER[(i + 1) % ORDER.length], a = el('a', 'abtn next-demo', `${lang === 'en' ? 'Next demo' : 'Siguiente demo'}: ${TITLES[nx[0]][lang === 'en' ? 1 : 0]}\u00a0→`);
    a.href = `../${lang === 'en' ? nx[1] : nx[0]}/`; action.appendChild(a);
    if (!document.querySelector('link[rel=prefetch]')) { const pf = document.createElement('link'); pf.rel = 'prefetch'; pf.href = a.href; document.head.appendChild(pf); }
  }
  // Capítulos y narración
  const chapters = cfg.chapters; let ci = -1, li = 0, lineT = 0, paused = false;
  const lineEl = caption.querySelector('.line'), labEl = caption.querySelector('.lab'), dashEl = caption.querySelector('.dashes');
  const LINE_S = 5.2;
  function renderLine() {
    const ch = chapters[ci]; lineEl.classList.add('fade');
    setTimeout(() => { lineEl.textContent = t(ch.lines[li]); lineEl.classList.remove('fade'); }, 180);
    [...dashEl.querySelectorAll('i')].forEach((d, k) => { d.classList.toggle('on', k < li); d.querySelector('b').style.width = k < li ? '100%' : '0'; });
  }
  function go(n, push = true) {
    n = clamp(n, 0, chapters.length - 1); if (n === ci) return;
    const prev = chapters[ci]; prev?.exit?.(ctx); closeQuiz();
    ci = n; li = 0; lineT = 0; const ch = chapters[ci];
    labEl.textContent = `${t(L.chapter)} ${ci + 1} · ${t(ch.title)}`;
    pill.querySelector('small').textContent = `${ci + 1} / ${chapters.length}` + (innerWidth < 640 ? '' : ` · ${t(ch.title)}`); // en celular el título ya va en la tarjeta de abajo
    pill.querySelector('.prev').disabled = ci === 0; pill.querySelector('.next').disabled = ci === chapters.length - 1;
    dashEl.innerHTML = ch.lines.map(() => '<i><b></b></i>').join('') + `<button class="pause" type="button" aria-label="${t(L.pause)}">${paused ? '▶' : '❚❚'}</button>`;
    dashEl.querySelector('.pause').onclick = (e) => { paused = !paused; e.currentTarget.textContent = paused ? '▶' : '❚❚'; };
    [...menu.querySelectorAll('button')].forEach((b, k) => b.setAttribute('aria-current', String(k === ci)));
    if (ch.cam) { const pan = innerWidth < innerHeight && ch.cam.pan, mv = (a) => (pan && a ? a.map((v, i) => v + pan[i]) : a); flyTo(mv(ch.cam.pos), mv(ch.cam.target), ch.cam.dur, ch.cam.wide); } /* pan: corrimiento solo en pantallas verticales */
    showLabels(ch.labels ?? []);
    setX(ch.xray ?? cfg.xray ?? false);
    ui.clear(); cfg.action?.(ui, ctx, ci); ch.enter?.(ctx);
    if (ci === chapters.length - 1) nextDemoLink();
    renderLine();
    if (push) history.replaceState(null, '', `#${lang === 'en' ? 'chapter' : 'capitulo'}-${ci + 1}`);
    sound.beep(660, .06, 'triangle', .03);
  }
  chapters.forEach((c, k) => { const b = el('button', '', `<span>${k + 1}</span><span>${t(c.title)}</span>`); b.type = 'button'; b.onclick = () => { go(k); menu.classList.remove('open'); }; menu.appendChild(b); });
  const other = cfg.otherLang ?? document.documentElement.dataset.other;
  if (cfg.sources) { menu.appendChild(el('div', 'lang', `<span style="font-size:.72rem">${lang === 'en' ? 'Model and sources: ' : 'Modelo y fuentes: '}${t(cfg.sources)}</span>`)); }
  if (cfg.credit) { const cr = el('div', 'lang', `<span style="font-size:.72rem">${t(cfg.credit)}</span>`); menu.appendChild(cr); hint.innerHTML = `${t(L.hint)}<br><span style="opacity:.75">${t(cfg.credit)}</span>`; }
  if (refs.length) { const rb = el('div', 'lang', `<button type="button" class="share">${lang === 'en' ? 'Further reading · references' : 'Para saber más · referencias'} (${refs.length})</button>`); menu.appendChild(rb); rb.querySelector('button').onclick = () => { menu.classList.remove('open'); openRefs(); }; }
  { const sh = el('div', 'lang', `<button type="button" class="share">${lang === 'en' ? 'Share this demo' : 'Compartir esta demo'} ↗</button>`); menu.appendChild(sh);
    sh.querySelector('button').onclick = async () => {
      const url = location.href.split('#')[0] + (ci > 0 ? `#${lang === 'en' ? 'chapter' : 'capitulo'}-${ci + 1}` : '');
      try { if (navigator.share) { await navigator.share({ title: document.title, url }); return; } await navigator.clipboard.writeText(url); toast(lang === 'en' ? 'Link copied' : 'Enlace copiado'); }
      catch (e) { if (e.name !== 'AbortError') toast(url); }
    }; }
  const fsOn = () => !!document.fullscreenElement;
  const toggleFS = () => { if (!document.fullscreenEnabled) return; (fsOn() ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); };
  if (document.fullscreenEnabled && !isThumb) {
    const fs = el('div', 'lang', '<button type="button" class="share fs"></button>'); menu.appendChild(fs); const fb = fs.querySelector('button');
    const setFB = () => { fb.textContent = fsOn() ? (lang === 'en' ? 'Exit full screen (F)' : 'Salir de pantalla completa (F)') : (lang === 'en' ? 'Full screen (F)' : 'Pantalla completa (F)'); };
    setFB(); document.addEventListener('fullscreenchange', setFB); fb.onclick = () => { toggleFS(); menu.classList.remove('open'); };
  }
  if (other) { const a = el('div', 'lang',`<a href="${other}" hreflang="${lang === 'en' ? 'es' : 'en'}">${t(L.other)}</a>`); menu.appendChild(a); }
  pill.querySelector('.prev').onclick = () => go(ci - 1);
  pill.querySelector('.next').onclick = () => go(ci + 1);
  addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input,select,textarea')) return;
    if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey) toggleFS();
    if (e.key === 'ArrowRight') go(ci + 1); if (e.key === 'ArrowLeft') go(ci - 1); if (e.key === 'Escape') { menu.classList.remove('open'); closeQuiz(); closeRefs(); }
  });

  const ctx = { setXray: (v) => setX(v), THREE, scene, camera, controls, renderer, flyTo, label, showLabels, side, ui, quiz, toast, sound, t, lang, state: {}, time: 0, timeScale: 1, accent, chapter: () => ci, go };
  if (params.has('audit') && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__demo = ctx; // inspección local

  // Construcción y bucle
  const updaters = [];
  ctx.onFrame = (f) => updaters.push(f);
  (async () => {
    try { await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]); } catch (e) { /* sin fuentes */ }
    setLoad(35); dl.cb = (f) => setLoad(35 + 45 * f);
    try { await cfg.build(ctx); } catch (e) { console.error(e); fail('load'); return; }
    dl.cb = null; setLoad(80);
    const m = /(?:capitulo|chapter)-(\d+)/.exec(location.hash);
    const tc = params.get('thumb');
    if (isThumb && tc) { const ch = chapters[+tc - 1]; go(+tc - 1, false); fly = null; camera.position.set(...ch.cam.pos); controls.target.set(...ch.cam.target); controls.autoRotate = false; }
    else if (isThumb && cfg.thumb) { go(cfg.thumb.chapter ?? 0, false); fly = null; camera.position.set(...cfg.thumb.pos); controls.target.set(...cfg.thumb.target); controls.autoRotate = false; }
    else go(m ? +m[1] - 1 : 0, false);
    let last = performance.now(), frames = 0; const perf = { t: 0, n: 0, prev: performance.now(), done: isThumb };
    renderer.setAnimationLoop((now) => {
      const rdt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now; // el primer cuadro puede traer una marca anterior a `last`: sin tiempo negativo
      // rendimiento adaptativo: si el equipo no llega a ~30 fps, baja resolución y sombras (una sola vez)
      if (frames > 30 && frames <= 150 && !perf.done) { perf.t += (now - perf.prev); perf.n++; if (frames === 150) { perf.done = true; if (perf.t / perf.n > 33) { renderer.setPixelRatio(1); key.shadow.mapSize.set(1024, 1024); if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; } resize(); } } }
      perf.prev = now;
      const dt = rdt * ctx.timeScale; ctx.time += dt;
      for (const m of timed) m.uniforms.uTime.value += rdt;
      if (fly) { fly.k = Math.min(1, fly.k + rdt / fly.dur); const k = ease(fly.k); camera.position.lerpVectors(fly.p0, fly.p1, k); controls.target.lerpVectors(fly.t0, fly.t1, k); if (fly.k >= 1) fly = null; }
      if (reduced) controls.autoRotate = false; // respeta «reducir movimiento»
      controls.update();
      xray.k += ((xrayOn ? 1 : 0) - xray.k) * (1 - Math.exp(-rdt * 6));
      for (const it of xrayItems) { const m = it.real.material; if (it.base == null) it.base = m.opacity; const op = it.base * (1 - (1 - it.ghost) * xray.k), tr = op < .999 || m.transmission > 0 || !!m.userData.keepT; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = op; m.depthWrite = op > .6; /* también los desvanecidos: sin profundidad, la pared trasera de un vaso se pintaba sobre la delantera */ it.real.castShadow = it.shadow && op > .6 && it.base > .9; }
      for (const f of updaters) f(dt, rdt);
      if (!paused && ci >= 0 && !isThumb) {
        const ch = chapters[ci]; lineT += rdt;
        const dash = dashEl.querySelectorAll('i')[li]; if (dash) dash.querySelector('b').style.width = Math.min(100, lineT / LINE_S * 100) + '%';
        if (lineT > LINE_S && li < ch.lines.length - 1) { li++; lineT = 0; renderLine(); }
      }
      composer.render(); placeLabels();
      if (++frames === 3) { setLoad(100); loader.classList.add('done'); }
    });
  })();
  return ctx;
}

// Utilidades de dibujo 2D para monitores
export function drawGrid(g, w, h, step = 24, color = 'rgba(45,212,191,.08)') {
  g.strokeStyle = color; g.lineWidth = 1; g.beginPath();
  for (let x = 0; x <= w; x += step) { g.moveTo(x, 0); g.lineTo(x, h); }
  for (let y = 0; y <= h; y += step) { g.moveTo(0, y); g.lineTo(w, y); } g.stroke();
}
// Traza de barrido como un monitor real: escribe en posición x y borra adelante
export function sweepTrace(canvas, color, o = {}) {
  const g = canvas.getContext('2d'), W = canvas.width, H = canvas.height; const buf = new Float32Array(W).fill(NaN); let x = 0, acc = 0;
  return {
    push(v, dt, speed = o.speed ?? 180) {
      acc += dt * speed; while (acc >= 1) { acc -= 1; buf[x] = v; for (let k = 1; k < 18; k++) buf[(x + k) % W] = NaN; x = (x + 1) % W; }
    },
    draw(scale = H * .38, base = H * .62) {
      g.clearRect(0, 0, W, H); drawGrid(g, W, H, 28);
      g.strokeStyle = color; g.lineWidth = 3; g.lineJoin = 'round'; g.shadowColor = color; g.shadowBlur = 10; g.beginPath(); let pen = false;
      for (let i = 0; i < W; i++) { const v = buf[i]; if (Number.isNaN(v)) { pen = false; continue; } const y = base - v * scale; if (pen) g.lineTo(i, y); else { g.moveTo(i, y); pen = true; } }
      g.stroke(); g.shadowBlur = 0; g.fillStyle = color; g.beginPath(); const yv = buf[(x - 1 + W) % W]; if (!Number.isNaN(yv)) { g.arc(x - 1, base - yv * scale, 5, 0, 7); g.fill(); }
    }
  };
}
