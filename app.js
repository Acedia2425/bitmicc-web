{
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const barra = $('.barra'), menu = $('#menu'), abrir = $('.abrir'), puntos = $('.puntos');

  // La barra copia los colores de la sección que tiene debajo; los puntos, los de la sección central
  const pintar = (el, sec) => { const c = getComputedStyle(sec); for (const v of ['--bg', '--fg']) el.style.setProperty(v, c.getPropertyValue(v)); };
  const slides = $$('.slide[id]');
  const actualizar = () => {
    const en = y => slides.findLast(s => s.getBoundingClientRect().top <= y) || slides[0];
    pintar(barra, en(barra.offsetHeight / 2));
    const medio = en(innerHeight / 2);
    if (puntos) pintar(puntos, medio);
    for (const a of $$('.puntos a, #menu a')) a.hash === '#' + medio.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
  };
  if (slides.length) {
    let pedido = 0;
    const alMover = () => { pedido ||= requestAnimationFrame(() => { pedido = 0; actualizar(); }); };
    addEventListener('scroll', alMover, { passive: true });
    addEventListener('resize', alMover);
    actualizar();
  }

  // Desplazamiento suave solo después de cargar, para que un enlace directo (#contacto) abra en su sitio
  addEventListener('load', () => setTimeout(() => document.documentElement.classList.add('listo'), 200));

  // Menú móvil
  const cerrar = () => { menu.classList.remove('abierto'); abrir.setAttribute('aria-expanded', 'false'); };
  if (abrir) {
    abrir.onclick = () => abrir.setAttribute('aria-expanded', String(menu.classList.toggle('abierto')));
    menu.onclick = cerrar;
    addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('abierto')) { cerrar(); abrir.focus(); } });
  }

  // Selector de servicios
  const tabs = $$('[role=tab]');
  const elegir = t => tabs.forEach(x => {
    const si = x === t;
    x.setAttribute('aria-selected', String(si)); x.tabIndex = si ? 0 : -1;
    document.getElementById(x.getAttribute('aria-controls')).hidden = !si;
  });
  tabs.forEach((t, i) => {
    t.onclick = () => elegir(t);
    t.onkeydown = e => {
      const n = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (n === undefined) return;
      e.preventDefault(); const d = tabs[(n + tabs.length) % tabs.length]; elegir(d); d.focus();
    };
  });

  // Los botones de cotizar dejan elegido el motivo
  for (const a of $$('[data-motivo]')) a.addEventListener('click', () => { $('#motivo').value = a.dataset.motivo; });

  // Formularios: arman un correo con los datos. Al pasar a WordPress se reemplazan por el formulario de Jetpack.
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
