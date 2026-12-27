// Demo: La rodilla como palanca / The knee as a lever — huesos y músculos reales (BodyParts3D)
import { createDemo, THREE, seamPairs, fixSeam, weldBorders, subdivideSmooth, addBandCut, addBackfaceTint, skinSleeve, quadTendon, quadWeights, holoMesh, glowMat, gridFloor, loadPack, realMat, arrow, xray, BP3D_CREDIT, clamp, lerp, smooth, lang } from '../core.js';

const C = { bone: '#f5e9cc', mus: '#ff6b6b', ten: '#f2e6cf', bw: '#fbbf24', quad: '#2dd4bf', pf: '#ff4d6d' };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// Modelo didáctico: momento extensor = peso × brazo de palanca; fuerza del cuádriceps = momento ÷ brazo del tendón rotuliano (≈ 4.5 cm)
const S = { layer: 'muscle', theta: 20, target: 20, kg: 70, holding: false, auto: true, t: 0 };
const LS = .42, D = .045; // m: longitud de pierna (rodilla-tobillo) y brazo del tendón rotuliano
const forces = (th) => { const r = th * Math.PI / 180; const fq = .85 * LS * Math.sin(r / 2) / D; return { fq, pf: 2 * fq * Math.sin(r / 2) }; };

const chapters = [
  { title: { es: 'Huesos y palanca', en: 'Bones and a lever' }, cam: { pos: [4.7, 1.1, 6.2], target: [0, .3, 0], wide: 1, pan: [0, -.55, 0] }, labels: [0, 1, 2, 3, 4], xray: false,
    lines: [
      { es: 'Esta es una pierna humana real: músculos y huesos reconstruidos de imágenes médicas.', en: 'This is a real human leg: muscles and bones rebuilt from medical images.' },
      { es: 'El cuádriceps tira de la rótula, y la rótula tira de la tibia por el tendón rotuliano.', en: 'The quadriceps pulls on the kneecap, and the kneecap pulls on the tibia through the patellar tendon.' },
      { es: 'Pulsa rayos X para ver los huesos bajo el músculo.', en: 'Press X-ray to see the bones under the muscle.' }
    ], enter: (c) => { S.auto = true; c.controls.autoRotate = true; c.controls.autoRotateSpeed = .4; }, exit: (c) => { c.controls.autoRotate = false; } },
  { title: { es: 'Subir un escalón', en: 'Climbing a step' }, cam: { pos: [5.2, -.1, 2.0], target: [0, -.5, 0] }, labels: [2, 3], xray: true,
    lines: [
      { es: 'Mantén presionado para subir: la rodilla se extiende y el cuádriceps hace el trabajo.', en: 'Hold to step up: the knee straightens and the quadriceps does the work.' },
      { es: 'La rótula se desliza por un surco del fémur, como una polea.', en: 'The kneecap slides along a groove in the femur, like a pulley.' },
      { es: 'Suelta para bajar despacio: el mismo músculo frena el movimiento.', en: 'Let go to lower slowly: the same muscle brakes the motion.' }
    ], enter: () => { S.auto = false; S.target = 75; } },
  { title: { es: 'Más flexión, más fuerza', en: 'More bend, more force' }, cam: { pos: [5.4, -.2, 1.6], target: [0, -.5, 0] }, labels: [5, 6, 7], xray: true,
    lines: [
      { es: 'Cuanto más se dobla la rodilla, más lejos queda el peso del cuerpo y mayor es la palanca.', en: 'The more the knee bends, the farther the body weight sits and the bigger the lever.' },
      { es: 'El cuádriceps solo tiene unos centímetros de brazo: necesita varias veces el peso corporal.', en: 'The quadriceps has only a few centimetres of leverage: it needs several times body weight.' },
      { es: 'Mueve el ángulo y mira cómo crecen las flechas. Es un modelo simplificado.', en: 'Move the angle and watch the arrows grow. This is a simplified model.' }
    ], enter: () => { S.auto = false; } },
  { title: { es: 'En fisioterapia', en: 'In physiotherapy' }, cam: { pos: [5.4, -.1, 2.2], target: [0, -.5, 0] }, labels: [5, 6, 7], xray: true,
    lines: [
      { es: 'Por eso, en la rehabilitación temprana de la rodilla suelen empezar con rangos pequeños.', en: 'That is why early knee rehab often starts with small ranges of motion.' },
      { es: 'Compara una minisentadilla con una sentadilla profunda: la carga en la rótula cambia mucho.', en: 'Compare a mini-squat with a deep squat: the load on the kneecap changes a lot.' },
      { es: 'Cada programa lo ajusta tu fisioterapeuta según tu caso.', en: 'Every programme is tailored by your physiotherapist to your case.' }
    ], enter: () => { S.auto = false; S.target = 30; } }, // coincide con la opción marcada (30°)
  { title: { es: 'Ponte a prueba', en: 'Test yourself' }, cam: { pos: [4.2, .6, 5.6], target: [0, -.3, 0] }, labels: [], xray: false,
    lines: [{ es: 'Tres preguntas para cerrar.', en: 'Three questions to finish.' }], enter: (c) => { S.auto = true; setTimeout(() => c.chapter() === 4 && c.quiz(QUIZ), 900); } }
];
const QUIZ = [
  { q: { es: '¿Qué hueso actúa como polea del cuádriceps?', en: 'Which bone acts as the quadriceps pulley?' }, o: [{ es: 'El peroné', en: 'The fibula' }, { es: 'La rótula', en: 'The kneecap' }, { es: 'El fémur', en: 'The femur' }], a: 1,
    e: { es: 'La rótula aumenta el brazo de palanca del cuádriceps.', en: 'The kneecap increases the quadriceps lever arm.' } },
  { q: { es: 'Al pasar de 30° a 90° de flexión, la fuerza en la rótula…', en: 'Going from 30° to 90° of bend, the force on the kneecap…' }, o: [{ es: 'Baja', en: 'Drops' }, { es: 'Sube varias veces', en: 'Rises several times over' }, { es: 'No cambia', en: 'Stays the same' }], a: 1,
    e: { es: 'Crece el brazo de palanca del peso y el ángulo entre tendones.', en: 'Both the body-weight lever and the tendon angle grow.' } },
  { q: { es: '¿Quién decide el rango y la carga de tus ejercicios?', en: 'Who decides the range and load of your exercises?' }, o: [{ es: 'Una demo en internet', en: 'An online demo' }, { es: 'Tu fisioterapeuta, según tu caso', en: 'Your physiotherapist, for your case' }, { es: 'Siempre lo más profundo posible', en: 'Always as deep as possible' }], a: 1,
    e: { es: 'Este modelo es educativo; la prescripción es individual.', en: 'This model is educational; prescription is individual.' } }
];

let angSlider;
createDemo({
  title: { es: 'La rodilla como palanca', en: 'The knee as a lever' }, shortTitle: { es: 'La rodilla', en: 'The knee' }, accent: '#2dd4bf', bg: '#05080a', bgTop: '#1a2629', fog: .03, floorY: -2.25,
  camera: chapters[0].cam, thumb: { pos: [2.7, .6, 2.7], target: [0, -.05, 0], chapter: 0 }, bloom: { strength: .3, radius: .4, threshold: .85 }, credit: BP3D_CREDIT, sources: { es: 'Modelo de palanca simplificado; brazo del tendón rotuliano ≈ 4.5 cm.', en: 'Simplified lever model; patellar tendon moment arm ≈ 4.5 cm.' }, chapters, minDist: 1.5,
  action(ui, c, ci) {
    c.state.mA = ui.metric({ es: 'flexión', en: 'knee bend' }, '°');
    c.state.mQ = ui.metric({ es: 'cuádriceps', en: 'quadriceps' }, { es: '× peso', en: '× body wt' });
    c.state.mP = ui.metric({ es: 'en la rótula', en: 'on kneecap' }, { es: '× peso', en: '× body wt' });
    ui.seg([{ value: 'skin', label: { es: 'Piel', en: 'Skin' } }, { value: 'muscle', label: { es: 'Músculo', en: 'Muscle' } }, { value: 'bone', label: { es: 'Hueso', en: 'Bone' } }], S.layer, (v) => { S.layer = v; c.state.applyLayer?.(); });
    if (ci === 1) ui.hold({ es: 'Mantén para subir', en: 'Hold to step up' }, (v) => { S.holding = v; S.target = v ? 5 : 75; });
    if (ci === 2) angSlider = ui.slider({ es: 'Ángulo', en: 'Angle' }, { min: 0, max: 110, value: Math.round(S.theta), fmt: (v) => v + '°' }, (v) => { S.target = v; });
    if (ci === 2 || ci === 3) ui.slider({ es: 'Peso', en: 'Weight' }, { min: 40, max: 120, value: S.kg, fmt: (v) => v + ' kg' }, (v) => { S.kg = v; });
    if (ci === 3) ui.seg([{ value: 30, label: { es: 'Minisentadilla 30°', en: 'Mini-squat 30°' } }, { value: 60, label: { es: 'Media 60°', en: 'Half 60°' } }, { value: 90, label: { es: 'Profunda 90°', en: 'Deep 90°' } }], 30, (v) => { S.target = v; });
    if (ci === 4) ui.button({ es: 'Abrir quiz', en: 'Open quiz' }, () => c.quiz(QUIZ));
  },
  async build(c) {
    const { scene } = c; scene.add(gridFloor('#2dd4bf', 40, -2.25));
    const P = await loadPack('knee', { center: [-80, -78, 405], scale: 1 / 190 });
    const G = P.geo, tmp = V(0, 0, 0);
    // referencias: rodilla (entre cóndilos y meseta tibial) y tobillo
    const pts = (geo, f) => { const a = geo.attributes.position, o = []; for (let i = 0; i < a.count; i++) { tmp.fromBufferAttribute(a, i); if (f(tmp)) o.push(tmp.clone()); } return o; };
    const avg = (arr) => arr.reduce((s, p) => s.add(p), V(0, 0, 0)).divideScalar(Math.max(1, arr.length));
    const fb = G.femur.boundingBox, tbb = G.tibia.boundingBox;
    const K = avg(pts(G.femur, (p) => p.y < fb.min.y + .1)).lerp(avg(pts(G.tibia, (p) => p.y > tbb.max.y - .08)), .5);
    const ankle = avg(pts(G.tibia, (p) => p.y < tbb.min.y + .08));
    const tuberosity = pts(G.tibia, (p) => p.y > tbb.max.y - .45 && p.y < tbb.max.y - .25).reduce((b, p) => (p.z > b.z ? p : b), V(0, 0, -9));
    const patC = G.patella.boundingSphere.center.clone(), patR = G.patella.boundingSphere.radius;
    const leg = new THREE.Group(); scene.add(leg);
    const thigh = new THREE.Group(), shank = new THREE.Group(), pivotT = new THREE.Group(), pivotS = new THREE.Group();
    pivotT.position.copy(K); pivotS.position.copy(K); leg.add(pivotT, pivotS); pivotT.add(thigh); pivotS.add(shank);
    thigh.position.copy(K).negate(); shank.position.copy(K).negate();
    const mk = (parent, geo, color, real, ghost, opts) => { const soft = real === 'muscle' ? { opacity: .006, rim: .22, intensity: .45, scan: 0 } : { opacity: .008, rim: .3, intensity: .6 }; /* músculo en rayos X: velo liso, sin rejilla de brillos */ const m = holoMesh(geo, color, { real, realOpts: opts, ghost: real === 'muscle' ? ghost * 2 : ghost, ...soft, edges: false }); parent.add(m); return m; };
    const bones = [mk(thigh, G.femur, C.bone, 'bone', .9)];
    const muscles = ['rectus', 'vlat', 'vmed', 'vint'].map((k) => mk(thigh, G[k], C.mus, 'muscle', .08));
    /* tibia: las rugosidades del modelo bajo la meseta (excrecencias puntiagudas) se alisan con un suavizado local; el resto del hueso queda igual */
    { const g = G.tibia, p = g.attributes.position, ix = g.index.array, q = (i) => Math.round(p.getX(i) * 3000) + ',' + Math.round(p.getY(i) * 3000) + ',' + Math.round(p.getZ(i) * 3000), id = new Map(), W = new Int32Array(p.count);
      for (let i = 0; i < p.count; i++) { const k = q(i); if (!id.has(k)) id.set(k, id.size); W[i] = id.get(k); }
      const nb = Array.from({ length: id.size }, () => new Set()); for (let f = 0; f < ix.length; f += 3) for (let e = 0; e < 3; e++) { const a = W[ix[f + e]], b = W[ix[f + (e + 1) % 3]]; nb[a].add(b); nb[b].add(a); }
      const rep = new Int32Array(id.size); for (let i = p.count - 1; i >= 0; i--) rep[W[i]] = i;
      const wt = new Float32Array(id.size); for (let u = 0; u < id.size; u++) { const y = p.getY(rep[u]); wt[u] = smooth(-.46, -.38, y) * (1 - smooth(-.1, -.05, y)); }
      for (let it = 0; it < 24; it++) { const nx = new Float32Array(id.size * 3); for (let u = 0; u < id.size; u++) { const i = rep[u]; let x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (wt[u] > 0 && nb[u].size) { let sx = 0, sy = 0, sz = 0; for (const v of nb[u]) { const j = rep[v]; sx += p.getX(j); sy += p.getY(j); sz += p.getZ(j); } const n = nb[u].size, a = .6 * wt[u]; x += (sx / n - x) * a; y += (sy / n - y) * a; z += (sz / n - z) * a; } nx.set([x, y, z], u * 3); }
        for (let i = 0; i < p.count; i++) p.setXYZ(i, nx[W[i] * 3], nx[W[i] * 3 + 1], nx[W[i] * 3 + 2]); }
      p.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere(); }
    bones.push(mk(shank, G.tibia, C.bone, 'bone', .9), mk(shank, G.fibula, C.bone, 'bone', .9)); const tibA = mk(shank, G.tibAnt, C.mus, 'muscle', .08);
    bones.push(mk(shank, G.foot, C.bone, 'bone', .9));
    // músculos posteriores y mediales (dan volumen real a la pierna)
    const back = [mk(thigh, G.hamstrings, C.mus, 'muscle', .06), mk(thigh, G.medial, C.mus, 'muscle', .06),
      mk(shank, G.calf, C.mus, 'muscle', .06), mk(shank, G.fibLong, C.mus, 'muscle', .06)];
    // pelvis real (hueso ilíaco) y glúteos: ahí nacen los músculos del muslo, que sin ella quedaban en el aire
    const PV = await loadPack('pelvis', { center: [-80, -78, 405], scale: 1 / 190 });
    bones.push(mk(thigh, PV.geo.hip, C.bone, 'bone', .9)); back.push(mk(thigh, PV.geo.gmax, C.mus, 'muscle', .06), mk(thigh, PV.geo.gmed, C.mus, 'muscle', .06));
    // piel real de la pierna (dividida en la rodilla para que cada parte siga a su hueso)
    const SK = await loadPack('legskin', { center: [-80, -78, 405], scale: 1 / 190 });
    weldBorders(SK.geo.thigh, SK.geo.shank, .06); SK.geo.thigh = subdivideSmooth(SK.geo.thigh); SK.geo.shank = subdivideSmooth(SK.geo.shank); // una pasada de subdivisión: caras más pequeñas, sin facetas con luz rasante
    // detrás de la rodilla la mezcla es más ancha: al flexionar queda un pliegue redondeado y la pantorrilla no se monta sobre el muslo
    const kw = (y, z) => { const h = .14 + .24 * smooth(-.02, .22, K.z - z); return smooth(K.y - h, K.y + h, y); };
    // skinning lineal: cada vértice mezcla la rotación del muslo y de la pierna según su distancia a la rodilla
    const skins = ['thigh', 'shank'].map((k) => mk(leg, SK.geo[k], '#ffb38a', 'skin', .1, { side: THREE.DoubleSide, color: '#b97860', bump: .08 }));
    const skinD = ['thigh', 'shank'].map((k) => { const pa = SK.geo[k].attributes.position, b = Float32Array.from(pa.array), w = new Float32Array(pa.count);
      for (let i = 0; i < pa.count; i++) w[i] = kw(b[i * 3 + 1], b[i * 3 + 2]); return { pa, b, w }; });
    const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3();
    const seam = seamPairs(SK.geo.thigh, SK.geo.shank, .004);
    let lastQ = '';
    const yTub = tuberosity.y, patD = V(0, 0, 0);
    c.state.skinDeform = (qT, qS, qP) => { const qk = `${qT.x.toFixed(5)},${qT.y.toFixed(5)},${qT.z.toFixed(5)},${qS.x.toFixed(5)},${qS.y.toFixed(5)},${qS.z.toFixed(5)}`; if (qk === lastQ) return; lastQ = qk; for (const D of skinD) { const a = D.pa.array, b = D.b; for (let i = 0; i < D.w.length; i++) {
      va.set(b[i * 3] - K.x, b[i * 3 + 1] - K.y, b[i * 3 + 2] - K.z); vb.copy(va); va.applyQuaternion(qT); vb.applyQuaternion(qS); const w = D.w[i];
      vc.set(0, 0, 0); let wt = w, ws = 1 - w, wp = 0; if (D.q) { wt = D.q[i * 3]; ws = D.q[i * 3 + 1]; wp = D.q[i * 3 + 2]; va.set(b[i * 3] - K.x, b[i * 3 + 1] - K.y, b[i * 3 + 2] - K.z); vc.copy(va).applyQuaternion(qP); va.applyQuaternion(qT); }
      if (wp) vc.add(patD);
      let nx = va.x * wt + vb.x * ws + vc.x * wp, ny = va.y * wt + vb.y * ws + vc.y * wp, nz = va.z * wt + vb.z * ws + vc.z * wp;
      if (D.q && b[i * 3 + 1] < D.yl && b[i * 3 + 1] > yTub) { // por debajo de la rótula: tendón recto entre su polo inferior y la tuberosidad tibial (sin arcos al flexionar)
        const k = (D.yl - b[i * 3 + 1]) / (D.yl - yTub); va.set(b[i * 3] - K.x, D.yl - K.y, b[i * 3 + 2] - K.z).applyQuaternion(qP).add(patD); vb.set(b[i * 3] - K.x, yTub - K.y, b[i * 3 + 2] - K.z).applyQuaternion(qS);
        nx = va.x + (vb.x - va.x) * k; ny = va.y + (vb.y - va.y) * k; nz = va.z + (vb.z - va.z) * k; }
      a[i * 3] = K.x + nx; a[i * 3 + 1] = K.y + ny; a[i * 3 + 2] = K.z + nz; } D.pa.needsUpdate = true; }
      SK.geo.thigh.computeVertexNormals(); SK.geo.shank.computeVertexNormals(); shortsG?.computeVertexNormals(); for (const D of skinD) D.geo?.computeVertexNormals(); fixSeam(seam); };
    // short deportivo y corte limpio arriba: la piel del modelo termina irregular en la pelvis
    let shortsG = null;
    { const NL = String.fromCharCode(10), MID = (0 - (-80)) / 190;
      const src = SK.geo.thigh, sp = src.attributes.position, ix = src.index.array; let yMax = -1e9; for (let i = 0; i < sp.count; i++) yMax = Math.max(yMax, sp.getY(i));
      const yT = yMax - .16, yS = K.y + (yT - K.y) * .5; c.state.topY = yT - .2;
      const cutMat = (m, lo, hi, groin) => { m.onBeforeCompile = (sh) => { sh.vertexShader = 'attribute float aBy;' + NL + 'attribute float aBx;' + NL + 'varying float vBy;' + NL + 'varying float vBx;' + NL + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + NL + 'vBy = aBy; vBx = aBx;');
        sh.fragmentShader = 'varying float vBy;' + NL + 'varying float vBx;' + NL + sh.fragmentShader.replace('void main() {', 'void main() {' + NL + ` if (vBy < ${lo.toFixed(4)} || vBy > ${hi.toFixed(4)}) discard;` + (groin ? ` if (vBy > ${yS.toFixed(4)} && vBx > ${(MID - .16).toFixed(4)}) discard;` : '')); };
        m.customProgramCacheKey = () => `kcut${lo.toFixed(3)}_${hi.toFixed(3)}_${groin ? 1 : 0}`; m.needsUpdate = true; };
      src.setAttribute('aBy', new THREE.Float32BufferAttribute(Float32Array.from({ length: sp.count }, (_, i) => sp.getY(i)), 1));
      src.setAttribute('aBx', new THREE.Float32BufferAttribute(Float32Array.from({ length: sp.count }, (_, i) => sp.getX(i)), 1));
      cutMat(skins[0].userData.real.material, -99, yS + .04, false); // bajo el short no se dibuja piel: así no asoma
        // tubo liso: en cada altura, una elipse que contiene la sección real de la piel (caja de los puntos + holgura), suavizada entre alturas.
        // Sin copiar bultos del modelo, sin pliegues; la cara interna se recorta en la línea media para que las dos piernas no se crucen.
        const OFF = .04, NA = 72, yHi = yT - .18, NLV = Math.max(8, Math.round((yHi - yS) / .02) + 1), xMax = MID - .012;
        const lvY = Array.from({ length: NLV }, (_, k) => yS - .01 + (yHi - yS + .01) * k / (NLV - 1)); let E = [];
        for (let k = 0; k < NLV; k++) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, n = 0; for (let i = 0; i < sp.count; i++) { if (Math.abs(sp.getY(i) - lvY[k]) > .05) continue; const x = sp.getX(i), z = sp.getZ(i); if (x > xMax + .15) continue; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); n++; }
          E.push(n > 6 ? { x0, x1, z0, z1 } : (E[k - 1] || { x0: -.3, x1: .3, z0: -.3, z1: .3 })); }
        // envolvente: cada borde toma el extremo de las alturas vecinas (±3) y luego se suaviza sin quedar nunca por debajo de la piel
        E = E.map((e, k) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let d = -6; d <= 6; d++) { const q = E[Math.min(NLV - 1, Math.max(0, k + d))]; x0 = Math.min(x0, q.x0); x1 = Math.max(x1, q.x1); z0 = Math.min(z0, q.z0); z1 = Math.max(z1, q.z1); } return { x0, x1, z0, z1 }; });
        for (let it = 0; it < 30; it++) E = E.map((e, k) => { const a2 = E[Math.max(0, k - 1)], b2 = E[Math.min(NLV - 1, k + 1)]; return { x0: (a2.x0 + e.x0 * 2 + b2.x0) / 4, x1: (a2.x1 + e.x1 * 2 + b2.x1) / 4, z0: (a2.z0 + e.z0 * 2 + b2.z0) / 4, z1: (a2.z1 + e.z1 * 2 + b2.z1) / 4 }; });
        const lv = E.map((e, k) => { let x0 = e.x0 - OFF, x1 = Math.min(e.x1 + OFF, xMax); if (x1 - x0 < .2) x0 = x1 - .2; const z0 = e.z0 - OFF, z1 = e.z1 + OFF; return { y: lvY[k], cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, ax: (x1 - x0) / 2 * 1.06, az: (z1 - z0) / 2 * 1.06 }; });
        const pos = [], byA = [], keep = [];
        lv.forEach((L2, k) => { for (let j = 0; j < NA; j++) { const t = j / NA * Math.PI * 2, sh = k === 0 ? .985 : 1; pos.push(L2.cx + Math.cos(t) * L2.ax * sh, L2.y, L2.cz + Math.sin(t) * L2.az * sh); byA.push(L2.y); } });
        for (let k = 0; k < NLV - 1; k++) for (let j = 0; j < NA; j++) { const a2 = k * NA + j, b2 = k * NA + (j + 1) % NA; keep.push(a2, b2, a2 + NA, b2, b2 + NA, a2 + NA); }
        { const Lt = lv[NLV - 1], ci = pos.length / 3, t0 = (NLV - 1) * NA; pos.push(Lt.cx, Lt.y, Lt.cz); byA.push(Lt.y - .001); for (let j = 0; j < NA; j++) keep.push(ci, t0 + (j + 1) % NA, t0 + j); } // tapa del tubo
        shortsG = new THREE.BufferGeometry(); shortsG.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); shortsG.setAttribute('aBy', new THREE.Float32BufferAttribute(byA, 1)); shortsG.setAttribute('aBx', new THREE.Float32BufferAttribute(new Float32Array(byA.length), 1)); shortsG.setIndex(keep); shortsG.addGroup(0, (NLV - 1) * NA * 6, 0); shortsG.addGroup((NLV - 1) * NA * 6, NA * 3, 1); shortsG.computeVertexNormals();
      const cloth = new THREE.MeshPhysicalMaterial({ color: '#1f2a3a', roughness: .72, sheen: .6, sheenColor: new THREE.Color('#5a6f8f'), side: THREE.DoubleSide }); cutMat(cloth, yS, 99, false);
      const shorts = new THREE.Mesh(shortsG, [cloth, new THREE.MeshStandardMaterial({ color: '#0d131d', roughness: 1, side: THREE.DoubleSide })]); shorts.castShadow = true; leg.add(shorts); skins.push(shorts);
      const pa = shortsG.attributes.position; skinD.push({ pa, b: Float32Array.from(pa.array), w: new Float32Array(pa.count).fill(1) });
    }
    // rodilla: recorte recto de muslo y pierna a la altura de la articulación (ver Marcha)
    { const yc = K.y, shk = SK.geo.shank.attributes.position; SK.geo.shank.setAttribute('aBy', new THREE.Float32BufferAttribute(Float32Array.from({ length: shk.count }, (_, i) => shk.getY(i)), 1));
      addBandCut(skins[0].userData.real.material, -99, yc + .19); addBandCut(skins[1].userData.real.material, yc - .19, 99); for (const k of [0, 1]) addBackfaceTint(skins[k].userData.real.material, '#92604c');
      // la unión se cubre con una sola superficie continua
      const kg = skinSleeve([SK.geo.thigh, SK.geo.shank], yc, .2, .19), kn = mk(leg, kg, '#ffb38a', 'skin', .1, { side: THREE.DoubleSide, color: '#b97860', bump: .08 }); kn.userData.real.castShadow = false; addBackfaceTint(kn.userData.real.material, '#92604c'); skins.push(kn);
      const pa = kg.attributes.position, b = Float32Array.from(pa.array), w = new Float32Array(pa.count); for (let i = 0; i < pa.count; i++) w[i] = kw(b[i * 3 + 1], b[i * 3 + 2]); skinD.push({ pa, b, w, geo: kg }); }
    const allMuscles = () => [...muscles, ...back, tibA];
    // los músculos que cruzan la rodilla se doblan con la misma mezcla que la piel: rígidos, sus puntas salían por delante al flexionar
    for (const m of allMuscles()) { leg.add(m); const geo = m.userData.real.geometry, pa = geo.attributes.position, b = Float32Array.from(pa.array), w = new Float32Array(pa.count); for (let i = 0; i < pa.count; i++) w[i] = kw(b[i * 3 + 1], b[i * 3 + 2]);
      const D = { pa, b, w, geo }; skinD.push(D);
      if (muscles.includes(m)) { const patY = G.patella.boundingSphere.center.y; D.yl = patY - .04; D.q = new Float32Array(pa.count * 3); for (let i = 0; i < pa.count; i++) D.q.set(quadWeights(b[i * 3 + 1], patY, w[i]), i * 3); quadTendon(m.userData.real.material, geo, patY); geo.setAttribute('aBy', new THREE.Float32BufferAttribute(Float32Array.from({ length: pa.count }, (_, i) => b[i * 3 + 1]), 1)); addBandCut(m.userData.real.material, -99, D.yl); /* bajo la rótula solo queda el tendón rotuliano propio: sin hilachas del modelo muscular */ } }
    c.state.applyLayer = () => { const L = S.layer, xr = xray.k > .05; skins.forEach((m) => (m.visible = L === 'skin')); allMuscles().forEach((m) => (m.visible = L === 'muscle' || (L === 'skin' && xr))); bones.forEach((m) => (m.visible = L !== 'skin' || xr)); };
    c.state.applyLayer();
    const patGroup = new THREE.Group(), pivotP = new THREE.Group(); pivotP.position.copy(K); leg.add(pivotP); pivotP.add(patGroup); patGroup.position.copy(K).negate();
    const patella = mk(patGroup, G.patella, C.bone, 'bone', .9); bones.push(patella);
    // la rótula desliza sobre el fémur: a cada ángulo su distancia a la articulación sigue el contorno real de los cóndilos (nunca queda flotando)
    const patArm = (() => { const dir = patC.clone().sub(K), fa = G.femur.attributes.position, X = new THREE.Vector3(1, 0, 0), u = V(0, 0, 0), p = V(0, 0, 0);
      const reach = (deg) => { const th = deg * Math.PI / 180; u.copy(dir).applyAxisAngle(X, -th * .1).applyAxisAngle(X, th / 2).normalize(); let m = 0; for (let i = 0; i < fa.count; i++) { p.fromBufferAttribute(fa, i).sub(K); const t = p.dot(u); if (t > m && p.addScaledVector(u, -t).lengthSq() < .0049) m = t; } return m; };
      const raw = Array.from({ length: 25 }, (_, i) => reach(i * 5)), sm = raw.map((_, i) => (raw[Math.max(0, i - 1)] + 2 * raw[i] + raw[Math.min(24, i + 1)]) / 4), L = dir.length();
      return { dir: dir.normalize(), shift: (deg) => { const x = clamp(deg / 5, 0, 23.999), i = Math.floor(x), v = lerp(sm[i], sm[i + 1], x - i); return clamp(v - sm[0], -L * .45, L * .12); } }; })();
    // en la vista de piel con rayos X, músculos y hueso se cortan a la altura del short (no asoman por arriba)
    const topPlane = new THREE.Plane(V(0, -1, 0), 999);
    for (const root of [thigh, skins[0], ...allMuscles()]) root.traverse((o) => { for (const m of [].concat(o.material || [])) m.clippingPlanes = [topPlane]; });
    // pie simple y escalón

    const stepTop = ankle.y - .36;
    
    // tendones dinámicos
    const rb = G.rectus.boundingBox, rH = rb.max.y - rb.min.y;
    const quadBottom = avg(pts(G.rectus, (p) => p.y > patC.y + .25 && p.y < patC.y + .45));
    const tendonMat = realMat('tendon');
    const tendon = (rTop, rBot, waist = 0) => { // banda ovalada que se afina y se funde en los extremos (sin tapas planas)
      const NR = 28, NA = 28, pos = [], idx = [];
      for (let i = 0; i <= NR; i++) { const t = i / NR, cap = Math.pow(Math.max(0, 1 - Math.pow(2 * t - 1, 6)), .5), r = (rBot + (rTop - rBot) * t) * cap * (1 - waist * Math.sin(Math.PI * t)), bow = Math.sin(Math.PI * t) * (.012 + waist * .05) - waist * .06 * Math.pow(Math.abs(2 * t - 1), 3);
        for (let j = 0; j < NA; j++) { const a2 = j / NA * Math.PI * 2; const fib = 1 + .07 * Math.sin(a2 * 11); pos.push(Math.cos(a2) * r * 1.7 * fib, t - .5, Math.sin(a2) * r * .5 * fib + bow); } }
      for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const a2 = i * NA + j, b2 = i * NA + (j + 1) % NA; idx.push(a2, a2 + NA, b2, b2, a2 + NA, b2 + NA); /* caras hacia fuera */ }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, tendonMat); m.castShadow = true; leg.add(m); return m; };
    const qt = tendon(.05, .03, .1), pt = tendon(.032, .054, .2);
    /* tendón rotuliano: ancho en la rótula, afinado hacia la tibia, extremos hundidos en el hueso y fibras a lo largo */
    { const p = pt.geometry.attributes.position, col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const j = i % 28, a2 = j / 28 * Math.PI * 2, t = p.getY(i) + .5, k = 1 - .13 * Math.max(0, Math.sin(a2 * 9 + Math.sin(t * 5) * .8)) - .1 * Math.pow(Math.abs(2 * t - 1), 4); col.set([k, k * .985, k * .96], i * 3); }
      pt.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3)); pt.material = tendonMat.clone(); pt.material.vertexColors = true; }
    // el tendón del cuádriceps se disuelve hacia arriba, donde se vuelve músculo: sin él no queda una placa cortada en el aire
    { const p = qt.geometry.attributes.position, col = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) { const a2 = (i % 28) / 28 * Math.PI * 2, k = 1 - .14 * Math.max(0, Math.sin(a2 * 9 + p.getY(i) * 4)); col.set([k, k * .985, k * .96, smooth(.04, .6, p.getY(i) + .5)], i * 4); }
      qt.geometry.setAttribute('color', new THREE.BufferAttribute(col, 4)); qt.material = tendonMat.clone(); qt.material.vertexColors = true; qt.material.transparent = true; qt.castShadow = false; }
    const place = (m, a, b) => { m.position.copy(a).lerp(b, .5); const d = b.clone().sub(a); m.scale.set(1, d.length(), 1); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); };
    // flechas
    const aBW = arrow(C.bw), aQ = arrow(C.quad), aPF = arrow(C.pf); leg.add(aBW, aQ, aPF);
    const hip = avg(pts(G.femur, (p) => p.y > fb.max.y - .1));
    // etiquetas
    const lab = (o) => o;
    c.label({ es: 'Fémur', en: 'Femur' }, null, hip.clone().lerp(K, .5).add(V(-.4, 0, 0)), C.bone);
    c.label({ es: 'Cuádriceps', en: 'Quadriceps' }, { es: '4 músculos', en: '4 muscles' }, G.rectus.boundingSphere.center.clone().add(V(.2, .2, .4)), C.mus);
    c.label({ es: 'Rótula', en: 'Kneecap' }, null, patC.clone().add(V(0, 0, .35)), C.bone);
    c.label({ es: 'Tendón rotuliano', en: 'Patellar tendon' }, null, tuberosity.clone().lerp(patC, .5).add(V(0, 0, .35)), C.ten);
    c.label({ es: 'Tibia', en: 'Tibia' }, null, K.clone().lerp(ankle, .6).add(V(.35, 0, .2)), C.bone);
    const lBW = c.label({ es: 'Peso corporal', en: 'Body weight' }, null, aBW, C.bw);
    const lQ = c.label({ es: 'Fuerza del cuádriceps', en: 'Quadriceps force' }, null, aQ, C.quad);
    const lPF = c.label({ es: 'Compresión en la rótula', en: 'Kneecap compression' }, null, aPF, C.pf);
    const ax = new THREE.Vector3(1, 0, 0), q = new THREE.Quaternion();
    c.onFrame((dt, rdt) => {
      if (S.auto) S.target = 45 + 40 * Math.sin(c.time * .7);
      if (angSlider && c.chapter() === 2) S.target = +angSlider.input.value;
      S.theta = lerp(S.theta, S.target, 1 - Math.exp(-rdt * (S.holding ? 2.2 : 3)));
      const th = S.theta * Math.PI / 180;
      pivotT.quaternion.setFromAxisAngle(ax, -th / 2); pivotS.quaternion.setFromAxisAngle(ax, th / 2); pivotP.quaternion.setFromAxisAngle(ax, -th * .1); patD.copy(patArm.dir).applyQuaternion(pivotP.quaternion).multiplyScalar(patArm.shift(S.theta)); pivotP.position.copy(K).add(patD); c.state.skinDeform?.(pivotT.quaternion, pivotS.quaternion, pivotP.quaternion); if (S.layer === 'skin') c.state.applyLayer(); pivotP.quaternion.setFromAxisAngle(ax, -th * .1);
            leg.updateMatrixWorld(true);
      if (S.layer === 'skin') topPlane.set(V(0, -1, 0), c.state.topY).applyMatrix4(thigh.matrixWorld); else topPlane.set(V(0, -1, 0), 999);
      const W = (obj, p) => leg.worldToLocal(obj.localToWorld(p.clone()));
      const pc = W(patGroup, patC), qb = W(thigh, quadBottom), tub = W(shank, tuberosity), kL = K.clone(), hipL = W(thigh, hip);
      { const pTop = pc.clone().add(V(0, patR * .35, patR * .25)); place(qt, qb.clone().add(qb.clone().sub(pTop).multiplyScalar(.35)), pTop); } place(pt, pc.clone().add(V(0, -patR * .2, patR * .3)), tub.clone().add(V(0, -.085, -.01))); qt.visible = !muscles[0].visible || xray.k > .05; /* con el músculo opaco su propio tendón ya llega a la rótula */
      const f = forces(S.theta), sc = .13;
      aBW.set(V(hipL.x - .45, hipL.y + .1, hipL.z), V(0, -1, 0), .55 + 0 * sc);
      const qdir = qb.clone().sub(pc).normalize(); aQ.set(pc.clone().addScaledVector(qdir, .1), qdir, .2 + f.fq * sc);
      const pfdir = kL.clone().sub(pc).normalize(); aPF.set(pc.clone().addScaledVector(pfdir, -(.25 + f.pf * sc)), pfdir, .2 + f.pf * sc);
      const showF = c.chapter() >= 2 && c.chapter() <= 3; aBW.visible = aQ.visible = aPF.visible = showF;
      muscles.forEach((m) => { const mat = m.userData.real.material; mat.emissive = mat.emissive || new THREE.Color(); mat.emissive.set('#ff3040'); mat.emissiveIntensity = clamp(f.fq / 8, 0, 1) * .22; m.userData.mat.uniforms.uBoost.value = clamp(f.fq / 8, 0, 1) * .2; });
      c.state.mA?.(Math.round(S.theta)); c.state.mQ?.(f.fq.toFixed(1)); c.state.mP?.(f.pf.toFixed(1));
      if (c.chapter() >= 2 && c.chapter() <= 3) c.state.mP && document.querySelectorAll('.metric span')[2] && (document.querySelectorAll('.metric span')[2].title = `${Math.round(f.pf * S.kg * 9.81)} N`);
    });
  }
});
