// CORVSOFT · comportamiento del sitio: menú móvil, sección activa y visor de módulos.
(function () {
  const topbar = document.getElementById('topbar');
  const menuBtn = document.getElementById('menuBtn');
  const menu = document.getElementById('menu');

  // Menú móvil
  menuBtn.addEventListener('click', () => {
    const abierto = menuBtn.getAttribute('aria-expanded') === 'true';
    menuBtn.setAttribute('aria-expanded', String(!abierto));
    menuBtn.querySelector('.sr').textContent = abierto ? 'Abrir menú' : 'Cerrar menú';
    menu.classList.toggle('is-open', !abierto);
  });
  menu.addEventListener('click', (e) => {
    if (e.target.closest('a') && menu.classList.contains('is-open')) menuBtn.click();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.classList.contains('is-open')) { menuBtn.click(); menuBtn.focus(); }
  });

  // Borde de la barra al desplazarse
  const marcarScroll = () => topbar.classList.toggle('is-scrolled', window.scrollY > 8);
  window.addEventListener('scroll', marcarScroll, { passive: true });
  marcarScroll();

  // Sección activa en el menú
  const enlaces = new Map();
  menu.querySelectorAll('a[href^="#"]').forEach((a) => enlaces.set(a.getAttribute('href').slice(1), a));
  if ('IntersectionObserver' in window) {
    const obs = new IntersectionObserver((entradas) => {
      entradas.forEach((en) => {
        if (!en.isIntersecting) return;
        enlaces.forEach((a) => a.classList.remove('is-active'));
        const a = enlaces.get(en.target.id);
        if (a && !a.classList.contains('menu__cta')) a.classList.add('is-active');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    document.querySelectorAll('main section[id]').forEach((s) => obs.observe(s));
  }

  // Visor de módulos (pestañas accesibles)
  const tabs = Array.from(document.querySelectorAll('.viewer__tabs [role="tab"]'));
  const panel = document.getElementById('panel');
  const img = document.getElementById('viewerImg');

  function seleccionar(tab, enfocar) {
    tabs.forEach((t) => {
      const activo = t === tab;
      t.setAttribute('aria-selected', String(activo));
      t.tabIndex = activo ? 0 : -1;
    });
    panel.setAttribute('aria-labelledby', tab.id);
    if (img.getAttribute('src') !== tab.dataset.img) {
      img.classList.add('is-loading');
      img.onload = () => img.classList.remove('is-loading');
      img.src = tab.dataset.img;
      img.alt = tab.dataset.alt;
    }
    if (enfocar) tab.focus();
  }

  tabs.forEach((tab, i) => {
    tab.tabIndex = i === 0 ? 0 : -1;
    tab.addEventListener('click', () => seleccionar(tab, false));
    tab.addEventListener('keydown', (e) => {
      const n = tabs.length;
      let j = null;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') j = (i + 1) % n;
      if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') j = (i - 1 + n) % n;
      if (e.key === 'Home') j = 0;
      if (e.key === 'End') j = n - 1;
      if (j !== null) { e.preventDefault(); seleccionar(tabs[j], true); }
    });
  });

  // Precarga de las capturas para que el cambio sea inmediato
  window.addEventListener('load', () => tabs.forEach((t) => { const p = new Image(); p.src = t.dataset.img; }));
})();
