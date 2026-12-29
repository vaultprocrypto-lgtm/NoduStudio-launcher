import { esc } from './main.js';

const PRODUCTS = [
  {
    name: 'NoduStudio IDE',
    description: 'Entorno de desarrollo integrado para crear, editar, ejecutar y gestionar proyectos de software.',
    icon: 'code',
    available: true
  },
  {
    name: 'NoduStudio Graphics',
    description: 'Herramientas de creación y edición gráfica, imágenes, vídeo, logotipos, Canvas, CSS y recursos para juegos y aplicaciones.',
    icon: 'graphics'
  },
  {
    name: 'NoduStudio Labs',
    description: 'Servicios web, microservidores, alojamiento, pruebas y despliegue de aplicaciones.',
    icon: 'labs'
  },
  {
    name: 'NoduStudio AI',
    description: 'Datasets, modelos, entrenamiento, agentes y servicios de inteligencia artificial.',
    icon: 'ai'
  },
  {
    name: 'NoduStudio Sound',
    description: 'Herramientas de creación, generación y edición de audio, música, BGM, compresión y virtualización.',
    icon: 'sound'
  },
  {
    name: 'NoduStudio Engine',
    description: 'Infraestructura de interoperabilidad que conecta productos compatibles y facilita el intercambio de recursos, proyectos y funcionalidades mediante APIs.',
    icon: 'engine'
  }
];

const ICONS = {
  code: '<path d="m8 8-5 4 5 4m8-8 5 4-5 4m-2-11-4 14"/>',
  graphics: '<path d="M4 5h16v14H4zM8 15l3-4 2 2 2-3 3 5M8 8h.01"/>',
  labs: '<path d="M9 3h6m-5 0v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3m-6 11h10"/>',
  ai: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Zm7 11 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14Z"/>',
  sound: '<path d="M3 9c2.5 0 2.5 6 5 6s2.5-6 5-6 2.5 6 5 6 2.5-6 5-6"/>',
  engine: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Zm-8 4.5 8 4.5 8-4.5M12 12v9"/>'
};

function card(product, t) {
  const icon = `<span class="suite-icon suite-icon-${product.icon}" aria-hidden="true"><svg viewBox="0 0 24 24">${ICONS[product.icon]}</svg></span>`;
  const state = product.available
    ? `<span class="suite-state suite-state-live">${esc(t('Disponible'))}</span>`
    : `<span class="suite-state">${esc(t('Próximamente'))}</span>`;
  const body = `${icon}${state}<span class="suite-card-copy"><span class="suite-card-title">${esc(product.name)}</span><span class="suite-card-description">${esc(t(product.description))}</span><span class="suite-card-action">${esc(t(product.available ? 'Abrir NoduStudio IDE' : 'Parte de la Suite'))}<span aria-hidden="true">↗</span></span></span>`;

  return product.available
    ? `<a class="suite-card suite-card-ide" href="#/inicio" aria-label="${esc(t('Abrir NoduStudio IDE'))}">${body}</a>`
    : `<article class="suite-card suite-card-soon" aria-disabled="true">${body}</article>`;
}

function render(el, app) {
  const cuenta = app.use('cuenta');
  const user = cuenta.usuario();
  const t = key => app.use('idiomas').T(key);
  const nombre = user?.nombre || user?.email?.split('@')[0] || t('Invitado');

  el.innerHTML = `<main class="suite-launcher">
    <header class="suite-header">
      <a class="suite-brand" href="#/launcher" aria-label="NoduStudio Suite Launcher">
        <img src="assets/iconos/marca.png" alt="" width="40" height="40">
        <span>NoduStudio <b>Suite</b></span>
      </a>
      <div class="suite-account">
        <span class="suite-account-name">${esc(t('Hola'))}, ${esc(nombre)}</span>
        <button class="suite-signout" type="button" data-suite-signout>${esc(t('Cerrar sesión'))}</button>
      </div>
    </header>
    <section class="suite-intro" aria-labelledby="suite-title">
      <p class="suite-kicker">NODUSTUDIO SUITE LAUNCHER</p>
      <h1 id="suite-title">${esc(t('Un ecosistema. Múltiples herramientas. Una experiencia conectada.'))}</h1>
      <p>${esc(t('Centro de acceso y gestión del ecosistema NoduStudio Suite'))}</p>
    </section>
    <section class="suite-products" aria-labelledby="suite-products-title">
      <div class="suite-section-heading">
        <div><p class="suite-kicker">${esc(t('PRODUCTOS Y APLICACIONES'))}</p><h2 id="suite-products-title">${esc(t('Elige tu espacio'))}</h2></div>
        <p>${esc(t('Cada producto evoluciona de forma independiente y se conecta desde aquí.'))}</p>
      </div>
      <div class="suite-grid">${PRODUCTS.map(product => card(product, t)).join('')}</div>
    </section>
    <footer class="suite-footer"><span>NoduStudio Suite</span><span>${esc(t('Crea, desarrolla, diseña, experimenta y despliega desde un mismo entorno.'))}</span></footer>
  </main>`;

  const signout = el.querySelector('[data-suite-signout]');
  signout.addEventListener('click', () => {
    signout.disabled = true;
    cuenta.salir().catch(error => {
      console.error('[launcher] no se pudo cerrar sesión', error);
      app.toast(t('No se pudo cerrar sesión'));
      signout.disabled = false;
    });
  });
}

export default {
  name: 'lanzador',
  deps: ['cuenta', 'idiomas'],
  init() {
    return {};
  },
  routes: {
    launcher: (el, ctx, app) => render(el, app)
  }
};
