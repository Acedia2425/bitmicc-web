// BeeT acompaña el scroll: viaja entre los elementos .hueco de cada sección, gira y cambia de pose.
import { DirectionalLight, Euler, HemisphereLight, NoToneMapping, PerspectiveCamera, PMREMGenerator, Quaternion, Scene, WebGLRenderer } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { borde, Color, crearBeet, mat } from './beet-modelo.js';

const PI2 = Math.PI * 2, mezcla = (a, b, t) => a + (b - a) * t, suave = t => t * t * (3 - 2 * t), tope = (v, a, b) => Math.min(b, Math.max(a, v));

// d = brazo derecho de BeeT (a la izquierda de quien mira), i = izquierdo. [hombroX, hombroZ, codoX, codoZ, manoZ, dedos]
// giro: orientación acumulada; las vueltas completas ocurren al pasar de una pantalla a otra.
const POSES = {
  llave:    { giro: -.32, d: [-.35, -.62, -.25, -1.6, 0, 1.5], i: [0, .8, -.15, -1.85, 0, 1.3], alto: 4.15, ancho: 3.1, vuelo: 0, inclina: 0, mira: .1, obj: { llave: 1 } },
  equipo:   { giro: .22 + PI2, d: [-.35, -.62, -.25, -1.6, 0, 1.5], i: [-.6, .8, -.55, .6, 0, .2], alto: 4.15, ancho: 4.5, x: -.62, vuelo: 0, inclina: 0, mira: .3, obj: { llave: 1, equipo: 1 } },
  software: { giro: -.12 + PI2, d: [-.75, -.42, -.95, -.1, 0, .35], i: [-.75, .42, -.95, .1, 0, .35], alto: 4.3, ancho: 4.9, vuelo: .22, inclina: .05, mira: 0, obj: { software: 1 } },
  web:      { giro: .28 + PI2 * 2, d: [0, -.8, -.15, 1.85, 0, 1.3], i: [-.55, 1.0, -.35, .4, 0, .15], alto: 4.4, ancho: 4.7, x: -.85, vuelo: .3, inclina: .1, mira: .32, obj: { web: 1 } },
  escudo:   { giro: -.25 + PI2 * 2, d: [-.4, -.85, -.1, -1.75, 0, .9], i: [-.13, .3, -1.0, -.3, 0, 1.5], alto: 4.15, ancho: 3.1, vuelo: 0, inclina: 0, mira: 0, obj: { escudo: 1 } },
  vuela:    { giro: -.45 + PI2 * 3, d: [.2, -.5, -.3, -.2, 0, .6], i: [-.2, 1.35, -.1, 1.25, 0, .05], alto: 4.3, ancho: 3.4, vuelo: .25, inclina: .16, mira: -.1, obj: {} },
  saluda:   { giro: .3 + PI2 * 3, d: [0, -.8, -.15, 1.85, 0, 1.3], i: [-.2, 1.25, -.1, 1.4, 0, .02], alto: 4.15, ancho: 3.1, vuelo: 0, inclina: 0, mira: .1, obj: {} },
};

export function iniciar({ alListo } = {}) {
  const lienzo = document.createElement('canvas'); lienzo.className = 'beet3d'; lienzo.setAttribute('aria-hidden', 'true');
  const gl = new WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true, powerPreference: 'low-power' });
  gl.toneMapping = NoToneMapping; // conserva los colores de la marca
  const escena = new Scene(), camara = new PerspectiveCamera(18, 1, 1, 100), D = 30; camara.position.z = D;
  const pm = new PMREMGenerator(gl); escena.environment = pm.fromScene(new RoomEnvironment(), .04).texture; escena.environmentIntensity = .38; pm.dispose();
  const luz = new DirectionalLight(0xffffff, 2.1); luz.position.set(-3, 5, 7); escena.add(luz);
  const contra = new DirectionalLight(0xbff5ec, 1.6); contra.position.set(5, 3, -6); escena.add(contra, new HemisphereLight(0xffffff, 0xffc83a, .9));
  const b = crearBeet(); escena.add(b.raiz);

  let W = 0, H = 0, paradas = [], calidad = 1, lentos = 0;
  const desde = el => { let x = 0, y = 0; for (let e = el; e; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return { x, y }; };
  function medir() {
    W = document.documentElement.clientWidth; H = innerHeight;
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, W < 760 ? 1.75 : 2) * calidad); gl.setSize(W, H, false);
    camara.aspect = W / H; camara.updateProjectionMatrix();
    paradas = [...document.querySelectorAll('.hueco[data-pose]')].map(h => {
      const s = h.closest('.slide'), o = desde(h), a = desde(s), pose = POSES[h.dataset.pose], w = h.offsetWidth, alto = h.offsetHeight;
      const px = Math.min(alto * .97 / pose.alto, w * 1.04 / pose.ancho); // píxeles por unidad del modelo
      return { pose, px, x: o.x + w / 2 + (pose.x || 0) * px, pie: o.y - a.y + Math.min(alto * .985, (alto + pose.alto * px) / 2), // centrado si lo limita el ancho
        ini: a.y, fin: a.y + Math.max(0, s.offsetHeight - H), oscuro: s.dataset.fondo === 'oscuro' };
    });
  }

  const recta = new Quaternion().setFromEuler(new Euler(-.12, 0, .16)), giroMano = new Quaternion();
  const claro = new Color(0xfbc21a), tinta = new Color(0x0d191b), act = {}; let t = null, asentada = document.readyState === 'complete', puntero = 0, punteroY = 0, mx = 0, my = 0;
  const objetivo = y => {
    let i = 0; while (i < paradas.length - 1 && y >= paradas[i + 1].ini) i++;
    const p = paradas[i], q = paradas[i + 1];
    return q && y > p.fin ? i + (y - p.fin) / Math.max(1, q.ini - p.fin) : i;
  };

  function dibujar(ms, dt) {
    const y = scrollY, meta = objetivo(y);
    t = t === null || !asentada ? meta : mezcla(t, meta, 1 - Math.exp(-dt * 9)); if (Math.abs(meta - t) < .0005) t = meta;
    const i = tope(Math.floor(t), 0, paradas.length - 1), P = paradas[i], Q = paradas[Math.min(i + 1, paradas.length - 1)], f = suave(tope(t - i, 0, 1)), viaje = Math.sin(f * Math.PI);
    const a = P.pose, c = Q.pose, seg = ms / 1000, m = k => mezcla(a[k] || 0, c[k] || 0, f), num = (k, n) => mezcla(a[k][n], c[k][n], f);
    // Dentro de una sección más alta que la ventana, BeeT se mueve con ella
    const corr = s => tope(y, s.ini, s.fin) - s.ini, extra = y > paradas.at(-1).fin ? y - paradas.at(-1).fin : 0;
    const X = mezcla(P.x, Q.x, f), pie = mezcla(P.pie - corr(P), Q.pie - corr(Q), f) - extra, px = mezcla(P.px, Q.px, f) * (1 - viaje * .1);
    const u = 2 * D * Math.tan(camara.fov * Math.PI / 360) / H, k = px * u;
    b.raiz.position.set((X - W / 2) * u, (H / 2 - pie) * u, 0); b.raiz.scale.setScalar(k);

    const vuelo = m('vuelo') + viaje * .55, flota = tope(vuelo * 4, 0, 1);
    b.cuerpo.position.y = vuelo + Math.sin(seg * 2.1) * .05 * flota;
    b.cuerpo.rotation.set(m('inclina') + viaje * .16, m('giro'), Math.sin(seg * 1.3) * .02 * flota - viaje * .12 * Math.sign(Q.x - P.x));
    mx = mezcla(mx, puntero, 1 - Math.exp(-dt * 6)); my = mezcla(my, punteroY, 1 - Math.exp(-dt * 6));
    b.cuello.rotation.set(my * .14 - m('inclina') * .7 + Math.sin(seg * 1.6) * .012, m('mira') + mx * .3, Math.sin(seg * .9) * .02);
    b.torso.scale.y = 1 + Math.sin(seg * 1.8) * .005;
    const saluda = mezcla(a === POSES.saluda || a === POSES.vuela ? 1 : 0, c === POSES.saluda || c === POSES.vuela ? 1 : 0, f);
    const teclea = mezcla(a.obj.software || 0, c.obj.software || 0, f);
    for (const L of ['d', 'i']) {
      const z = b.brazos[L], s = L === 'd' ? -1 : 1, ola = L === 'i' ? Math.sin(seg * 5) * .28 * saluda : 0, tec = Math.sin(seg * 11 + (L === 'd' ? 0 : 2)) * .07 * teclea;
      z.hombro.rotation.set(num(L, 0), 0, num(L, 1) + s * Math.sin(seg * 1.8) * .015); z.codo.rotation.set(num(L, 2) + tec, 0, num(L, 3) + ola);
      z.g.rotation.z = num(L, 4); const cur = num(L, 5);
      z.dedos.forEach((d, n) => d.rotation.set(-cur * 1.25, 0, (n - 1) * .16 * (1 - tope(cur, 0, 1)))); z.pulgar.rotation.set(-.35 - cur * .5, 0, -s * (.95 - cur * .5));
      const q = b.piernas[L]; q.cadera.rotation.set(flota * (L === 'd' ? .28 : -.12) + Math.sin(seg * 2 + (L === 'd' ? 0 : 1.4)) * .07 * flota, 0, s * mezcla(.13, .06, flota)); q.rodilla.rotation.set(flota * (L === 'd' ? .55 : .75), 0, -s * .1 * (1 - flota));
    }
    // El puño y la llave quedan derechos y de frente aunque el antebrazo se mueva; la palma coincide con la muñeca
    const D1 = b.brazos.d; giroMano.copy(D1.hombro.quaternion).multiply(D1.codo.quaternion).multiply(D1.g.quaternion).invert();
    b.agarre.quaternion.copy(giroMano).multiply(recta);
    b.agarre.position.set(0, 0, .15).applyQuaternion(b.agarre.quaternion); b.agarre.position.y -= .1;
    for (const [n, o] of Object.entries(b.objetos)) {
      const e = mezcla(a.obj[n] || 0, c.obj[n] || 0, a.obj[n] && c.obj[n] ? f : a.obj[n] ? tope(f * 2.6, 0, 1) : tope(f * 2.6 - 1.6, 0, 1)); // aparecen al llegar, no a mitad del giro
      o.visible = e > .01; const tam = Math.max(e, .001), pantallas = o.children.filter(h => h.userData.y);
      if (!pantallas.length) o.scale.setScalar(tam);
      pantallas.forEach((h, j) => { h.scale.setScalar(tam); h.position.y = h.userData.y + Math.sin(seg * 1.4 + j * 1.9) * .045; }); // cada una crece en su lugar
    }
    b.agarre.visible = b.objetos.llave.visible; b.brazos.d.abierta.visible = !b.agarre.visible;
    const aleteo = Math.sin(seg * mezcla(3, 34, flota)) * mezcla(.05, .24, flota);
    for (const w of b.alas) { w.arriba.rotation.y = .32 + aleteo; w.abajo.rotation.y = .4 + aleteo * .8; }
    b.antenas.forEach((n, j) => { n.rotation.set(Math.sin(seg * 2.2 + j) * .05 - viaje * .25, 0, Math.sin(seg * 1.7 + j * 2) * .04); });
    const ciclo = seg % 4.2, parp = ciclo < .16 ? Math.abs(ciclo - .08) / .08 : 1; for (const o of b.ojos) o.scale.y = mezcla(.08, 1, parp);
    b.sombra.scale.set(1.15 - vuelo * .5, .62 - vuelo * .3, 1); mat.sombra.opacity = mezcla(P.oscuro ? .34 : .16, Q.oscuro ? .34 : .16, f) * (1 - tope(vuelo * .9, 0, .7));
    borde.color.lerpColors(P.oscuro ? claro : tinta, Q.oscuro ? claro : tinta, f);
    gl.render(escena, camara);
  }

  // Mientras la página termina de cargar (y salta a su sección), BeeT ya está en su lugar en vez de volar hasta allá
  if (!asentada) addEventListener('load', () => { medir(); setTimeout(() => { asentada = true; }, 300); });
  let antes = 0, cuadro = 0;
  const ciclo = ms => {
    cuadro = requestAnimationFrame(ciclo);
    const d = ms - antes; antes = ms;
    // Si el equipo no da abasto (varios cuadros seguidos de más de 30 ms), baja la resolución. Más de 200 ms es una pestaña en pausa: no cuenta.
    lentos = d > 30 && d < 200 ? lentos + 1 : Math.max(0, lentos - 1);
    if (lentos > 45 && calidad > .6) { calidad *= .75; lentos = 0; medir(); }
    dibujar(ms, Math.min(.05, d / 1000 || .016));
  };
  const andar = si => { cancelAnimationFrame(cuadro); if (si) cuadro = requestAnimationFrame(ciclo); };
  medir(); document.body.append(lienzo);
  new ResizeObserver(medir).observe(document.documentElement); addEventListener('resize', medir); document.fonts?.ready.then(medir);
  document.addEventListener('visibilitychange', () => andar(!document.hidden));
  if (matchMedia('(hover:hover)').matches) addEventListener('pointermove', e => { puntero = e.clientX / W * 2 - 1; punteroY = e.clientY / H * 2 - 1; }, { passive: true });
  dibujar(performance.now(), .016); andar(!document.hidden); alListo?.();
  return { medir, dibujar };
}
