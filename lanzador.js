import { esc, VERSION, CAMBIOS_VERSION } from './main.js';
import { TABLERO_VERSION } from './interfaz/ui.js';
import { GRAPHICS_VERSION, GRAPHICS_CHANGES } from './graphics/metadata.js';
import { AI_VERSION, AI_CHANGES } from './ia/metadata.js';
import { conectarPreferencias, preferenciasHTML } from './interfaz/preferencias.js';

export const LAUNCHER_VERSION = '1.0.6 Beta';

const LAUNCHER_CHANGES = {
  added: [
    'Catálogo de productos y acceso integrado al IDE.',
    'Notas de versión independientes para cada producto de la Suite.',
    'NoduStudio Graphics añade herramientas de edición por capas, ejemplos visuales y ajustes independientes.',
    'NoduStudio AI está disponible en Alpha con BYOK, historial y catálogo de respuestas.',
    'El Launcher reúne notificaciones de Social y avisos publicados por los módulos.',
    'Centro de conectores y capacidades con más de 30 servicios y requisitos documentados.',
    'Google Drive se autoriza con OAuth explícito y permite exportar creaciones PNG desde Graphics.',
    'Graphics añade un editor local con Fabric.js y una conexión opcional con Photopea.',
    'Deshacer/rehacer de hasta 30 cambios en el editor avanzado Fabric.js, con botones y atajos de teclado.'
  ],
  fixed: [
    'Se sustituyó la carga del IDE por una carga propia de NoduStudio Suite.'
  ],
  issues: [],
  progress: []
};

const PRODUCTS = [
  {
    name: 'NoduStudio IDE',
    description: 'Entorno de desarrollo integrado para crear, editar, ejecutar y gestionar proyectos de software.',
    icon: 'code',
    available: true,
    version: VERSION
  },
  {
    name: 'NoduStudio Graphics',
    description: 'Herramientas de creación y edición gráfica, imágenes, vídeo, logotipos, Canvas, CSS y recursos para juegos y aplicaciones.',
    icon: 'graphics',
    available: true,
    route: 'graphics',
    action: 'Abrir NoduStudio Graphics',
    version: GRAPHICS_VERSION
  },
  {
    name: 'NoduStudio Labs',
    description: 'Servicios web, microservidores, alojamiento, pruebas y despliegue de aplicaciones.',
    icon: 'labs'
  },
  {
    name: 'NoduStudio AI',
    description: 'Espacio de inteligencia artificial para consultar modelos con tu propia clave API, con más herramientas en desarrollo.',
    icon: 'ai',
    available: true,
    route: 'ia?scope=ai',
    action: 'Abrir NoduStudio AI',
    version: AI_VERSION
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
  const version = product.version
    ? `<span class="suite-card-version">${esc(t('Versión'))} ${esc(product.version)}</span>`
    : '';
  const body = `${icon}${state}<span class="suite-card-copy"><span class="suite-card-title-row"><span class="suite-card-title">${esc(product.name)}</span>${version}</span><span class="suite-card-description">${esc(t(product.description))}</span><span class="suite-card-action">${esc(t(product.available ? product.action || 'Abrir NoduStudio IDE' : 'Parte de la Suite'))}<span aria-hidden="true">↗</span></span></span>`;

  return product.available
    ? `<a class="suite-card ${product.route === 'graphics' ? 'suite-card-graphics' : product.icon === 'ai' ? 'suite-card-ai' : 'suite-card-ide'}" href="#/${esc(product.route || 'inicio')}" aria-label="${esc(t(product.action || 'Abrir NoduStudio IDE'))}">${body}</a>`
    : `<article class="suite-card suite-card-soon" aria-disabled="true">${body}</article>`;
}

function header(cuenta, user, t, onUpdates, app) {
  const nombre = user?.nombre || user?.email?.split('@')[0] || t('Invitado');
  const idiomas = app.use('idiomas'), temas = app.use('temas');
  const action = onUpdates
    ? `<a class="suite-header-link" href="#/novedades">${esc(t('Versiones y novedades'))}</a>`
    : `<a class="suite-header-link" href="#/launcher">${esc(t('Volver al Launcher'))}</a>`;

  return `<header class="suite-header">
    <a class="suite-brand" href="#/launcher" aria-label="NoduStudio Suite Launcher">
      <img src="assets/iconos/marca.png" alt="" width="40" height="40">
      <span>NoduStudio <b>Suite</b></span>
    </a>
    <div class="suite-header-tools">${preferenciasHTML(idiomas, temas, t, esc)}</div>
    <div class="suite-account">${action}
      <button class="suite-notifications" type="button" data-suite-notifications aria-label="${esc(t('Notificaciones'))}" title="${esc(t('Notificaciones'))}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 13h4"/></svg>
        <span class="suite-notification-count" data-suite-notification-count hidden></span>
      </button>
      <span class="suite-account-name">${esc(t('Hola'))}, ${esc(nombre)}</span>
      <button class="suite-signout" type="button" data-suite-signout>${esc(t('Cerrar sesión'))}</button>
    </div>
  </header>`;
}

function bindHeader(el, cuenta, app, t) {
  const signout = el.querySelector('[data-suite-signout]');
  signout?.addEventListener('click', () => {
    signout.disabled = true;
    cuenta.salir().catch(error => {
      console.error('[launcher] no se pudo cerrar sesión', error);
      app.toast(t('No se pudo cerrar sesión'));
      signout.disabled = false;
    });
  });
  const notifications = el.querySelector('[data-suite-notifications]');
  const badge = el.querySelector('[data-suite-notification-count]');
  const api = app.has?.('notificaciones') ? app.use('notificaciones') : null;
  const updateCount = count => {
    if (!badge) return;
    badge.hidden = count < 1;
    badge.textContent = count > 99 ? '99+' : String(count);
    notifications?.setAttribute?.('aria-label', `${t('Notificaciones')}${count ? ` (${count})` : ''}`);
  };
  updateCount(api?.contador() || 0);
  const off = app.bus?.on('notif:count', updateCount) || (() => {});
  const desconectarPreferencias = conectarPreferencias(el, app);
  notifications?.addEventListener('click', async () => {
    if (!api) return;
    try {
      const items = await api.lista();
      const html = items.length
        ? `<div class="suite-notification-list">${items.map(item => `<button class="suite-notification-item ${item.leida ? '' : 'is-unread'}" type="button" data-notification-route="${esc(item.ruta)}"><b>${esc(item.modulo || 'Social')}</b><span>${esc(item.texto)}</span><small>${esc(new Date(item.ts).toLocaleString())}</small></button>`).join('')}</div>`
        : `<p class="suite-notification-empty">${esc(t('Todo al día'))}</p>`;
      const sheet = app.use('ui').hoja({ titulo: t('Notificaciones'), html });
      sheet.el.querySelectorAll('[data-notification-route]').forEach(button => button.addEventListener('click', () => {
        const route = button.dataset.notificationRoute;
        sheet.cerrar();
        app.navigate(route);
      }));
      await api.marcarLeidas();
    } catch (error) {
      console.error('[launcher] no se pudieron cargar las notificaciones', error);
      app.toast(t('No se pudieron cargar las notificaciones'));
    }
  });
  return () => { off(); desconectarPreferencias(); };
}

function render(el, app) {
  const cuenta = app.use('cuenta');
  const user = cuenta.usuario();
  const t = key => app.use('idiomas').T(key);

  el.innerHTML = `<main class="suite-launcher">
    ${header(cuenta, user, t, true, app)}
    <section class="suite-intro" aria-labelledby="suite-title">
      <p class="suite-kicker">NODUSTUDIO SUITE LAUNCHER <span class="suite-version">${esc(t('Versión'))} ${LAUNCHER_VERSION}</span></p>
      <h1 id="suite-title">${esc(t('Un ecosistema. Múltiples herramientas. Una experiencia conectada.'))}</h1>
      <p>${esc(t('Centro de acceso y gestión del ecosistema NoduStudio Suite'))}</p>
      <a class="btn btn-primario suite-connectors-cta" href="#/conectores"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.07 0l3-3A5 5 0 0 0 13 2.93l-1.72 1.71m2.72 6.36a5 5 0 0 0-7.07 0l-3 3A5 5 0 0 0 11 21.07l1.72-1.71"/></svg>${esc(t('Conectores y capacidades'))}<span class="suite-connectors-count">30+</span></a>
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

  return bindHeader(el, cuenta, app, t);
}

function releaseGroup(title, changes, t) {
  return `<section class="suite-release-group"><h3>${esc(t(title))}</h3>${changes.length
    ? `<ul>${changes.map(change => `<li>${esc(t(change))}</li>`).join('')}</ul>`
    : `<p class="suite-release-empty">${esc(t('No hay elementos documentados en esta categoría para esta versión.'))}</p>`}</section>`;
}

function releaseCard({ name, version, available, changes }, t) {
  const state = available ? 'Disponible' : 'Próximamente';
  const versionLabel = version ? `${t('Versión')} ${version}` : t('Sin versión publicada');
  const history = available
    ? `<div class="suite-release-groups">
        ${releaseGroup('Novedades', changes.added, t)}
        ${releaseGroup('Correcciones', changes.fixed, t)}
        ${releaseGroup('Fallos conocidos', changes.issues, t)}
        ${releaseGroup('En desarrollo', changes.progress, t)}
      </div>`
    : `<p class="suite-release-pending">${esc(t('Las notas de esta aplicación aparecerán cuando se publique su primera versión.'))}</p>`;

  return `<article class="suite-release-card">
    <header class="suite-release-card-head"><div><span class="suite-release-state ${available ? 'is-live' : ''}">${esc(t(state))}</span><h2>${esc(name)}</h2></div><span class="suite-version">${esc(versionLabel)}</span></header>
    ${history}
  </article>`;
}

function renderUpdates(el, app) {
  const cuenta = app.use('cuenta');
  const user = cuenta.usuario();
  const t = key => app.use('idiomas').T(key);
  const releases = [
    {
      name: 'NoduStudio Suite Launcher',
      version: LAUNCHER_VERSION,
      available: true,
      changes: LAUNCHER_CHANGES
    },
    {
      name: 'NoduStudio IDE',
      version: VERSION,
      available: true,
      changes: {
        added: CAMBIOS_VERSION,
        fixed: TABLERO_VERSION.corregido,
        issues: TABLERO_VERSION.incidencias,
        progress: TABLERO_VERSION.enCurso
      }
    },
    {
      name: 'NoduStudio Graphics',
      version: GRAPHICS_VERSION,
      available: true,
      changes: GRAPHICS_CHANGES
    },
    {
      name: 'NoduStudio AI',
      version: AI_VERSION,
      available: true,
      changes: AI_CHANGES
    },
    ...PRODUCTS.filter(product => !product.available).map(product => ({
      name: product.name,
      version: null,
      available: false
    }))
  ];

  el.innerHTML = `<main class="suite-launcher suite-updates-page">
    ${header(cuenta, user, t, false, app)}
    <section class="suite-updates-intro" aria-labelledby="updates-title">
      <p class="suite-kicker">NODUSTUDIO SUITE</p>
      <h1 id="updates-title">${esc(t('Versiones y novedades'))}</h1>
      <p>${esc(t('Consulta las versiones, cambios, correcciones e incidencias de cada producto.'))}</p>
    </section>
    <section class="suite-release-list" aria-label="${esc(t('Versiones y novedades'))}">
      ${releases.map(release => releaseCard(release, t)).join('')}
    </section>
    <footer class="suite-footer"><span>NoduStudio Suite</span><span>${esc(t('Cada producto conserva su propio ciclo de publicación.'))}</span></footer>
  </main>`;

  return bindHeader(el, cuenta, app, t);
}

export default {
  name: 'lanzador',
  deps: ['cuenta', 'idiomas'],
  init() {
    return {};
  },
  routes: {
    launcher: (el, ctx, app) => render(el, app),
    novedades: (el, ctx, app) => renderUpdates(el, app)
  }
};
