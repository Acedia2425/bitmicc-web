// Modelo 3D de BeeT, hecho con geometría propia (sin archivos externos).
// Pies en y=0, punta de las antenas en y≈4. Mira hacia +z.
import {
  BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CapsuleGeometry, CatmullRomCurve3, CircleGeometry, Color, ConeGeometry,
  CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, Path, Shape, SphereGeometry,
  SRGBColorSpace, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const vinilo = (color, extra = {}) => new MeshPhysicalMaterial({ color, roughness: .5, clearcoat: .35, clearcoatRoughness: .35, ...extra });
export const mat = {
  amarillo: vinilo(0xffbe0d), negro: vinilo(0x0d191b, { roughness: .42, clearcoat: .7 }), naranja: vinilo(0xf39200),
  metal: vinilo(0xb4bebf, { metalness: .55, roughness: .3 }), menta: vinilo(0x5cc4b6), blanco: vinilo(0xffffff),
  ala: new MeshPhysicalMaterial({ color: 0x4fb3a6, roughness: .4, clearcoat: .4, transparent: true, opacity: .93, side: DoubleSide }),
  ojo: new MeshBasicMaterial({ color: 0x7fe0d2 }), brillo: new MeshBasicMaterial({ color: 0xc9f5ee }),
  sombra: new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .16, depthWrite: false }),
};

// Contorno de historieta: solo la silueta, detrás de todo. Negro sobre fondos claros, amarillo sobre oscuros.
export const borde = new MeshBasicMaterial({ color: 0x0d191b, side: BackSide, depthWrite: false });
borde.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * .034;'); };

// Normales continuas para que el contorno no se abra en los cantos rectos
const paraBorde = geo => {
  if (/Sphere|Capsule|Torus|Tube/.test(geo.type)) return geo;
  const g = new BufferGeometry(); g.setAttribute('position', geo.getAttribute('position').clone()); if (geo.index) g.setIndex(geo.index.clone());
  const u = mergeVertices(g, 1e-3); u.computeVertexNormals(); return u;
};
const pieza = (geo, material, padre, { p, r, e, silueta = true } = {}) => {
  const m = new Mesh(geo, material);
  if (p) m.position.set(...p); if (r) m.rotation.set(...r); if (e) m.scale.set(...e);
  if (silueta) { const b = new Mesh(paraBorde(geo), borde); b.renderOrder = -1; m.add(b); }
  padre.add(m); return m;
};
const grupo = (padre, x = 0, y = 0, z = 0) => { const g = new Group(); g.position.set(x, y, z); padre.add(g); return g; };
const bola = (r, w = 32, h = 24) => new SphereGeometry(r, w, h);
const tubo = (pts, r, n = 40) => new TubeGeometry(new CatmullRomCurve3(pts.map(v => new Vector3(...v))), n, r, 12);

// Parche redondeado que se pega a la esfera unitaria (visor, ojos)
const enEsfera = (lon, lat, R) => [Math.cos(lat) * Math.sin(lon) * R, Math.sin(lat) * R, Math.cos(lat) * Math.cos(lon) * R];
function parche(ancho, alto, radio, R, fondo, lon0 = 0, lat0 = 0) {
  const borde = [], paso = 10;
  for (const [cx, cy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]])
    for (let i = 0; i <= paso; i++) { const a = (a0 + i / paso) * Math.PI / 2; borde.push([cx * (ancho - radio) + Math.cos(a) * radio, cy * (alto - radio) + Math.sin(a) * radio]); }
  // Puntos intermedios en los tramos rectos, para que sigan la curva de la cabeza
  for (let i = borde.length - 1; i >= 0; i--) {
    const [x0, y0] = borde[i], [x1, y1] = borde[(i + 1) % borde.length], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / .06);
    for (let j = n - 1; j > 0; j--) borde.splice(i + 1, 0, [x0 + (x1 - x0) * j / n, y0 + (y1 - y0) * j / n]);
  }
  const N = borde.length, anillos = 14, pos = [], idx = [];
  pos.push(...enEsfera(lon0, lat0, R));
  for (let k = 1; k <= anillos + 1; k++) for (const [x, y] of borde) {
    const s = Math.min(k / anillos, 1), rr = k > anillos ? fondo : R - (k === anillos ? .012 : 0);
    pos.push(...enEsfera(lon0 + x * s, lat0 + y * s, rr));
  }
  for (let i = 0; i < N; i++) idx.push(0, 1 + i, 1 + (i + 1) % N);
  for (let k = 0; k < anillos; k++) for (let i = 0; i < N; i++) { const a = 1 + k * N + i, b = 1 + k * N + (i + 1) % N, c = a + N, d = b + N; idx.push(a, c, b, b, c, d); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

const lienzo = (w, h, dibujar) => { const c = document.createElement('canvas'); c.width = w; c.height = h; dibujar(c.getContext('2d'), w, h); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; };

function texturaPecho() {
  return lienzo(1024, 256, (g, w, h) => {
    g.fillStyle = '#ffbe0d'; g.fillRect(0, 0, w, h);
    g.strokeStyle = g.fillStyle = '#0d191b'; g.lineWidth = 11; g.lineJoin = 'round';
    const c = w / 2, linea = (...p) => { g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](c + x, y)); g.stroke(); }, nodo = (x, y, r = 17) => { g.beginPath(); g.arc(c + x, y, r, 0, 7); g.fill(); };
    linea([0, 0], [0, 150]); nodo(0, 160); linea([38, 84], [84, 84]); nodo(92, 84);
    linea([-120, 150], [-86, 150], [-86, 104], [-50, 104]); g.fillRect(c - 66, 72, 40, 22);
    g.fillRect(c + 44, 132, 36, 36); linea([78, 150], [108, 192], [190, 180]); g.fillRect(c + 50, 196, 22, 22);
  });
}

function formaAla(l, a) {
  const s = new Shape(); s.moveTo(0, 0); s.bezierCurveTo(l * .22, a * .75, l * .78, a * 1.15, l, a * .52); s.bezierCurveTo(l * 1.12, a * .05, l * .72, -a * .5, 0, 0); return s;
}
function ala(padre, l, a, circuito) {
  const s = formaAla(l, a);
  pieza(new ExtrudeGeometry(s, { depth: .02, bevelEnabled: false, curveSegments: 28 }), mat.ala, padre, { silueta: false });
  const pts = s.getSpacedPoints(48).slice(0, -1).map(q => new Vector3(q.x, q.y, .01));
  pieza(new TubeGeometry(new CatmullRomCurve3(pts, true), 90, .045, 10, true), mat.negro, padre);
  if (circuito) for (const z of [.04, -.02]) {
    const t = new Path(); t.moveTo(l * .16, a * .12); [[.4, .2], [.5, .38], [.62, .38]].forEach(([x, y]) => t.lineTo(l * x, a * y));
    pieza(tubo(t.getSpacedPoints(12).map(q => [q.x, q.y, z]), .016, 24), mat.brillo, padre, { silueta: false });
    pieza(new BoxGeometry(.13, .13, .02), mat.brillo, padre, { p: [l * .68, a * .4, z], silueta: false });
    pieza(tubo([[l * .73, a * .44, z], [l * .8, a * .5, z], [l * .9, a * .52, z]], .016, 10), mat.brillo, padre, { silueta: false });
  }
}

function mano(padre) {
  const g = grupo(padre, 0, -.46, 0), abierta = grupo(g), dedos = [];
  pieza(bola(.155), mat.negro, abierta, { e: [1, 1.05, .8], p: [0, -.04, 0] });
  for (const x of [-.09, 0, .09]) {
    const d = grupo(abierta, x, -.14, 0); pieza(new CapsuleGeometry(.052, .13, 6, 14), mat.negro, d, { p: [0, -.08, 0] }); dedos.push(d);
  }
  const pulgar = grupo(abierta, 0, -.02, .06); pieza(new CapsuleGeometry(.052, .12, 6, 14), mat.negro, pulgar, { p: [0, -.09, .02] });
  return { g, abierta, dedos, pulgar };
}
// Puño cerrado alrededor de un mango vertical que pasa por el origen: palma detrás, dedos por delante.
function puno(padre) {
  const g = grupo(padre), dedo = (pts, r) => {
    pieza(tubo(pts, r, 28), mat.negro, g);
    for (const p of [pts[0], pts.at(-1)]) pieza(bola(r, 16, 12), mat.negro, g, { p });
  };
  pieza(bola(.165), mat.negro, g, { p: [-.01, 0, -.15], e: [1, 1.12, .62] });
  [.13, .043, -.043, -.13].forEach((y, i) => {
    const s = i === 3 ? .92 : 1; // meñique algo más corto
    dedo([[-.1, y, -.13], [-.15 * s, y, -.03], [-.12 * s, y, .075], [-.02, y, .115], [.075 * s, y, .095]], .05 * s);
  });
  dedo([[.08, .02, -.14], [.142, .07, -.05], [.135, .15, .035], [.07, .215, .085]], .052);
  return g;
}
function brazo(padre, lado) {
  const hombro = grupo(padre, lado * .5, 1.82, 0);
  pieza(bola(.155), mat.negro, hombro);
  pieza(new CapsuleGeometry(.118, .34, 8, 20), mat.negro, hombro, { p: [0, -.22, 0] });
  const codo = grupo(hombro, 0, -.45, 0);
  pieza(bola(.122), mat.negro, codo);
  pieza(new CapsuleGeometry(.112, .3, 8, 20), mat.negro, codo, { p: [0, -.21, 0] });
  return { hombro, codo, ...mano(codo) };
}
function pierna(padre, lado) {
  const cadera = grupo(padre, lado * .25, .95, 0);
  pieza(new CapsuleGeometry(.2, .26, 8, 20), mat.negro, cadera, { p: [lado * .03, -.18, 0] });
  const rodilla = grupo(cadera, lado * .06, -.4, 0);
  pieza(new CapsuleGeometry(.17, .24, 8, 20), mat.negro, rodilla, { p: [lado * .02, -.15, 0] });
  pieza(bola(.24), mat.negro, rodilla, { p: [lado * .05, -.39, .1], e: [1, .68, 1.42] });
  return { cadera, rodilla };
}

const perfil = [[.78, .3], [.86, .42], [.98, .5], [1.12, .55], [1.26, .565], [1.4, .56], [1.55, .54], [1.7, .5], [1.84, .43], [1.95, .34], [2.12, .26]];
const radioEn = y => { for (let i = 1; i < perfil.length; i++) if (y <= perfil[i][0]) { const [a, ra] = perfil[i - 1], [b, rb] = perfil[i], t = (y - a) / (b - a); return ra + (rb - ra) * (t * t * (3 - 2 * t) * .35 + t * .65); } return .26; };
const banda = (y0, y1, extra = 0) => new LatheGeometry(Array.from({ length: 13 }, (_, i) => { const y = y0 + (y1 - y0) * i / 12; return new Vector2(radioEn(y) + extra, y); }), 56, -Math.PI);

function llave(padre) {
  const g = grupo(padre);
  pieza(new CapsuleGeometry(.075, .72, 6, 16), mat.metal, g, { e: [1, 1, .62] });
  pieza(new TorusGeometry(.14, .058, 14, 32), mat.metal, g, { p: [0, -.5, 0] });
  const s = new Shape(), R = .27, a = .42;
  s.absarc(0, 0, R, Math.PI / 2 + a, Math.PI / 2 - a + Math.PI * 2, false);
  s.lineTo(R * Math.sin(a) * .95, .03); s.absarc(0, .02, R * Math.sin(a) * .95, 0, -Math.PI, true);
  pieza(new ExtrudeGeometry(s, { depth: .07, bevelEnabled: true, bevelSize: .018, bevelThickness: .018, bevelSegments: 3, curveSegments: 24 }), mat.metal, g, { p: [0, .62, -.035] });
  return g;
}
function escudo(padre) {
  const g = grupo(padre);
  const f = k => { const s = new Shape(); s.moveTo(0, .56 * k); s.bezierCurveTo(.16 * k, .44 * k, .32 * k, .4 * k, .46 * k, .39 * k); s.bezierCurveTo(.5 * k, -.1 * k, .3 * k, -.42 * k, 0, -.6 * k); s.bezierCurveTo(-.3 * k, -.42 * k, -.5 * k, -.1 * k, -.46 * k, .39 * k); s.bezierCurveTo(-.32 * k, .4 * k, -.16 * k, .44 * k, 0, .56 * k); return s; };
  const o = d => ({ depth: d, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 3, curveSegments: 20 });
  pieza(new ExtrudeGeometry(f(1), o(.08)), mat.menta, g);
  pieza(new ExtrudeGeometry(f(.8), o(.05)), mat.negro, g, { p: [0, 0, .07], silueta: false });
  const v = new Shape(); [[-.2, .02], [-.12, .1], [-.04, .01], [.16, .22], [.23, .14], [-.04, -.16]].forEach(([x, y], i) => v[i ? 'lineTo' : 'moveTo'](x, y));
  pieza(new ExtrudeGeometry(v, { ...o(.03), bevelSize: .015 }), mat.amarillo, g, { p: [0, -.02, .14], silueta: false });
  return g;
}

// Pantallas flotantes: marco redondeado con un dibujo dentro
function caja(w, h, r) { const s = new Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; }
function pantalla(padre, w, h, dibujar) {
  const g = grupo(padre);
  pieza(new ExtrudeGeometry(caja(w + .12, h + .12, .13), { depth: .07, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 3 }), mat.negro, g, { p: [0, 0, -.09] });
  const t = lienzo(Math.round(w * 420), Math.round(h * 420), dibujar);
  pieza(new BoxGeometry(w, h, .01), new MeshBasicMaterial({ map: t }), g, { p: [0, 0, .008], silueta: false });
  return g;
}
const red = (g, x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const dibujos = {
  equipo(g, w, h) { // diagnóstico correcto
    red(g, 0, 0, w, h, 0, '#d6f0eb');
    g.lineWidth = h * .05; g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#1e484d'; g.beginPath();
    [[.08, .74], [.26, .74], [.34, .56], [.44, .9], [.52, .74], [.92, .74]].forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * w, y * h)); g.stroke();
    g.fillStyle = '#fbce19'; g.beginPath(); g.arc(w / 2, h * .32, h * .22, 0, 7); g.fill();
    g.strokeStyle = '#0d191b'; g.beginPath(); g.moveTo(w / 2 - h * .1, h * .32); g.lineTo(w / 2 - h * .02, h * .4); g.lineTo(w / 2 + h * .11, h * .24); g.stroke();
  },
  codigo(g, w, h) {
    red(g, 0, 0, w, h, 0, '#14282b');
    const f = h / 9.5, c = ['#fbce19', '#7fe0d2', '#ffffff', '#f39200'];
    [[0, .3, 0, .2, 2], [1, .22, 1, .34, 2], [2, .4, 2, .12, 0], [2, .18, 3, .3, 1], [2, .26, 1, .2, 2], [1, .14, 0], [1, .36, 2, .22, 1], [0, .12, 0]].forEach(([s, a, ca, b, cb], i) => {
      const y = f * (i + 1), x = w * (.08 + s * .09); red(g, x, y, w * a, f * .5, f * .25, c[ca]); if (b) red(g, x + w * (a + .04), y, w * b, f * .5, f * .25, c[cb]);
    });
  },
  datos(g, w, h) {
    red(g, 0, 0, w, h, 0, '#ffffff');
    [.35, .55, .45, .75, .9].forEach((v, i) => red(g, w * (.1 + i * .165), h * (.9 - v * .75), w * .115, h * v * .75, w * .02, i === 4 ? '#fbce19' : '#1e484d'));
  },
  modulos(g, w, h) {
    red(g, 0, 0, w, h, 0, '#fbce19'); g.strokeStyle = '#0d191b'; g.lineWidth = h * .035; const n = [[.5, .24], [.22, .74], [.5, .74], [.78, .74]];
    g.beginPath(); for (const [x, y] of n.slice(1)) { g.moveTo(w * .5, h * .24); g.lineTo(w * .5, h * .49); g.lineTo(w * x, h * .49); g.lineTo(w * x, h * y); } g.stroke();
    n.forEach(([x, y], i) => red(g, w * x - h * .13, h * y - h * .12, h * .26, h * .24, h * .05, i ? '#ffffff' : '#0d191b'));
  },
  web(g, w, h) {
    red(g, 0, 0, w, h, 0, '#ffffff'); red(g, 0, 0, w, h * .12, 0, '#e3eae8');
    ['#f39200', '#fbce19', '#5cc4b6'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(w * (.05 + i * .045), h * .06, h * .022, 0, 7); g.fill(); });
    red(g, w * .24, h * .032, w * .6, h * .056, h * .03, '#ffffff'); red(g, 0, h * .12, w, h * .48, 0, '#fbce19');
    red(g, w * .07, h * .22, w * .38, h * .06, h * .03, '#0d191b'); red(g, w * .07, h * .31, w * .28, h * .06, h * .03, '#0d191b'); red(g, w * .07, h * .44, w * .2, h * .085, h * .03, '#0d191b');
    const X = w * .74, Y = h * .37, R = h * .17; g.fillStyle = '#f3b000'; g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(X + R * Math.sin(i * Math.PI / 3), Y + R * Math.cos(i * Math.PI / 3)); g.fill();
    g.fillStyle = '#0d191b'; g.beginPath(); [[.2, -.75], [-.45, .15], [-.05, .15], [-.2, .75], [.45, -.15], [.05, -.15]].forEach(([x, y]) => g.lineTo(X + x * R, Y + y * R)); g.fill();
    for (let i = 0; i < 3; i++) { red(g, w * (.07 + i * .3), h * .67, w * .26, h * .17, h * .02, i === 1 ? '#1e484d' : '#d6f0eb'); red(g, w * (.07 + i * .3), h * .88, w * .18, h * .035, h * .017, '#b9c5c2'); }
  },
};

export function crearBeet() {
  const raiz = new Group(), cuerpo = grupo(raiz), torso = grupo(cuerpo);
  // Tronco a franjas
  pieza(banda(.78, .98), mat.negro, torso); pieza(banda(.98, 1.14), mat.amarillo, torso); pieza(banda(1.14, 1.38, .006), mat.negro, torso);
  pieza(banda(1.38, 1.9), vinilo(0xffffff, { map: texturaPecho() }), torso); pieza(banda(1.9, 2.12), mat.negro, torso);
  // Abdomen y aguijón, atrás
  const cola = grupo(torso, 0, 1.12, -.36); cola.rotation.x = -2.2;
  const zona = (a, b, m) => pieza(new LatheGeometry(Array.from({ length: 11 }, (_, i) => { const t = a + (b - a) * i / 10; return new Vector2(Math.max(.001, .37 * Math.sqrt(Math.max(0, 1 - ((t - .32) / .46) ** 2))), t); }), 40), m, cola);
  zona(-.12, .22, mat.amarillo); zona(.22, .42, mat.negro); zona(.42, .6, mat.amarillo); zona(.6, .78, mat.negro);
  pieza(new ConeGeometry(.12, .34, 24), mat.negro, cola, { p: [0, .86, 0] });

  // Cabeza sobre esfera unitaria
  const cuello = grupo(torso, 0, 2.02, 0), cabeza = grupo(cuello, 0, .76, 0); cabeza.scale.set(.84, .77, .8);
  pieza(bola(1, 64, 48), mat.amarillo, cabeza);
  pieza(new SphereGeometry(1.03, 48, 14, 0, Math.PI * 2, 0, .6), mat.negro, cabeza, { r: [.1, 0, .05] });
  pieza(bola(.3), mat.negro, cabeza, { p: enEsfera(-.1, .96, .775), e: [1.25, 1.05, .9], silueta: false });
  pieza(bola(.2), mat.negro, cabeza, { p: enEsfera(-.27, .78, .865), e: [1.15, .95, .8], silueta: false });
  pieza(parche(1.08, .43, .2, 1.045, .97), mat.negro, cabeza);
  const ojos = [-1, 1].map(l => pieza(parche(.135, .25, .06, 1.062, 1.03, l * .41, 0), mat.ojo, cabeza, { silueta: false }));
  pieza(tubo(Array.from({ length: 9 }, (_, i) => { const x = -1 + i / 4; return enEsfera(x * .29, -.72 + x * x * .1, 1.012); }), .034, 32), mat.negro, cabeza, { silueta: false });
  for (const l of [-1, 1]) for (const [x, y] of [enEsfera(l * .29, -.62, 1.012)]) pieza(bola(.034, 12, 8), mat.negro, cabeza, { p: [x, y, enEsfera(l * .29, -.62, 1.012)[2]], silueta: false });
  const antenas = [-1, 1].map(l => {
    const a = grupo(cabeza, l * .25, .93, .02);
    pieza(tubo([[0, -.05, 0], [l * .06, .22, 0], [l * .2, .46, 0], [l * .32, .56, 0]], .05, 24), mat.negro, a);
    pieza(bola(.15), mat.negro, a, { p: [l * .34, .62, 0] }); return a;
  });
  // Audífonos
  for (const l of [-1, 1]) {
    const o = grupo(cabeza, l * .97, -.02, -.04); o.rotation.z = -l * Math.PI / 2;
    pieza(new CylinderGeometry(.33, .37, .2, 40), mat.negro, o); pieza(new TorusGeometry(.2, .05, 14, 36), mat.naranja, o, { p: [0, .1, 0], r: [Math.PI / 2, 0, 0], silueta: false });
    pieza(new CylinderGeometry(.13, .15, .12, 32), mat.negro, o, { p: [0, .1, 0], silueta: false });
  }
  // Alas
  const alas = [-1, 1].map(l => {
    const g = grupo(torso, l * .16, 1.72, -.42); g.scale.x = l; const arriba = grupo(g), abajo = grupo(g, 0, -.12, 0);
    arriba.rotation.set(0, .32, .72); abajo.rotation.set(0, .4, -.06); ala(arriba, 1.5, .52, true); ala(abajo, .95, .36, false); return { arriba, abajo };
  });
  const brazos = { d: brazo(torso, -1), i: brazo(torso, 1) }, piernas = { d: pierna(cuerpo, -1), i: pierna(cuerpo, 1) };
  // Objetos. La llave va dentro del puño; con otra cosa en la mano se usa la mano abierta.
  const agarre = grupo(brazos.d.g); puno(agarre);
  const objetos = { llave: llave(agarre), escudo: escudo(torso), equipo: grupo(cuerpo), software: grupo(cuerpo), web: grupo(cuerpo) };
  objetos.escudo.position.set(.34, 1.28, .78); objetos.escudo.rotation.set(-.06, .12, 0);
  const pone = (o, p, r) => { o.position.set(...p); o.rotation.set(...r); o.userData.y = p[1]; return o; };
  pone(pantalla(objetos.equipo, 1.25, .86, dibujos.equipo), [1.6, 2.02, .42], [0, -.42, 0]);
  pone(pantalla(objetos.software, 1.4, 1.05, dibujos.codigo), [-1.52, 2.45, .15], [0, .42, .03]);
  pone(pantalla(objetos.software, 1.05, .74, dibujos.datos), [1.5, 3.02, -.1], [0, -.4, -.03]);
  pone(pantalla(objetos.software, .95, .7, dibujos.modulos), [1.42, 1.42, .35], [0, -.45, .02]);
  pone(pantalla(objetos.web, 1.95, 1.4, dibujos.web), [1.62, 1.75, .3], [0, -.36, .02]);
  const sombra = new Mesh(new CircleGeometry(1, 48), mat.sombra); sombra.rotation.x = -Math.PI / 2; sombra.position.y = .012; sombra.scale.set(1.15, .62, 1); raiz.add(sombra);
  return { raiz, cuerpo, torso, cuello, cabeza, ojos, antenas, alas, brazos, piernas, objetos, agarre, sombra };
}
export { Color };
