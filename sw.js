/**
 * sw.js — FUNCIONAMIENTO SIN CONEXIÓN (service worker)
 * Estrategia: red primero y, si no hay red, lo último que se guardó. Solo peticiones GET del mismo origen
 * (Firebase y otros servicios externos NO pasan por aquí). Debe estar en la raíz para controlar toda la app.
 * Al añadir un módulo nuevo: añade su ruta a ARCHIVOS y sube el número de V. (herramientas/auditar.mjs lo comprueba.)
 */
const V = 'nodustudio-suite-v23';
const ARCHIVOS = ['./', 'index.html', 'styles.css?v=launcher-11', 'main.js', 'lanzador.js', 'engine/engine.js', 'engine/apis/graphics.js', 'graphics/graphics.js', 'graphics/fabric-editor.js', 'graphics/metadata.js', 'graphics/examples.js', 'vendor/fabric.min.js', 'manifest.json', 'plataforma/datos.js', 'plataforma/zip.js', 'cuenta/cuenta.js', 'interfaz/idiomas.js', 'interfaz/temas.js', 'interfaz/ui.js', 'interfaz/movil.js', 'interfaz/preferencias.js', 'assets/iconos/preferencias.svg', 'editor/lenguajes.js', 'editor/ide.js', 'editor/insertar.js', 'ia/asistente.js', 'ia/metadata.js', 'proyectos/versiones.js', 'plataforma/notificaciones.js', 'comunidad/muro-foro.js', 'biblioteca/recursos.js', 'cuenta/legal.js', 'negocio/admin-moderacion.js', 'ayuda/comentarios.js', 'proyectos/plazos.js', 'proyectos/planificador.js', 'proyectos/plantillas.js', 'proyectos/creador.js', 'ejecucion/sandbox.js', 'biblioteca/datos/ejemplos.js', 'ejecucion/ejecutar.js', 'proyectos/archivos.js', 'assets/iconos/icon-192.png', 'assets/iconos/marca.png', 'assets/iconos/favicon-32.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(r).then(res => { if (res.ok) { const k = res.clone(); caches.open(V).then(c => c.put(r, k)); } return res; })
    .catch(() => caches.match(r).then(m => m || (r.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
