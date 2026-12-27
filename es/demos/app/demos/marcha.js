// Demo: Marcha paso a paso / Gait, step by step — pierna real (BodyParts3D) con cinemática normativa de la marcha
import { createDemo, THREE, seamPairs, fixSeam, weldBorders, subdivideSmooth, addBandCut, addBackfaceTint, skinSleeve, quadTendon, quadWeights, holoMesh, gridFloor, loadPack, xray, BP3D_CREDIT, clamp, lerp, smooth, lang } from '../core.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = { bone: '#f5e9cc', mus: '#ff6b6b', hip: '#fbbf24', knee: '#2dd4bf', ankle: '#a78bfa' };
const S = { cyc: 0, cadence: 105, layer: 'muscle', slow: false };

// Curvas normativas aproximadas (grados) a lo largo del ciclo (%). Flexión positiva; tobillo: dorsiflexión positiva.
const KEYS = {
  hip: [[0, 30], [10, 26], [30, 8], [50, -10], [60, -2], [75, 24], [87, 33], [100, 30]],
  knee: [[0, 4], [14, 18], [40, 4], [60, 38], [72, 62], [87, 25], [100, 4]],
  ankle: [[0, 0], [8, -6], [30, 6], [46, 10], [62, -17], [72, -8], [87, 1], [100, 0]]
};
function curve(k, x) { // interpolación coseno periódica
  const a = KEYS[k]; x = ((x % 100) + 100) % 100;
  for (let i = 0; i < a.length - 1; i++) if (x >= a[i][0] && x <= a[i + 1][0]) { const t = (x - a[i][0]) / (a[i + 1][0] - a[i][0]); const w = (1 - Math.cos(t * Math.PI)) / 2; return a[i][1] + (a[i + 1][1] - a[i][1]) * w; }
  return a[0][1];
}
const PHASES = [[0, 2, 'Contacto inicial', 'Initial contact'], [2, 12, 'Respuesta a la carga', 'Loading response'], [12, 31, 'Apoyo medio', 'Mid stance'], [31, 50, 'Apoyo terminal', 'Terminal stance'],
  [50, 62, 'Prebalanceo', 'Pre-swing'], [62, 75, 'Balanceo inicial', 'Initial swing'], [75, 87, 'Balanceo medio', 'Mid swing'], [87, 100.1, 'Balanceo terminal', 'Terminal swing']];
const phaseName = (x) => { const p = PHASES.find((q) => x >= q[0] && x < q[1]) || PHASES[0]; return lang === 'en' ? p[3] : p[2]; };
const win = (x, a, b) => smooth(a - 4, a + 4, x) * (1 - smooth(b - 4, b + 4, x));
const EMG = {
  quads: (x) => Math.max(win(x, -2, 15), win(x, 86, 104)),
  hams: (x) => Math.max(win(x, -2, 10), win(x, 82, 104)),
  calf: (x) => win(x, 10, 52) * smooth(10, 45, x),
  tibA: (x) => Math.max(win(x, -2, 12), win(x, 57, 104) * .8),
  medial: (x) => win(x, 60, 80) * .6,
  fib: (x) => win(x, 15, 50) * .7,
  glut: (x) => Math.max(win(x, -2, 30), win(x, 90, 104))
};

const chapters = [
  { title: { es: 'El ciclo de la marcha', en: 'The gait cycle' }, cam: { pos: [10.8, .8, 5.2], target: [0, -.2, .3], wide: .95 }, labels: [0, 1, 2], xray: false,
    lines: [
      { es: 'Un ciclo de marcha va de un contacto del talón al siguiente contacto del mismo pie.', en: 'A gait cycle runs from one heel strike to the next heel strike of the same foot.' },
      { es: 'Cerca del 60 % del ciclo el pie está en el suelo (apoyo) y el 40 % restante en el aire (balanceo).', en: 'About 60% of the cycle the foot is on the ground (stance) and the other 40% in the air (swing).' },
      { es: 'Esta es una pierna humana real. Cambia entre piel, músculo y hueso con los botones.', en: 'This is a real human leg. Switch between skin, muscle and bone with the buttons.' }
    ] },
  { title: { es: 'Las ocho fases', en: 'The eight phases' }, cam: { pos: [8.4, -.6, 2.4], target: [0, -.9, .4] }, labels: [], xray: false,
    lines: [
      { es: 'La clínica divide el ciclo en ocho fases. Su nombre aparece en el monitor mientras caminas.', en: 'Clinicians split the cycle into eight phases. Their names appear on the monitor as the leg walks.' },
      { es: 'En la respuesta a la carga la rodilla se dobla un poco para amortiguar el peso.', en: 'In loading response the knee bends slightly to absorb body weight.' },
      { es: 'En el balanceo la rodilla se flexiona unos 60° para que el pie no arrastre.', en: 'In swing the knee bends about 60° so the foot clears the ground.' }
    ], enter: (c) => { c.timeScale = .4; }, exit: (c) => { c.timeScale = 1; } },
  { title: { es: 'Cadera, rodilla y tobillo', en: 'Hip, knee and ankle' }, cam: { pos: [10.4, .7, 4.4], target: [0, -.2, .3] }, labels: [0, 1, 2], xray: true,
    lines: [
      { es: 'El monitor dibuja los ángulos de las tres articulaciones durante el ciclo.', en: 'The monitor plots the three joint angles through the cycle.' },
      { es: 'La cadera va de unos 30° de flexión a 10° de extensión; la rodilla tiene dos picos de flexión.', en: 'The hip moves from about 30° of flexion to 10° of extension; the knee shows two flexion peaks.' },
      { es: 'El tobillo hace una flexión plantar fuerte al despegar: es el empuje.', en: 'The ankle plantarflexes strongly at toe-off: that is the push.' }
    ] },
  { title: { es: '¿Quién trabaja?', en: 'Who is working?' }, cam: { pos: [-10.2, .6, 4.6], target: [0, -.2, .2] }, labels: [3, 4, 5], xray: false,
    lines: [
      { es: 'Los músculos se encienden cuando trabajan, según patrones típicos de electromiografía.', en: 'Muscles light up when they work, following typical electromyography patterns.' },
      { es: 'El cuádriceps frena la rodilla al apoyar; el tríceps sural (pantorrilla) empuja al final del apoyo.', en: 'The quadriceps brakes the knee at loading; the calf pushes at the end of stance.' },
      { es: 'El tibial anterior levanta el pie durante el balanceo para que no tropiece.', en: 'The tibialis anterior lifts the foot during swing so it does not trip.' }
    ] },
  { title: { es: 'Más rápido', en: 'Faster' }, cam: { pos: [10.8, .8, 5.2], target: [0, -.2, .3], wide: .95 }, labels: [], xray: false,
    lines: [
      { es: 'Mueve la cadencia: pasos por minuto. Una caminata cómoda ronda 100 a 115.', en: 'Change the cadence: steps per minute. A comfortable walk is around 100 to 115.' },
      { es: 'En fisioterapia se observan estas fases para detectar compensaciones y planear el tratamiento.', en: 'Physiotherapists watch these phases to spot compensations and plan treatment.' },
      { es: 'Curvas aproximadas de adultos sanos; cada persona camina distinto.', en: 'Approximate curves for healthy adults; everyone walks a little differently.' }
    ] },
  { title: { es: 'Ponte a prueba', en: 'Test yourself' }, cam: { pos: [10.8, .8, 5.2], target: [0, -.2, .3], wide: .95 }, labels: [], xray: false,
    lines: [{ es: 'Tres preguntas para cerrar.', en: 'Three questions to finish.' }], enter: (c) => setTimeout(() => c.chapter() === 5 && c.quiz(QUIZ), 900) }
];
const QUIZ = [
  { q: { es: '¿Qué porcentaje del ciclo dura el apoyo al caminar?', en: 'What share of the cycle is stance when walking?' }, o: [{ es: 'Cerca del 40 %', en: 'About 40%' }, { es: 'Cerca del 60 %', en: 'About 60%' }, { es: 'Cerca del 90 %', en: 'About 90%' }], a: 1,
    e: { es: 'Apoyo ≈ 60 % y balanceo ≈ 40 % a velocidad cómoda.', en: 'Stance ≈ 60% and swing ≈ 40% at a comfortable speed.' } },
  { q: { es: '¿Qué músculo evita que el pie arrastre en el balanceo?', en: 'Which muscle keeps the foot from dragging in swing?' }, o: [{ es: 'Gastrocnemio', en: 'Gastrocnemius' }, { es: 'Tibial anterior', en: 'Tibialis anterior' }, { es: 'Isquiotibiales', en: 'Hamstrings' }], a: 1,
    e: { es: 'Mantiene el tobillo en dorsiflexión durante el balanceo.', en: 'It keeps the ankle dorsiflexed during swing.' } },
  { q: { es: '¿Cuánto se flexiona la rodilla en el balanceo?', en: 'How much does the knee bend in swing?' }, o: [{ es: 'Unos 10°', en: 'About 10°' }, { es: 'Unos 60°', en: 'About 60°' }, { es: 'Unos 120°', en: 'About 120°' }], a: 1,
    e: { es: 'Ese pico permite que el pie despeje el suelo.', en: 'That peak lets the foot clear the ground.' } }
];

createDemo({
  title: { es: 'Marcha paso a paso', en: 'Gait, step by step' }, shortTitle: { es: 'La marcha', en: 'Gait' }, accent: '#ffb020', bg: '#06080b', bgTop: '#1d2427', fog: .025, floorY: -4,
  camera: chapters[0].cam, thumb: { pos: [8.6, .7, 4.0], target: [0, .1, .3], chapter: 0 }, bloom: { strength: .6, radius: .4, threshold: .4 }, credit: BP3D_CREDIT, sources: { es: 'Ángulos y EMG aproximados de datos normativos (Perry y Burnfield, Gait Analysis, 2010; Winter, Biomechanics and Motor Control of Human Movement, 2009).', en: 'Angles and EMG approximated from normative data (Perry & Burnfield, Gait Analysis, 2010; Winter, Biomechanics and Motor Control of Human Movement, 2009).' }, chapters, minDist: 1.5, maxDist: 14,
  action(ui, c, ci) {
    c.state.mPh = ui.metric({ es: 'del ciclo', en: 'of the cycle' }, '%');
    ui.seg([{ value: 'skin', label: { es: 'Piel', en: 'Skin' } }, { value: 'muscle', label: { es: 'Músculo', en: 'Muscle' } }, { value: 'bone', label: { es: 'Hueso', en: 'Bone' } }], S.layer, (v) => { S.layer = v; c.state.applyLayer?.(); });
    ui.button({ es: 'Cámara lenta', en: 'Slow motion' }, (v) => { c.timeScale = v ? .3 : 1; }, { toggle: true, value: c.timeScale < 1 });
    if (ci === 4) ui.slider({ es: 'Cadencia', en: 'Cadence' }, { min: 70, max: 135, value: S.cadence, fmt: (v) => v + (lang === 'en' ? ' steps/min' : ' pasos/min') }, (v) => { S.cadence = v; });
    if (ci === 5) ui.button({ es: 'Abrir quiz', en: 'Open quiz' }, () => c.quiz(QUIZ));
  },
  async build(c) {
    const { scene } = c;
    const [P, SK, PV] = await Promise.all([loadPack('knee', { center: [-80, -78, 405], scale: 1 / 190 }), loadPack('legskin', { center: [-80, -78, 405], scale: 1 / 190 }), loadPack('pelvis', { center: [-80, -78, 405], scale: 1 / 190 })]);
    weldBorders(SK.geo.thigh, SK.geo.shank, .06); SK.geo.thigh = subdivideSmooth(SK.geo.thigh); SK.geo.shank = subdivideSmooth(SK.geo.shank); // una pasada de subdivisión: caras más pequeñas, sin facetas con luz rasante
    const G = P.geo, tmp = V(0, 0, 0);
    const pts = (geo, f) => { const a = geo.attributes.position, o = []; for (let i = 0; i < a.count; i++) { tmp.fromBufferAttribute(a, i); if (f(tmp)) o.push(tmp.clone()); } return o; };
    const avg = (arr) => arr.reduce((s, p) => s.add(p), V(0, 0, 0)).divideScalar(Math.max(1, arr.length));
    const fb = G.femur.boundingBox, tbb = G.tibia.boundingBox;
    const K = avg(pts(G.femur, (p) => p.y < fb.min.y + .1)).lerp(avg(pts(G.tibia, (p) => p.y > tbb.max.y - .08)), .5);
    const A = avg(pts(G.tibia, (p) => p.y < tbb.min.y + .08)).add(V(0, -.06, 0));
    const top = pts(G.femur, (p) => p.y > fb.max.y - .14); const mx = top.reduce((s, p) => s + p.x, 0) / top.length;
    const H = avg(top.filter((p) => p.x > mx)); // cabeza femoral (lado medial)
    // jerarquía: cadera → muslo → rodilla → pierna → tobillo → pie. La pierna izquierda es el reflejo anatómico (línea media x = 0 del atlas)
    const MID = (0 - (-80)) / 190, ax = V(1, 0, 0), yC = H.y - .3; // yC: altura donde las perneras del short entran al asiento
    const buildLeg = (mirror) => {
      const leg = new THREE.Group(); scene.add(leg); if (mirror) { leg.scale.x = -1; leg.position.x = 2 * MID; }
      const pivot = (parent, at) => { const p = new THREE.Group(); p.position.copy(at); parent.add(p); const inner = new THREE.Group(); inner.position.copy(at).negate(); p.add(inner); return [p, inner]; };
      const [pH, thigh] = pivot(leg, H);
      const [pK0, shankRaw] = pivot(thigh, K); // pK0 está en coordenadas del muslo
      const [pA, foot] = pivot(shankRaw, A);
      const mk = (parent, geo, color, real, ghost, opts) => { const mus = real === 'muscle', m = holoMesh(geo, color, { real, realOpts: opts, ghost, opacity: mus ? .008 : .015, rim: mus ? .3 : .45, intensity: mus ? .6 : .75, edges: false }); /* músculo en rayos X: velo tenue, sin brillo de neón */ parent.add(m); return m; };
      mk(thigh, G.femur, C.bone, 'bone', .9); mk(thigh, G.patella, C.bone, 'bone', .9);
      // pelvis fija (hueso iliaco y sacro) y glúteos
      let seat = [], seatTop = 0;
      const pelvisB = [mk(leg, PV.geo.hip, C.bone, 'bone', .9)]; if (!mirror) pelvisB.push(mk(leg, PV.geo.sacrum, C.bone, 'bone', .9));
      mk(shankRaw, G.tibia, C.bone, 'bone', .9); mk(shankRaw, G.fibula, C.bone, 'bone', .9);
      mk(foot, G.foot, C.bone, 'bone', .9);
      const M = {
        quads: ['rectus', 'vlat', 'vmed', 'vint'].map((k) => mk(thigh, G[k], C.mus, 'muscle', .08)),
        hams: [mk(thigh, G.hamstrings, C.mus, 'muscle', .08)], medial: [mk(thigh, G.medial, C.mus, 'muscle', .08)],
        glut: [mk(leg, PV.geo.gmax, C.mus, 'muscle', .08), mk(leg, PV.geo.gmed, C.mus, 'muscle', .08)],
        calf: [mk(shankRaw, G.calf, C.mus, 'muscle', .08)], tibA: [mk(shankRaw, G.tibAnt, C.mus, 'muscle', .08)], fib: [mk(shankRaw, G.fibLong, C.mus, 'muscle', .08)]
      };
      Object.values(M).flat().forEach((m) => { m.userData.real.material.emissive = new THREE.Color('#b3261c'); });
      // detrás de la rodilla la mezcla es más ancha (pliegue redondeado)
      const kw = (y, z) => { const h = .14 + .18 * smooth(-.02, .22, K.z - z); return smooth(K.y - h, K.y + h, y); };
      // piel con skinning de tres segmentos (muslo, pierna, pie); cada pierna deforma su propia copia
      /* planta del pie: el relieve del modelo se alisa (suavizado local en la cara inferior); el resto de la piel queda igual */
      if (!SK.geo.shank.userData.soleSmooth) { SK.geo.shank.userData.soleSmooth = true; const g = SK.geo.shank, p = g.attributes.position, ix = g.index.array, q = (i) => Math.round(p.getX(i) * 3000) + ',' + Math.round(p.getY(i) * 3000) + ',' + Math.round(p.getZ(i) * 3000), id = new Map(), Wd = new Int32Array(p.count); let yMin = 1e9; for (let i = 0; i < p.count; i++) yMin = Math.min(yMin, p.getY(i));
        for (let i = 0; i < p.count; i++) { const k = q(i); if (!id.has(k)) id.set(k, id.size); Wd[i] = id.get(k); }
        const nb = Array.from({ length: id.size }, () => new Set()); for (let f = 0; f < ix.length; f += 3) for (let e = 0; e < 3; e++) { const a = Wd[ix[f + e]], b = Wd[ix[f + (e + 1) % 3]]; nb[a].add(b); nb[b].add(a); }
        const rep = new Int32Array(id.size); for (let i = p.count - 1; i >= 0; i--) rep[Wd[i]] = i;
        const wt = new Float32Array(id.size); for (let u = 0; u < id.size; u++) wt[u] = 1 - smooth(yMin + .03, yMin + .09, p.getY(rep[u]));
        for (let it = 0; it < 14; it++) { const nx = new Float32Array(id.size * 3); for (let u = 0; u < id.size; u++) { const i = rep[u]; let x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (wt[u] > 0 && nb[u].size) { let sx = 0, sy = 0, sz = 0; for (const v of nb[u]) { const j = rep[v]; sx += p.getX(j); sy += p.getY(j); sz += p.getZ(j); } const n = nb[u].size, a = .6 * wt[u]; x += (sx / n - x) * a; y += (sy / n - y) * a; z += (sz / n - z) * a; } nx.set([x, y, z], u * 3); }
          for (let i = 0; i < p.count; i++) p.setXYZ(i, nx[Wd[i] * 3], nx[Wd[i] * 3 + 1], nx[Wd[i] * 3 + 2]); }
        p.needsUpdate = true; g.computeVertexNormals(); }
      const geos = ['thigh', 'shank'].map((k) => (mirror ? SK.geo[k].clone() : SK.geo[k]));
      const skins = geos.map((geo) => mk(leg, geo, '#ffb38a', 'skin', .1, { side: THREE.DoubleSide, color: '#b97860', bump: .08 }));
      const skinD = geos.map((geo) => { const pa = geo.attributes.position, b = Float32Array.from(pa.array), n = pa.count, w = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { const y = b[i * 3 + 1]; const wt = kw(y, b[i * 3 + 2]), wf = (1 - smooth(A.y - .02, A.y + .1, y)) * (1 - wt); w[i * 3] = wt; w[i * 3 + 2] = wf; w[i * 3 + 1] = Math.max(0, 1 - wt - wf); } return { pa, b, w, n, geo }; });
      // short deportivo: copia de la piel del muslo superior y la pelvis, separada 6 mm hacia afuera y deformada igual que la piel.
      // Los bordes se recortan en el shader según la altura original (y de reposo), así quedan rectos; arriba lo cierra una tapa.
      { const src = geos[0], sp = src.attributes.position, ix = src.index.array, yS = K.y + (H.y - K.y) * .48;
        let yMax = -1e9; for (let i = 0; i < sp.count; i++) yMax = Math.max(yMax, sp.getY(i)); const yT = Math.min(H.y + .2, yMax - .12);
        const bins = new Map(), bk = (y) => Math.round(y / .03);
        for (let i = 0; i < sp.count; i++) { const k = bk(sp.getY(i)); const b = bins.get(k) || [0, 0, 0]; b[0] += sp.getX(i); b[1] += sp.getZ(i); b[2]++; bins.set(k, b); }
        // tubo liso: en cada altura, una elipse que contiene la sección real de la piel (caja de los puntos + holgura), suavizada entre alturas.
        // Sin copiar bultos del modelo, sin pliegues; la cara interna se recorta en la línea media para que las dos piernas no se crucen.
        const OFF = .04, NA = 72, yHi = yT - .18, NLV = Math.max(8, Math.round((yHi - yS) / .02) + 1), xMax = MID - .012;
        const lvY = Array.from({ length: NLV }, (_, k) => yS - .01 + (yHi - yS + .01) * k / (NLV - 1)); let E = [];
        for (let k = 0; k < NLV; k++) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, n = 0; for (let i = 0; i < sp.count; i++) { if (Math.abs(sp.getY(i) - lvY[k]) > .05) continue; const x = sp.getX(i), z = sp.getZ(i); if (x > xMax + .15) continue; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); n++; }
          E.push(n > 6 ? { x0, x1, z0, z1 } : (E[k - 1] || { x0: -.3, x1: .3, z0: -.3, z1: .3 })); }
        // envolvente: cada borde toma el extremo de las alturas vecinas (±3) y luego se suaviza sin quedar nunca por debajo de la piel
        E = E.map((e, k) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let d = -3; d <= 3; d++) { const q = E[Math.min(NLV - 1, Math.max(0, k + d))]; x0 = Math.min(x0, q.x0); x1 = Math.max(x1, q.x1); z0 = Math.min(z0, q.z0); z1 = Math.max(z1, q.z1); } return { x0, x1, z0, z1 }; });
        for (let it = 0; it < 40; it++) E = E.map((e, k) => { const a2 = E[Math.max(0, k - 1)], b2 = E[Math.min(NLV - 1, k + 1)]; return { x0: (a2.x0 + e.x0 * 2 + b2.x0) / 4, x1: (a2.x1 + e.x1 * 2 + b2.x1) / 4, z0: (a2.z0 + e.z0 * 2 + b2.z0) / 4, z1: (a2.z1 + e.z1 * 2 + b2.z1) / 4 }; });
        // desde el tiro (yCr) hacia arriba las dos perneras llegan a la línea media y se cierran en una sola costura; abajo se separan siguiendo el muslo
        const yCr = H.y - .62, lv = E.map((e, k) => { let x0 = e.x0 - OFF, x1 = lerp(Math.min(e.x1 + OFF, xMax), MID + .004, smooth(yCr - .2, yCr + .02, lvY[k])); if (x1 - x0 < .2) x0 = x1 - .2; const z0 = e.z0 - OFF, z1 = e.z1 + OFF; return { y: lvY[k], cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, ax: (x1 - x0) / 2 * 1.06, az: (z1 - z0) / 2 * 1.06 }; });
        const pos = [], byA = [], keep = [];
        // sección de la pernera: redonda en la boca y casi rectangular de esquinas suaves arriba, para que las dos llenen el tiro sin hueco entre ellas
        const expo = (y) => .86 - .36 * smooth(yS + .12, yCr + .1, y);
        // boca de la pernera: se ensancha lo necesario para que la piel del muslo quede siempre dentro (antes asomaba en forma de dientes)
        const grow = lv.map((L2) => { if (L2.y > yS + .24) return 1; const e = expo(L2.y); let m = 0; for (let i = 0; i < sp.count; i++) { const x = sp.getX(i); if (Math.abs(sp.getY(i) - L2.y) > .035 || x > MID) continue; m = Math.max(m, (Math.abs((x - L2.cx) / L2.ax) ** (2 / e) + Math.abs((sp.getZ(i) - L2.cz) / L2.az) ** (2 / e)) ** (e / 2)); } return Math.max(1, m + .035); });
        { let g = grow.slice(); for (let it = 0; it < 160; it++) g = g.map((v, k) => Math.max(grow[k], (g[Math.max(0, k - 1)] + v * 2 + g[Math.min(NLV - 1, k + 1)]) / 4)); lv.forEach((L2, k) => { L2.g = g[k]; }); } // ensanche sin escalones: no marca pliegues en la tela
        const ring = (L2, j) => { const t = j / NA * Math.PI * 2, c = Math.cos(t), s2 = Math.sin(t), e = c > 0 ? lerp(expo(L2.y), .1, smooth(yCr - .06, yC - .1, L2.y)) : expo(L2.y); /* cara interna plana sobre el tiro */ return { x: Math.min(L2.cx + Math.sign(c) * Math.abs(c) ** e * L2.ax * L2.g * .98, MID + .004), z: L2.cz + Math.sign(s2) * Math.abs(s2) ** e * L2.az * L2.g * .98 }; };
        lv.forEach((L2, k) => { for (let j = 0; j < NA; j++) { const q = ring(L2, j), sh = k === 0 ? .985 : 1; pos.push(L2.cx + (q.x - L2.cx) * sh, L2.y, L2.cz + (q.z - L2.cz) * sh); byA.push(L2.y); } });
        for (let k = 0; k < NLV - 1; k++) for (let j = 0; j < NA; j++) { const a2 = k * NA + j, b2 = k * NA + (j + 1) % NA; keep.push(a2, b2, a2 + NA, b2, b2 + NA, a2 + NA); }
        { const Lt = lv[NLV - 1], ci = pos.length / 3, t0 = (NLV - 1) * NA; pos.push(Lt.cx, Lt.y, Lt.cz); byA.push(Lt.y - .001); for (let j = 0; j < NA; j++) keep.push(ci, t0 + (j + 1) % NA, t0 + j); } // tapa del tubo
        const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute('aBy', new THREE.Float32BufferAttribute(byA, 1)); sg.setAttribute('aBx', new THREE.Float32BufferAttribute(new Float32Array(byA.length), 1)); sg.setIndex(keep); sg.addGroup(0, (NLV - 1) * NA * 6, 0); sg.addGroup((NLV - 1) * NA * 6, NA * 3, 1); sg.computeVertexNormals();
        const NL = String.fromCharCode(10);
        const cutMat = (m, lo, hi, groin = false) => { m.onBeforeCompile = (sh) => { sh.vertexShader = 'attribute float aBy;' + NL + 'attribute float aBx;' + NL + 'varying float vBy;' + NL + 'varying float vBx;' + NL + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + NL + 'vBy = aBy; vBx = aBx;');
          sh.fragmentShader = 'varying float vBy;' + NL + 'varying float vBx;' + NL + sh.fragmentShader.replace('void main() {', 'void main() {' + NL + ` if (vBy < ${lo.toFixed(4)} || vBy > ${hi.toFixed(4)}) discard;` + (groin ? ` if (vBy > ${yS.toFixed(4)} && vBx > ${(MID - .16).toFixed(4)}) discard;` : '')); }; m.customProgramCacheKey = () => `cut${lo.toFixed(3)}_${hi.toFixed(3)}_${groin ? 1 : 0}`; m.needsUpdate = true; };
        const cloth = new THREE.MeshPhysicalMaterial({ color: '#1f2a3a', roughness: .72, sheen: .6, sheenColor: new THREE.Color('#5a6f8f'), side: THREE.DoubleSide }); cutMat(cloth, yS, 99);
        const shorts = new THREE.Mesh(sg, [cloth, new THREE.MeshPhysicalMaterial({ color: '#1a2434', roughness: .78, sheen: .5, sheenColor: new THREE.Color('#4a5d7a'), side: THREE.DoubleSide })]); shorts.castShadow = true; leg.add(shorts);
        shorts.userData.cloth = true; geos.push(sg); skins.push(shorts);
        const pa = sg.attributes.position, b = Float32Array.from(pa.array), n = pa.count, w = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const y = b[i * 3 + 1], wt = smooth(K.y - .14, K.y + .14, y); w[i * 3] = wt; w[i * 3 + 1] = 1 - wt; } skinD.push({ pa, b, w, n, geo: sg }); // mismos pesos que la piel
        // arriba, tela y piel se mezclan con la pelvis (fija): la pernera llega quieta a la altura del asiento (yC) y por encima se recorta
        { const D = skinD[0]; D.wp = new Float32Array(D.n); for (let i = 0; i < D.n; i++) D.wp[i] = smooth(yHi - .32, yHi + .01, D.b[i * 3 + 1]); }
        { const D = skinD[skinD.length - 1]; D.wp = new Float32Array(D.n); for (let i = 0; i < D.n; i++) { const t = clamp((D.b[i * 3 + 1] - yS - .17) / (yC - .03 - yS - .17), 0, 1); D.wp[i] = t * t * (3 - 2 * t); } D.top = yC; } // la pernera cuelga recta del asiento: quieta arriba, sigue al muslo en la boca // top: la tela que sube al doblar la cadera se aplana contra el asiento en vez de cortarse
        { const clip = new THREE.Plane(V(0, -1, 0), yC + .015); for (const mt of shorts.material) { mt.clippingPlanes = [clip]; mt.clipShadows = true; } }
        seat = lv.map((L2) => ({ y: L2.y, pts: Array.from({ length: NA }, (_, j) => ring(L2, j)) })); seatTop = yHi;
        // la piel también se corta a la misma altura (oculta el borde irregular del modelo)
        src.setAttribute('aBy', new THREE.Float32BufferAttribute(Float32Array.from({ length: sp.count }, (_, i) => sp.getY(i)), 1)); src.setAttribute('aBx', new THREE.Float32BufferAttribute(Float32Array.from({ length: sp.count }, (_, i) => sp.getX(i)), 1)); cutMat(skins[0].userData.real.material, -99, yS + .17); }
      // rodilla: muslo y pierna se solapan ~10 cm y sus bordes irregulares asomaban al flexionar (dientes y grietas). Cada pieza se recorta con un plano recto
      // a la altura de la articulación: en ese plano los dos tienen el mismo peso de esqueleto, así que se encuentran sin abrirse.
      { const yc = K.y, shk = geos[1].attributes.position; geos[1].setAttribute('aBy', new THREE.Float32BufferAttribute(Float32Array.from({ length: shk.count }, (_, i) => shk.getY(i)), 1));
        addBandCut(skins[0].userData.real.material, -99, yc + .19); addBandCut(skins[1].userData.real.material, yc - .19, 99); for (const k of [0, 1]) addBackfaceTint(skins[k].userData.real.material, '#92604c');
        // la unión se cubre con una sola superficie continua
        const kg = skinSleeve([geos[0], geos[1]], yc, .2, .19), kn = mk(leg, kg, '#ffb38a', 'skin', .1, { side: THREE.DoubleSide, color: '#b97860', bump: .08 }); kn.userData.real.castShadow = false; addBackfaceTint(kn.userData.real.material, '#92604c'); skins.push(kn);
        const pa = kg.attributes.position, b = Float32Array.from(pa.array), n = pa.count, w = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const y = b[i * 3 + 1], wt = kw(y, b[i * 3 + 2]); w[i * 3] = wt; w[i * 3 + 1] = 1 - wt; } skinD.push({ pa, b, w, n, geo: kg }); }
      // los músculos de la pierna se doblan con los mismos pesos que la piel (rígidos, sus puntas salían por la rodilla); cada pierna con su copia
      for (const m of [...M.quads, ...M.hams, ...M.medial, ...M.calf, ...M.tibA, ...M.fib]) { const geo = m.userData.real.geometry.clone(); m.traverse((o) => { if (o.geometry === m.userData.real.geometry && o !== m.userData.real) o.geometry = geo; }); m.userData.real.geometry = geo; leg.add(m);
        const pa = geo.attributes.position, b = Float32Array.from(pa.array), n = pa.count, w = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { const y = b[i * 3 + 1], wt = kw(y, b[i * 3 + 2]), wf = (1 - smooth(A.y - .02, A.y + .1, y)) * (1 - wt); w[i * 3] = wt; w[i * 3 + 2] = wf; w[i * 3 + 1] = Math.max(0, 1 - wt - wf); }
        if (M.quads.includes(m)) { const patY = G.patella.boundingSphere.center.y; for (let i = 0; i < n; i++) { const [qt, qs, qp] = quadWeights(b[i * 3 + 1], patY, kw(b[i * 3 + 1], b[i * 3 + 2])); w[i * 3] = qt + qp; w[i * 3 + 1] = qs; w[i * 3 + 2] = 0; } quadTendon(m.userData.real.material, geo, patY); } // la rótula va con el fémur
        skinD.push({ pa, b, w, n, geo }); }
      const seam = seamPairs(geos[0], geos[1], .004);
      const mT = new THREE.Matrix4(), mS = new THREE.Matrix4(), mF = new THREE.Matrix4(), v1 = V(0, 0, 0), v2 = V(0, 0, 0), v3 = V(0, 0, 0);
      let frameN = 0;
      const deformSkin = () => {
        leg.updateMatrixWorld(true); const inv = leg.matrixWorld.clone().invert();
        mT.multiplyMatrices(inv, thigh.matrixWorld); mS.multiplyMatrices(inv, shankRaw.matrixWorld); mF.multiplyMatrices(inv, foot.matrixWorld);
        // mezcla lineal de los tres segmentos con las matrices en bruto (sin objetos temporales); las normales se recalculan cada tres cuadros
        const eT = mT.elements, eS = mS.elements, eF = mF.elements; frameN++;
        for (const D of skinD) { const a = D.pa.array, b = D.b, w = D.w, wp = D.wp;
          for (let i = 0, j = 0; i < D.n; i++, j += 3) { const x = b[j], y = b[j + 1], z = b[j + 2], wt = w[j], ws = w[j + 1], wf = w[j + 2]; let ox = 0, oy = 0, oz = 0;
            if (wt) { ox += wt * (eT[0] * x + eT[4] * y + eT[8] * z + eT[12]); oy += wt * (eT[1] * x + eT[5] * y + eT[9] * z + eT[13]); oz += wt * (eT[2] * x + eT[6] * y + eT[10] * z + eT[14]); }
            if (ws) { ox += ws * (eS[0] * x + eS[4] * y + eS[8] * z + eS[12]); oy += ws * (eS[1] * x + eS[5] * y + eS[9] * z + eS[13]); oz += ws * (eS[2] * x + eS[6] * y + eS[10] * z + eS[14]); }
            if (wf) { ox += wf * (eF[0] * x + eF[4] * y + eF[8] * z + eF[12]); oy += wf * (eF[1] * x + eF[5] * y + eF[9] * z + eF[13]); oz += wf * (eF[2] * x + eF[6] * y + eF[10] * z + eF[14]); }
            if (wp) { const p = wp[i]; if (p > 0) { ox += (x - ox) * p; oy += (y - oy) * p; oz += (z - oz) * p; } }
            if (D.top !== undefined && y <= D.top && oy > D.top) oy = D.top;
            a[j] = ox; a[j + 1] = oy; a[j + 2] = oz; }
          D.pa.needsUpdate = true; if (frameN % 3 === 0 || D.n < 6000) D.geo.computeVertexNormals(); }
        fixSeam(seam);
      };
      const pose = (x) => { pH.quaternion.setFromAxisAngle(ax, -curve('hip', x) * Math.PI / 180); pK0.quaternion.setFromAxisAngle(ax, curve('knee', x) * Math.PI / 180); pA.quaternion.setFromAxisAngle(ax, -curve('ankle', x) * Math.PI / 180); leg.updateMatrixWorld(true); };
      const bones = []; for (const g of [thigh, shankRaw, foot]) g.children.forEach((m) => { if (m.userData?.real?.material && !Object.values(M).flat().includes(m) && !skins.includes(m)) bones.push(m); });
      return { leg, pH, pK0, pA, thigh, shankRaw, foot, M, skins, deformSkin, pose, pelvisB, bones, seat, seatTop };
    };
    const R = buildLeg(false), Lf = buildLeg(true);
    { // asiento y cintura del short en una sola pieza fija: en cada altura, el contorno convexo de las dos perneras; arriba, pretina y remate redondeado
      const cr = (o, a, b) => (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x);
      const hull = (list) => { const q = [...list].sort((a, b) => a.x - b.x || a.z - b.z), half = (arr) => { const h = []; for (const p of arr) { while (h.length >= 2 && cr(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } return h.slice(0, -1); }; return half(q).concat(half([...q].reverse())); };
      const N = 144, section = (r, k) => { const h = hull(r.pts.concat(Lf.seat[k].pts.map((p) => ({ x: 2 * MID - p.x, z: p.z })))); const zs = h.map((p) => p.z), cz = (Math.min(...zs) + Math.max(...zs)) / 2;
        return { y: r.y, cz, rad: Array.from({ length: N }, (_, i) => { const dx = Math.cos(i / N * Math.PI * 2), dz = Math.sin(i / N * Math.PI * 2); let best = 0; for (let j = 0; j < h.length; j++) { const a = h[j], b = h[(j + 1) % h.length], ex = b.x - a.x, ez = b.z - a.z, den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue; const ax = a.x - MID, az = a.z - cz, t = (ax * ez - az * ex) / den, u = (ax * dz - az * dx) / den; if (t > best && u >= -1e-6 && u <= 1 + 1e-6) best = t; } return best; }) }; };
      const body = R.seat.map(section).filter((q) => q.y > yC - .012), top = body[body.length - 1];
      const rows = body.map((q) => ({ y: q.y, cz: q.cz, rad: q.rad, k: 1.008 }));
      for (const [dy, k] of [[.05, 1.008], [.062, 1.026], [.14, 1.022], [.152, 1], [.148, .955], [.112, .93]]) rows.push({ y: R.seatTop + dy, cz: top.cz, rad: top.rad, k });
      const pos = [], idx = [], ringAt = (q) => { const o = pos.length / 3; for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; pos.push(MID + Math.cos(a) * q.rad[i] * q.k * (q.kx ?? 1), q.y, q.cz + Math.sin(a) * q.rad[i] * q.k * (q.kz ?? 1)); } return o; };
      const at = rows.map(ringAt), band = rows.findIndex((q) => q.k === 1.026), bandEnd = band + 1, marks = [];
      for (let v = 0; v < rows.length - 1; v++) { const start = idx.length; for (let i = 0; i < N; i++) { const a = at[v] + i, b = at[v] + (i + 1) % N, c2 = at[v + 1] + i, d = at[v + 1] + (i + 1) % N; idx.push(a, c2, b, b, c2, d); } marks.push([start, idx.length - start, v >= band - 1 && v <= bandEnd ? 1 : 0]); }
      const fan = (o, y, cz, up) => { const ci = pos.length / 3, start = idx.length; pos.push(MID, y, cz); for (let i = 0; i < N; i++) { const a = o + i, b = o + (i + 1) % N; if (up) idx.push(ci, b, a); else idx.push(ci, a, b); } marks.push([start, idx.length - start, up ? 1 : 0]); };
      fan(ringAt(rows[rows.length - 1]), R.seatTop + .1, top.cz, true); /* cintura abierta: borde de la pretina y fondo hundido */ fan(ringAt(rows[0]), rows[0].y, rows[0].cz, false);
      const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g2.setIndex(idx); for (const [st, n, m] of marks) g2.addGroup(st, n, m); g2.computeVertexNormals();
      const seatMesh = new THREE.Mesh(g2, [new THREE.MeshPhysicalMaterial({ color: '#1f2a3a', roughness: .72, sheen: .6, sheenColor: new THREE.Color('#5a6f8f'), side: THREE.DoubleSide }), new THREE.MeshPhysicalMaterial({ color: '#151d2a', roughness: .66, sheen: .5, sheenColor: new THREE.Color('#4a5d7a'), side: THREE.DoubleSide })]);
      seatMesh.castShadow = true; seatMesh.userData.cloth = true; scene.add(seatMesh); R.skins.push(seatMesh);
      const clipP = new THREE.Plane(V(0, -1, 0), yC + .015); for (const Lg of [R, Lf]) Lg.skins.filter((m) => !m.userData.cloth && m !== seatMesh).forEach((m) => { for (const mt of new Set([m.material, m.userData?.real?.material])) if (mt) { mt.clippingPlanes = [clipP]; mt.needsUpdate = true; } }); }
    const { pH, pK0, pA, thigh, shankRaw, foot, M } = R;
    const opp = (x) => (x + 50) % 100; // la otra pierna va medio ciclo desfasada
    const deformSkin = () => { R.deformSkin(); Lf.deformSkin(); };
    c.state.applyLayer = () => { for (const Lg of [R, Lf]) { Lg.skins.forEach((m) => (m.visible = S.layer === 'skin')); Object.values(Lg.M).flat().forEach((m) => (m.visible = S.layer === 'muscle' || (S.layer === 'skin' && xray.k > .05))); Lg.pelvisB.concat(Lg.bones).forEach((m) => (m.visible = S.layer !== 'skin' || xray.k > .05)); } };
    c.state.applyLayer();
    // postura según el porcentaje del ciclo
    const pose = (x) => { R.pose(x); Lf.pose(opp(x)); };
    // suelo: punto más bajo del pie a lo largo del ciclo; banda que avanza a la velocidad del pie en apoyo
    const fbb = G.foot.boundingBox, corners = []; for (const x of [fbb.min.x, fbb.max.x]) for (const y of [fbb.min.y, fbb.max.y]) for (const z of [fbb.min.z, fbb.max.z]) corners.push(V(x, y, z));
    const footLow = () => corners.reduce((m, p) => Math.min(m, foot.localToWorld(p.clone()).y), 1e9);
    let floorY = 1e9; for (let x = 0; x < 100; x += 2) { pose(x); floorY = Math.min(floorY, footLow()); }
    pose(5); const z0 = pA.getWorldPosition(V(0, 0, 0)).z; pose(45); const z1 = pA.getWorldPosition(V(0, 0, 0)).z; const stanceDz = Math.abs(z0 - z1);
    const floor = gridFloor('#ffb020', 60, floorY - .01); scene.add(floor);
    const shadowY = floorY; scene.traverse((o) => { if (o.material && o.material.isShadowMaterial) o.position.y = shadowY; });
    // monitor: ángulos articulares
    const mon = c.side({ es: 'Ángulos articulares', en: 'Joint angles' }, 130);
    const g = mon.ctx, W = mon.canvas.width, Hh = mon.canvas.height;
    const drawChart = (x) => {
      g.clearRect(0, 0, W, Hh); const y = (deg) => Hh * .88 - (deg + 20) / 90 * Hh * .8;
      g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(0, 0, W * .6, Hh); // apoyo
      g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1; g.beginPath(); for (const d of [-20, 0, 20, 40, 60]) { g.moveTo(0, y(d)); g.lineTo(W, y(d)); } g.stroke();
      g.fillStyle = 'rgba(255,255,255,.45)'; g.font = '600 20px "Manrope Variable",system-ui'; g.fillText(lang === 'en' ? 'stance' : 'apoyo', 10, 24); g.fillText(lang === 'en' ? 'swing' : 'balanceo', W * .62, 24);
      for (const [k, col] of [['hip', C.hip], ['knee', C.knee], ['ankle', C.ankle]]) { g.strokeStyle = col; g.lineWidth = 3.5; g.beginPath(); for (let i = 0; i <= 100; i++) { const px = i / 100 * W, py = y(curve(k, i)); i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke();
        g.fillStyle = col; g.beginPath(); g.arc(x / 100 * W, y(curve(k, x)), 7, 0, 7); g.fill(); }
      g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(x / 100 * W, 0); g.lineTo(x / 100 * W, Hh); g.stroke();
    };
    // etiquetas
    c.label({ es: 'Cadera', en: 'Hip' }, null, pH, C.hip);
    c.label({ es: 'Rodilla', en: 'Knee' }, null, thigh.localToWorld(K.clone()) && pK0, C.knee);
    c.label({ es: 'Tobillo', en: 'Ankle' }, null, pA, C.ankle);
    const lq = new THREE.Object3D(); lq.position.copy(G.rectus.boundingSphere.center).add(V(0, 0, .45)); thigh.add(lq);
    const lc = new THREE.Object3D(); lc.position.copy(G.calf.boundingSphere.center).add(V(0, 0, -.45)); shankRaw.add(lc);
    const lt = new THREE.Object3D(); lt.position.copy(G.tibAnt.boundingSphere.center).add(V(0, 0, .4)); shankRaw.add(lt);
    c.label({ es: 'Cuádriceps', en: 'Quadriceps' }, null, lq, C.mus);
    c.label({ es: 'Pantorrilla', en: 'Calf' }, null, lc, C.mus);
    c.label({ es: 'Tibial anterior', en: 'Tibialis anterior' }, null, lt, C.mus);
    let lastPhase = '';
    c.onFrame((dt) => {
      const T = 120 / S.cadence; // segundos por ciclo (dos pasos)
      S.cyc = (S.cyc + dt / T * 100) % 100; const x = S.cyc;
      pose(x);
      if (S.layer !== 'bone' || xray.k > .05) deformSkin();
      if (S.layer === 'skin') c.state.applyLayer();
      { const op = 1 - .8 * xray.k, tr = op < .999; for (const Lg of [R, Lf]) for (const m of Lg.skins) if (m.userData.cloth) for (const mt of m.material) { if (mt.transparent !== tr) { mt.transparent = tr; mt.needsUpdate = true; } mt.opacity = op; mt.depthWrite = op > .6; } } // en rayos X la tela también se vuelve translúcida
      floor.position.z = (floor.position.z - dt * stanceDz / (.4 * T)) % 5; // la banda acompaña al pie de apoyo
      const act = { quads: EMG.quads(x), hams: EMG.hams(x), calf: EMG.calf(x), tibA: EMG.tibA(x), medial: EMG.medial(x), fib: EMG.fib(x), glut: EMG.glut(x) };
      for (const [k, arr] of Object.entries(M)) arr.forEach((m) => { m.userData.real.material.emissiveIntensity = .24 * act[k]; m.userData.mat.uniforms.uBoost.value = act[k] * .2; });
      const xo = opp(x), act2 = { quads: EMG.quads(xo), hams: EMG.hams(xo), calf: EMG.calf(xo), tibA: EMG.tibA(xo), medial: EMG.medial(xo), fib: EMG.fib(xo), glut: EMG.glut(xo) };
      for (const [k, arr] of Object.entries(Lf.M)) arr.forEach((m) => { m.userData.real.material.emissiveIntensity = .24 * act2[k]; m.userData.mat.uniforms.uBoost.value = act2[k] * .2; });
      drawChart(x);
      const ph = phaseName(x); mon.right.textContent = ph;
      if (ph !== lastPhase) { lastPhase = ph; if (x < 2) c.sound.thump(70, .08, .12); }
      c.state.mPh?.(Math.round(x));
    });
  }
});
