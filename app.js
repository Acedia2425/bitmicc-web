{
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const barra = $('.barra'), menu = $('#menu'), abrir = $('.abrir'), puntos = $('.puntos');

  const slides = $$('.slide[id]'), quieto = matchMedia('(prefers-reduced-motion:reduce)'), movil = matchMedia('(max-width:760px)');
  let actual = 0;

  // La barra copia los colores de la sección que tiene debajo; los puntos, los de la sección central
  const pintar = (el, sec) => { const c = getComputedStyle(sec); for (const v of ['--bg', '--fg']) el.style.setProperty(v, c.getPropertyValue(v)); };
  const actualizar = () => {
    const en = y => slides.findLast(s => s.getBoundingClientRect().top <= y) || slides[0];
    const arriba = en(barra.offsetHeight / 2), medio = en(innerHeight / 2);
    actual = slides.indexOf(medio);
    medio.classList.add('vista');
    pintar(barra, arriba);
    if (!puntos) return;
    pintar(puntos, movil.matches ? arriba : medio);
    for (const a of $$('.puntos a, #menu a')) a.hash === '#' + medio.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
    for (const b of $$('[data-paso]', puntos)) b.disabled = !slides[actual + Number(b.dataset.paso)];
  };
  if (slides.length) {
    let pedido = 0;
    const alMover = () => { pedido ||= requestAnimationFrame(() => { pedido = 0; actualizar(); }); };
    addEventListener('scroll', alMover, { passive: true });
    addEventListener('resize', alMover);
    actualizar();
    if (puntos && !quieto.matches) document.documentElement.classList.add('anima');
  }

  // Cambiar de pantalla con las flechas de la página o del teclado
  const ir = n => {
    const modo = quieto.matches ? 'auto' : 'smooth';
    if (n >= slides.length) scrollTo({ top: document.documentElement.scrollHeight, behavior: modo });
    else slides[Math.max(n, 0)].scrollIntoView({ behavior: modo });
  };
  const avanzar = dir => {
    const r = slides[actual].getBoundingClientRect();
    ir(dir < 0 && r.top < -2 ? actual : actual + dir); // desde el pie se vuelve primero a la última pantalla
  };
  // Lo que falta por ver de la sección actual en esa dirección (solo si es más alta que la ventana)
  const resto = dir => {
    const r = slides[actual].getBoundingClientRect();
    return r.height <= innerHeight + 2 ? 0 : dir > 0 ? r.bottom - innerHeight : -r.top;
  };
  if (puntos) {
    for (const b of $$('[data-paso]', puntos)) b.onclick = () => avanzar(Number(b.dataset.paso));

    // Rueda y trackpad: un gesto, una pantalla. La inercia del trackpad (deltas que bajan) no cuenta como gesto nuevo.
    let enViaje = false, ultimo = 0, fuerza = 0, reloj;
    const llegar = () => { clearTimeout(reloj); enViaje = false; };
    addEventListener('scrollend', llegar);
    addEventListener('wheel', e => {
      const dir = Math.sign(e.deltaY), f = Math.abs(e.deltaY);
      if (e.ctrlKey || e.shiftKey || !dir || Math.abs(e.deltaX) > f) return;
      if (e.target.closest?.('select') || (e.target.matches?.('textarea') && e.target.scrollHeight > e.target.clientHeight + 2)) return;
      if (!enViaje && resto(dir) > 2) return;
      e.preventDefault();
      const nuevo = e.timeStamp - ultimo > 140 || f > fuerza * 1.3 || f >= 100;
      ultimo = e.timeStamp; fuerza = f;
      if (enViaje || !nuevo || f < 4) return;
      enViaje = true; reloj = setTimeout(llegar, 1000);
      avanzar(dir);
    }, { passive: false });

    addEventListener('keydown', e => {
      const paso = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key];
      if (!paso || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('input,select,textarea')) return;
      if (resto(paso) > 2) return; // sección alta: se recorre con normalidad
      e.preventDefault(); avanzar(paso);
    });
  }

  // Desplazamiento suave solo después de cargar, para que un enlace directo (#contacto) abra en su sitio
  addEventListener('load', () => setTimeout(() => document.documentElement.classList.add('listo'), 200));

  // BeeT en 3D. La página ya marcó `tres-d` antes de pintarse; si aquí algo falla, vuelven las ilustraciones.
  const raiz = document.documentElement, modulo = $('link[rel=modulepreload]');
  if (raiz.classList.contains('tres-d')) {
    const sin3d = e => { console.warn('BeeT 3D no disponible:', e); raiz.classList.remove('tres-d', 'beet-listo'); $('.beet3d')?.remove(); };
    const hay3d = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };
    hay3d() ? Promise.all([import(modulo.href), new Promise(r => requestAnimationFrame(() => setTimeout(r)))]) // primero se pinta el texto
      .then(([m]) => m.iniciar({ alListo: () => raiz.classList.add('beet-listo') })).catch(sin3d) : sin3d('sin WebGL');
  }

  // Menú móvil
  const cerrar = () => { menu.classList.remove('abierto'); abrir.setAttribute('aria-expanded', 'false'); };
  if (abrir) {
    abrir.onclick = () => abrir.setAttribute('aria-expanded', String(menu.classList.toggle('abierto')));
    menu.onclick = cerrar;
    addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('abierto')) { cerrar(); abrir.focus(); } });
  }

  // Los botones de cotizar dejan elegido el motivo
  for (const a of $$('[data-motivo]')) a.addEventListener('click', () => { $('#motivo').value = a.dataset.motivo; });

  // Formularios: arman un correo con los datos. Con un servidor, aquí iría el envío directo.
  const DESTINO = 'contacto@bitmicc.com';
  for (const f of $$('form')) f.addEventListener('submit', e => {
    e.preventDefault();
    const aviso = $('.aviso', f), campos = [...f.elements].filter(c => c.name);
    const decir = (texto) => { aviso.textContent = texto; };
    campos.forEach(c => c.removeAttribute('aria-invalid'));
    const uno = campos.filter(c => 'uno' in c.dataset);
    let malo = campos.find(c => !c.value.trim() ? c.required : !c.checkValidity());
    let texto = malo && (malo.value.trim() ? 'Revisa el correo: parece incompleto.' : 'Falta completar: ' + malo.closest('label').firstChild.textContent.trim().replace(/[¿?]/g, '') + '.');
    if (!malo && uno.length && uno.every(c => !c.value.trim())) { malo = uno[0]; texto = 'Déjanos un teléfono o un correo para responderte.'; }
    if (malo) { malo.setAttribute('aria-invalid', 'true'); malo.focus(); return decir(texto); }
    const cuerpo = campos.filter(c => c.value.trim()).map(c => `${c.name}: ${c.value.trim()}`).join('\r\n');
    const nombre = campos.find(c => c.name === 'Nombre').value.trim();
    location.href = `mailto:${DESTINO}?subject=${encodeURIComponent(`${f.dataset.asunto}: ${nombre}`)}&body=${encodeURIComponent(cuerpo)}`;
    decir(`Tu correo quedó listo: solo falta enviarlo. ¿No se abrió? `);
    const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Copiar el mensaje';
    b.onclick = async () => { try { await navigator.clipboard.writeText(cuerpo); decir(`Mensaje copiado. Pégalo en un correo a ${DESTINO}.`); } catch { decir(`No se pudo copiar. Escríbenos a ${DESTINO}.`); } };
    aviso.append(b);
  });
}
