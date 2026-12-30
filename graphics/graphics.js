import { esc } from '../main.js';
import { GRAPHICS_VERSION } from './metadata.js';
import { GRAPHICS_EXAMPLES, previewDocument } from './examples.js';
import { crearZip, leerZip } from '../plataforma/zip.js';
import { mountFabricEditor, photopeaPngBytes } from './fabric-editor.js';

const WORKSPACE_KEY = 'graphics_workspace_v1';
const WEB_WORKSPACE_KEY = 'graphics_web_workspace_v1';
const SETTINGS_KEY = 'graphics_settings_v1';
const DEFAULT_WIDTH = 960, DEFAULT_HEIGHT = 640, MAX_DIMENSION = 2048, MAX_LAYERS = 20;
const MAX_ARCHIVE_SIZE = 60_000_000;
const MAX_HISTORY_STATES = 4, MAX_HISTORY_BYTES = 24_000_000;
const PHOTOPEA_ORIGIN = 'https://www.photopea.com';
const TOOLS = [
  ['move', 'Mover'], ['select', 'Selección'], ['brush', 'Pincel'], ['eraser', 'Borrador'], ['gradient', 'Degradado'], ['line', 'Línea'], ['rect', 'Rectángulo'], ['ellipse', 'Elipse'],
  ['text', 'Texto'], ['crop', 'Recortar'], ['eyedropper', 'Cuentagotas']
];
const BLEND_MODES = ['source-over', 'multiply', 'screen', 'overlay', 'darken', 'lighten'];
const DEFAULT_SETTINGS = Object.freeze({ width: DEFAULT_WIDTH, height: DEFAULT_HEIGHT, color: '#5b5bd6', gradientColor: '#f59e0b', brushSize: 8, brushOpacity: 100, font: 'sans-serif', zoom: 100, background: 'checkerboard' });
const WEB_EXAMPLES = [
  {
    id: 'gradient-card',
    name: 'Tarjeta con degradado',
    html: '<main class="card"><span class="tag">GRAPHICS</span><h1>Ideas que cobran vida</h1><p>Diseña, prueba y lleva tu creatividad a tu proyecto.</p><button>Empezar</button></main>',
    css: 'body { min-height: 100vh; display: grid; place-items: center; background: #10111a; color: #f7f7fb; font: 16px system-ui; }\n.card { max-width: 420px; padding: 36px; border: 1px solid #ffffff24; border-radius: 24px; background: linear-gradient(135deg, #6d5dfc, #bc5aff 55%, #ff9671); box-shadow: 0 24px 70px #0007; }\n.tag { font-size: 11px; letter-spacing: .18em; }\nh1 { margin: 28px 0 12px; font-size: 38px; line-height: 1.05; }\np { color: #ffffffcc; line-height: 1.6; }\nbutton { padding: 11px 18px; border: 0; border-radius: 10px; background: #fff; color: #28223f; font-weight: 700; cursor: pointer; }'
  },
  {
    id: 'tailwind-hero',
    name: 'Portada con Tailwind',
    html: '<main class="mx-auto max-w-4xl px-6 py-24 text-center"><p class="mb-4 text-sm font-bold uppercase tracking-[.3em] text-violet-300">NoduStudio Graphics</p><h1 class="text-5xl font-black tracking-tight text-white">Diseña algo extraordinario</h1><p class="mx-auto mt-6 max-w-xl text-lg text-slate-300">Combina herramientas visuales, código y proyectos desde un solo espacio.</p><a class="mt-9 inline-block rounded-xl bg-violet-500 px-6 py-3 font-bold text-white" href="#">Explorar</a></main>',
    css: 'body { min-height: 100vh; margin: 0; background: radial-gradient(ellipse at top, #312e81, #0f172a 65%); font-family: system-ui, sans-serif; }',
    tailwind: true
  }
];

function makeLayer(id, name, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo crear la capa gráfica');
  return { id, name, visible: true, opacity: 1, blendMode: 'source-over', canvas, ctx };
}

function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('No se pudo cargar la imagen'));
    image.src = source;
  });
}

function xmlText(text) {
  return String(text ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'
  }[char]));
}

export function validarWorkspaceGraphics(data) {
  if (!data || data.version !== 1 || !Number.isInteger(data.width) || !Number.isInteger(data.height) ||
      data.width < 16 || data.height < 16 || data.width > MAX_DIMENSION || data.height > MAX_DIMENSION ||
      typeof data.title !== 'string' || data.title.length > 80 ||
      !Array.isArray(data.layers) || !data.layers.length || data.layers.length > MAX_LAYERS ||
      !data.web || typeof data.web.html !== 'string' || data.web.html.length > 180_000 ||
      typeof data.web.css !== 'string' || data.web.css.length > 180_000 || typeof data.web.tailwind !== 'boolean') {
    return 'El archivo de Graphics no tiene un formato válido.';
  }
  const paths = new Set();
  for (const layer of data.layers) {
    if (!layer || typeof layer.name !== 'string' || layer.name.length > 60 ||
        typeof layer.visible !== 'boolean' || !Number.isFinite(layer.opacity) || layer.opacity < 0 || layer.opacity > 1 ||
        (layer.blendMode !== undefined && !BLEND_MODES.includes(layer.blendMode)) ||
        typeof layer.file !== 'string' || !/^nodustudio-graphics\/layers\/layer-\d+\.png$/.test(layer.file) || paths.has(layer.file)) {
      return 'El archivo contiene una capa no válida.';
    }
    paths.add(layer.file);
  }
  return null;
}

export function validarAjustesGraphics(value = {}) {
  const settings = { ...DEFAULT_SETTINGS, ...(value && typeof value === 'object' ? value : {}) };
  const entero = (n, minimo, maximo, defecto) => Number.isInteger(Number(n)) && Number(n) >= minimo && Number(n) <= maximo ? Number(n) : defecto;
  settings.width = entero(settings.width, 16, MAX_DIMENSION, DEFAULT_WIDTH);
  settings.height = entero(settings.height, 16, MAX_DIMENSION, DEFAULT_HEIGHT);
  settings.brushSize = entero(settings.brushSize, 1, 120, DEFAULT_SETTINGS.brushSize);
  settings.brushOpacity = entero(settings.brushOpacity, 1, 100, DEFAULT_SETTINGS.brushOpacity);
  settings.zoom = entero(settings.zoom, 25, 200, DEFAULT_SETTINGS.zoom);
  if (!/^#[0-9a-f]{6}$/i.test(settings.color)) settings.color = DEFAULT_SETTINGS.color;
  if (!/^#[0-9a-f]{6}$/i.test(settings.gradientColor)) settings.gradientColor = DEFAULT_SETTINGS.gradientColor;
  if (!['sans-serif', 'serif', 'monospace', 'cursive'].includes(settings.font)) settings.font = DEFAULT_SETTINGS.font;
  if (!['checkerboard', 'plain', 'dark'].includes(settings.background)) settings.background = DEFAULT_SETTINGS.background;
  return settings;
}

export default {
  name: 'graphics',
  deps: ['engine', 'datos', 'idiomas', 'archivos'],
  init(app) {
    const datos = app.use('datos');
    const archivos = app.use('archivos');
    const engine = app.use('engine').api('graphics');
    const t = key => app.use('idiomas').T(key);

    async function graphics(el, routeCtx = {}) {
      const preferences = validarAjustesGraphics(await datos.kvGet(SETTINGS_KEY, {}));
      let width = preferences.width, height = preferences.height, title = t('Mi creación');
      let nextId = 1, activeId = null, layers = [], tool = 'brush', color = preferences.color, brushSize = preferences.brushSize;
      let brushOpacity = preferences.brushOpacity, fontFamily = preferences.font, zoom = preferences.zoom, gradientColor = preferences.gradientColor, fillShapes = false, selection = null, floating = null;
      let savedAsset = null, savedWeb = null, undoStack = [], redoStack = [], historyBytes = 0, historyBusy = false;
      const controller = new AbortController(), { signal } = controller;

      function freshLayer(name = `${t('Capa')} ${nextId}`) {
        const layer = makeLayer(nextId++, name, width, height);
        layers.push(layer);
        activeId = layer.id;
        return layer;
      }

      async function restore() {
        const saved = await datos.kvGet(WORKSPACE_KEY, null);
        if (!saved) {
          freshLayer();
          return;
        }
        try {
          if (saved.version !== 1 || !Number.isInteger(saved.width) || !Number.isInteger(saved.height) ||
              saved.width < 16 || saved.height < 16 || saved.width > MAX_DIMENSION || saved.height > MAX_DIMENSION ||
              !Array.isArray(saved.layers) || !saved.layers.length || saved.layers.length > MAX_LAYERS) {
            throw new Error('El documento guardado tiene un formato no válido');
          }
          width = saved.width;
          height = saved.height;
          title = typeof saved.title === 'string' ? saved.title.slice(0, 80) : title;
          for (const entry of saved.layers) {
            if (typeof entry.png !== 'string' || !entry.png.startsWith('data:image/png;base64,') || entry.png.length > 16_000_000) {
              throw new Error('Una capa guardada no es válida');
            }
            const layer = makeLayer(nextId++, String(entry.name || t('Capa')).slice(0, 60), width, height);
            const image = await loadImage(entry.png);
            layer.ctx.drawImage(image, 0, 0, width, height);
            layer.visible = entry.visible !== false;
            layer.opacity = Number.isFinite(entry.opacity) ? Math.min(1, Math.max(0, entry.opacity)) : 1;
            layer.blendMode = BLEND_MODES.includes(entry.blendMode) ? entry.blendMode : 'source-over';
            layers.push(layer);
          }
          activeId = layers.find(layer => layer.visible)?.id ?? layers[0].id;
        } catch (error) {
          console.error('[graphics] no se pudo restaurar el espacio de trabajo', error);
          app.toast(t('No se pudo restaurar el dibujo guardado'));
          width = DEFAULT_WIDTH;
          height = DEFAULT_HEIGHT;
          title = t('Mi creación');
          layers = [];
          nextId = 1;
          freshLayer();
        }
      }

      await restore();
      const projects = await engine.projects();
      const webSaved = await datos.kvGet(WEB_WORKSPACE_KEY, null);
      let webHtml = typeof webSaved?.html === 'string' ? webSaved.html.slice(0, 180_000) : WEB_EXAMPLES[0].html;
      let webCss = typeof webSaved?.css === 'string' ? webSaved.css.slice(0, 180_000) : WEB_EXAMPLES[0].css;
      let useTailwind = webSaved?.tailwind === true;
      el.innerHTML = `<main class="graphics-editor">
        <header class="graphics-header">
          <div><a class="graphics-back" href="#/launcher">${esc(t('Volver al Launcher'))}</a><p class="graphics-kicker">NODUSTUDIO GRAPHICS · ${GRAPHICS_VERSION}</p><h1>${esc(t('Editor de imágenes con capas'))}</h1></div>
          <button class="btn graphics-app-menu" type="button" data-action="app-menu">${esc(t('Menú de Graphics'))}</button>
          <label class="graphics-title">${esc(t('Nombre de la creación'))}<input class="campo" data-title maxlength="80" value="${esc(title)}"></label>
        </header>
        <nav class="graphics-modebar" aria-label="${esc(t('Espacio de trabajo'))}">
          <button class="chip on" type="button" data-mode="draw" aria-pressed="true">${esc(t('Diseño gráfico'))}</button>
          <button class="chip" type="button" data-mode="fabric" aria-pressed="false">${esc(t('Editor avanzado Fabric.js'))}</button>
          <button class="chip" type="button" data-mode="photopea" aria-pressed="false">${esc(t('Editor Photopea'))}</button>
          <button class="chip" type="button" data-mode="web" aria-pressed="false">${esc(t('Diseño web'))}</button>
          <a class="chip" href="#/social/foro">${esc(t('Foro de Graphics'))}</a>
          <a class="chip" href="#/biblioteca">${esc(t('Biblioteca y ejemplos'))}</a>
        </nav>
        <div data-graphics-panel="draw">
        <div class="graphics-layout">
          <aside class="graphics-tools" aria-label="${esc(t('Herramientas'))}">
            <h2>${esc(t('Herramientas'))}</h2>
            <div class="graphics-history"><button class="btn" type="button" data-action="undo" title="Ctrl/Cmd+Z" disabled>${esc(t('Deshacer'))}</button><button class="btn" type="button" data-action="redo" title="Ctrl/Cmd+Y" disabled>${esc(t('Rehacer'))}</button></div>
            <div class="graphics-tool-list">${TOOLS.map(([id, label]) => `<button type="button" class="graphics-tool" data-action="tool" data-tool="${id}" aria-pressed="${id === tool}">${esc(t(label))}</button>`).join('')}</div>
            <label class="graphics-control">${esc(t('Color'))}<input type="color" data-color value="${color}"></label>
            <label class="graphics-control">${esc(t('Color final del degradado'))}<input type="color" data-gradient-color value="${gradientColor}"></label>
            <label class="graphics-control">${esc(t('Tamaño de pincel'))}<span class="graphics-range"><input type="range" data-brush min="1" max="60" value="${brushSize}"><output data-brush-value>${brushSize}</output></span></label>
            <label class="graphics-control">${esc(t('Opacidad del pincel'))}<span class="graphics-range"><input type="range" data-brush-opacity min="1" max="100" value="${brushOpacity}"><output data-brush-opacity-value>${brushOpacity}%</output></span></label>
            <label class="graphics-control graphics-fill-toggle"><input type="checkbox" data-fill-shapes> ${esc(t('Rellenar formas'))}</label>
            <label class="graphics-control">${esc(t('Tipografía'))}<select class="campo" data-font><option value="sans-serif">${esc(t('Sans serif'))}</option><option value="serif" ${fontFamily === 'serif' ? 'selected' : ''}>${esc(t('Serif'))}</option><option value="monospace" ${fontFamily === 'monospace' ? 'selected' : ''}>${esc(t('Monoespaciada'))}</option><option value="cursive" ${fontFamily === 'cursive' ? 'selected' : ''}>${esc(t('Manuscrita'))}</option></select></label>
            <label class="graphics-control">${esc(t('Texto para insertar'))}<input class="campo" data-text maxlength="120" value="${esc(t('Tu texto'))}"></label>
            <label class="graphics-import">${esc(t('Importar imagen'))}<input type="file" data-image accept="image/png,image/jpeg,image/webp"></label>
            <label class="graphics-import">${esc(t('Importar archivo ZIP'))}<input type="file" data-workspace accept=".zip,application/zip"></label>
            <div class="graphics-exports">
              <button class="btn" type="button" data-action="fill-layer">${esc(t('Rellenar capa'))}</button>
              <button class="btn" type="button" data-action="flip-layer">${esc(t('Voltear capa'))}</button>
              <select class="campo" data-filter aria-label="${esc(t('Filtro de imagen'))}"><option value="none">${esc(t('Sin filtro'))}</option><option value="grayscale">${esc(t('Blanco y negro'))}</option><option value="sepia">${esc(t('Sepia'))}</option><option value="invert">${esc(t('Invertir colores'))}</option><option value="blur">${esc(t('Desenfoque'))}</option><option value="brightness">${esc(t('Brillo'))}</option><option value="contrast">${esc(t('Contraste'))}</option><option value="saturate">${esc(t('Saturación'))}</option><option value="hue">${esc(t('Tono'))}</option></select>
              <button class="btn" type="button" data-action="apply-filter">${esc(t('Aplicar filtro a la capa'))}</button>
              <button class="btn" type="button" data-action="rotate-canvas">${esc(t('Girar lienzo 90°'))}</button>
              <label class="graphics-control">${esc(t('Modo de fusión de la capa'))}<select class="campo" data-blend><option value="source-over">${esc(t('Normal'))}</option><option value="multiply">${esc(t('Multiplicar'))}</option><option value="screen">${esc(t('Trama'))}</option><option value="overlay">${esc(t('Superponer'))}</option><option value="darken">${esc(t('Oscurecer'))}</option><option value="lighten">${esc(t('Aclarar'))}</option></select></label>
              <label class="graphics-control">${esc(t('Zoom del lienzo'))}<span class="graphics-range"><input type="range" data-zoom min="25" max="200" value="${zoom}"><output data-zoom-value>${zoom}%</output></span></label>
              <button class="btn" type="button" data-action="clear-selection">${esc(t('Quitar selección'))}</button>
              <button class="btn" type="button" data-action="export-png">${esc(t('Exportar PNG'))}</button>
              <button class="btn" type="button" data-action="export-jpeg">${esc(t('Exportar JPEG'))}</button>
              <button class="btn" type="button" data-action="export-webp">${esc(t('Exportar WebP'))}</button>
              <button class="btn" type="button" data-action="export-svg">${esc(t('Exportar SVG'))}</button>
              <button class="btn" type="button" data-action="export-workspace">${esc(t('Exportar proyecto ZIP'))}</button>
            </div>
          </aside>
          <section class="graphics-workspace" aria-label="${esc(t('Lienzo'))}">
            <div class="graphics-stage"><canvas data-stage width="${width}" height="${height}" aria-label="${esc(t('Lienzo de dibujo'))}"></canvas></div>
            <div class="graphics-resize">
              <label>${esc(t('Ancho'))}<input class="campo" type="number" data-width min="16" max="${MAX_DIMENSION}" value="${width}"></label>
              <label>${esc(t('Alto'))}<input class="campo" type="number" data-height min="16" max="${MAX_DIMENSION}" value="${height}"></label>
              <button class="btn" type="button" data-action="resize">${esc(t('Cambiar tamaño'))}</button>
            </div>
            <p class="graphics-status" data-status role="status" aria-live="polite">${esc(t('El dibujo se guarda automáticamente en este dispositivo.'))}</p>
          </section>
          <aside class="graphics-side">
            <section class="graphics-layers">
              <div class="graphics-side-heading"><h2>${esc(t('Capas'))}</h2><div><button class="btn" type="button" data-action="duplicate-layer">${esc(t('Duplicar capa'))}</button><button class="btn" type="button" data-action="add-layer">${esc(t('Añadir capa'))}</button></div></div>
              <div class="graphics-layer-list" data-layer-list></div>
              <button class="btn graphics-clear" type="button" data-action="clear-layer">${esc(t('Limpiar capa'))}</button>
            </section>
            <section class="graphics-project">
              <h2>${esc(t('Proyecto del IDE'))}</h2>
              <p>${esc(t('Guarda el dibujo como un recurso SVG dentro de un proyecto.'))}</p>
              ${projects.length
                ? `<label class="graphics-control">${esc(t('Elige un proyecto'))}<select class="campo" data-project>${projects.map(project => `<option value="${esc(project.id)}">${esc(project.name)}</option>`).join('')}</select></label><button class="btn btn-primario graphics-save" type="button" data-action="save-project">${esc(t('Guardar en proyecto'))}</button>`
                : `<p class="graphics-no-project">${esc(t('Crea un proyecto primero'))}</p><a class="btn graphics-project-link" href="#/proyectos">${esc(t('Ir a proyectos'))}</a>`}
              <div class="graphics-saved" data-saved hidden>
                <b data-saved-path></b><code data-html-snippet></code>
                <button class="btn" type="button" data-action="copy-html">${esc(t('Copiar etiqueta HTML'))}</button>
                <button class="btn" type="button" data-action="open-ide">${esc(t('Abrir en IDE'))}</button>
              </div>
            </section>
            <section class="graphics-drive">
              <h2>${esc(t('Google Drive'))}</h2>
              <p>${esc(t('Autoriza Drive con la sesión de Google existente y guarda una exportación PNG. El permiso Drive se pide solo al conectar.'))}</p>
              <p class="graphics-drive-status" data-drive-status role="status" aria-live="polite"></p>
              <button class="btn" type="button" data-action="drive-connect">${esc(t('Autorizar Google Drive'))}</button>
              <button class="btn btn-primario" type="button" data-action="drive-export" disabled>${esc(t('Guardar PNG en Drive'))}</button>
              <button class="btn btn-ghost" type="button" data-action="drive-disconnect" hidden>${esc(t('Desconectar Drive'))}</button>
            </section>
            <p class="graphics-engine-note">${esc(t('La integración con proyectos utiliza la API Graphics de NoduStudio Engine.'))}</p>
          </aside>
        </div>
        </div>
        <section class="graphics-advanced" data-graphics-panel="fabric" hidden>
          <header class="graphics-web-heading"><div><h2>${esc(t('Editor avanzado con Fabric.js'))}</h2><p>${esc(t('Edición local por objetos: agrega texto, formas e imágenes; selecciona y transforma cada objeto.'))}</p></div></header>
          <div class="fabric-toolbar">
            <button class="btn" type="button" data-fabric-action="undo" aria-label="${esc(t('Deshacer'))}" title="${esc(t('Deshacer'))}" disabled>↶ ${esc(t('Deshacer'))}</button>
            <button class="btn" type="button" data-fabric-action="redo" aria-label="${esc(t('Rehacer'))}" title="${esc(t('Rehacer'))}" disabled>↷ ${esc(t('Rehacer'))}</button>
            <button class="btn" type="button" data-fabric-action="text">${esc(t('Añadir texto'))}</button>
            <button class="btn" type="button" data-fabric-action="rect">${esc(t('Añadir rectángulo'))}</button>
            <button class="btn" type="button" data-fabric-action="circle">${esc(t('Añadir círculo'))}</button>
            <button class="btn" type="button" data-fabric-action="draw" aria-pressed="false">${esc(t('Dibujo libre'))}</button>
            <label class="fabric-color">${esc(t('Color'))}<input type="color" data-fabric-color value="${color}"></label>
            <label class="btn fabric-import">${esc(t('Importar imagen'))}<input type="file" data-fabric-image accept="image/png,image/jpeg,image/webp"></label>
            <button class="btn" type="button" data-fabric-action="delete">${esc(t('Eliminar selección'))}</button>
            <button class="btn" type="button" data-fabric-action="clear">${esc(t('Limpiar editor avanzado'))}</button>
            <button class="btn" type="button" data-fabric-action="export">${esc(t('Exportar PNG'))}</button>
            <button class="btn btn-primario" type="button" data-fabric-action="save-to-graphics">${esc(t('Añadir como capa en Graphics'))}</button>
          </div>
          <div class="fabric-layout">
            <div class="graphics-stage fabric-stage"><canvas data-fabric-canvas width="${width}" height="${height}" aria-label="${esc(t('Lienzo de edición avanzada'))}"></canvas></div>
            <aside class="fabric-objects"><h3>${esc(t('Objetos'))}</h3><div data-fabric-objects></div></aside>
          </div>
          <p class="graphics-status" data-fabric-status role="status" aria-live="polite"></p>
          <p class="graphics-engine-note">${esc(t('Fabric.js se ejecuta desde el paquete local. El documento avanzado se guarda por separado del lienzo por capas.'))}</p>
        </section>
        <section class="graphics-advanced" data-graphics-panel="photopea" hidden>
          <header class="graphics-web-heading"><div><h2>${esc(t('Photopea'))}</h2><p>${esc(t('Abre una imagen en Photopea, edítala y envía un PNG de vuelta como capa nueva.'))}</p></div></header>
          <aside class="ai-privacy photopea-notice"><b>${esc(t('Editor externo'))}</b><p>${esc(t('Photopea es un servicio de terceros que necesita conexión a Internet. La imagen que elijas se transfiere a Photopea para editarla. No incluyas contenido privado o sensible.'))}</p></aside>
          <div class="photopea-actions">
            <label class="btn fabric-import">${esc(t('Enviar imagen a Photopea'))}<input type="file" data-photopea-image accept="image/png,image/jpeg,image/webp"></label>
            <button class="btn btn-primario" type="button" data-photopea-export>${esc(t('Enviar PNG editado a Graphics'))}</button>
            <a class="btn" href="https://www.photopea.com/" target="_blank" rel="noopener noreferrer">${esc(t('Abrir Photopea en otra pestaña'))}</a>
          </div>
          <p class="graphics-status" data-photopea-status role="status" aria-live="polite">${esc(t('Photopea se carga cuando abres este modo.'))}</p>
          <iframe class="photopea-frame" data-photopea-frame title="${esc(t('Editor Photopea'))}" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-downloads allow-forms allow-popups allow-popups-to-escape-sandbox" allow="clipboard-read; clipboard-write" loading="lazy"></iframe>
        </section>
        <section class="graphics-web" data-graphics-panel="web" hidden>
          <header class="graphics-web-heading"><div><h2>${esc(t('Editor web'))}</h2><p>${esc(t('Edita HTML y CSS y observa los cambios en la vista previa.'))}</p></div>
            <label class="graphics-tailwind"><input type="checkbox" data-tailwind ${useTailwind ? 'checked' : ''}>${esc(t('Usar Tailwind CSS desde CDN (requiere conexión)'))}</label>
          </header>
          <div class="graphics-web-editors">
            <label>${esc(t('HTML'))}<textarea class="campo graphics-code" data-web-html spellcheck="false" maxlength="180000">${esc(webHtml)}</textarea></label>
            <label>${esc(t('CSS'))}<textarea class="campo graphics-code" data-web-css spellcheck="false" maxlength="180000">${esc(webCss)}</textarea></label>
          </div>
          <div class="graphics-preview"><div class="graphics-preview-heading"><b>${esc(t('Vista previa'))}</b><span>${esc(t('Aislada en un marco seguro'))}</span></div>
            <iframe data-web-preview title="${esc(t('Vista previa web'))}" sandbox="allow-scripts" referrerpolicy="no-referrer"></iframe>
          </div>
          <div class="graphics-web-actions">
            ${projects.length
              ? `<label class="graphics-web-project">${esc(t('Proyecto del IDE'))}<select class="campo" data-web-project>${projects.map(project => `<option value="${esc(project.id)}">${esc(project.name)}</option>`).join('')}</select></label><button class="btn btn-primario" type="button" data-action="save-web">${esc(t('Guardar web en proyecto'))}</button>`
              : `<a class="btn" href="#/proyectos">${esc(t('Crea un proyecto primero'))}</a>`}
            <label class="graphics-example-picker">${esc(t('Biblioteca de ejemplos'))}<select class="campo" data-web-example><option value="">${esc(t('Elige un ejemplo'))}</option>${WEB_EXAMPLES.map(example => `<option value="${example.id}">${esc(t(example.name))}</option>`).join('')}</select></label>
            <button class="btn" type="button" data-action="apply-example">${esc(t('Cargar ejemplo'))}</button>
          </div>
          <p class="graphics-web-status" data-web-status role="status" aria-live="polite"></p>
          <div class="graphics-saved" data-web-saved hidden><b data-web-saved-path></b><button class="btn" type="button" data-action="open-web-ide">${esc(t('Abrir en IDE'))}</button></div>
        </section>
        <p class="graphics-community-note">${esc(t('El foro y la biblioteca son compartidos por los productos de NoduStudio Suite.'))}</p>
      </main>`;

      const stage = el.querySelector('[data-stage]'), ctx = stage.getContext('2d');
      const layerList = el.querySelector('[data-layer-list]'), status = el.querySelector('[data-status]');
      const preview = el.querySelector('[data-web-preview]');
      function applyZoom() {
        stage.style.width = `${zoom}%`;
        stage.style.maxWidth = 'none';
        stage.closest('.graphics-stage').dataset.background = preferences.background;
        el.querySelector('[data-zoom-value]').value = `${zoom}%`;
      }
      const setStatus = (message, error = false) => {
        status.textContent = message;
        status.classList.toggle('is-error', error);
      };
      const webStatus = el.querySelector('[data-web-status]');
      const setWebStatus = (message, error = false) => {
        webStatus.textContent = message;
        webStatus.classList.toggle('is-error', error);
      };
      const fail = (error, key = 'No se pudo completar la operación gráfica') => {
        console.error('[graphics]', error);
        setStatus(t(key), true);
        app.toast(t(key));
      };
      const current = () => layers.find(layer => layer.id === activeId);
      const undoButton = el.querySelector('[data-action=undo]'), redoButton = el.querySelector('[data-action=redo]');
      function updateHistoryButtons() {
        undoButton.disabled = historyBusy || !undoStack.length;
        redoButton.disabled = historyBusy || !redoStack.length;
      }
      function captureHistory() {
        let size = 0;
        const state = {
          width, height, title, activeId, nextId,
          layers: layers.map(layer => {
            const png = layer.canvas.toDataURL('image/png');
            size += png.length;
            return { id: layer.id, name: layer.name, visible: layer.visible, opacity: layer.opacity, blendMode: layer.blendMode, png };
          })
        };
        return size <= MAX_HISTORY_BYTES ? { state, size } : null;
      }
      function removeHistory(stack, index = 0) {
        const [removed] = stack.splice(index, 1);
        if (removed) historyBytes -= removed.size;
      }
      function addHistory(stack, snapshot) {
        while (stack.length >= MAX_HISTORY_STATES) removeHistory(stack);
        while (historyBytes + snapshot.size > MAX_HISTORY_BYTES) {
          const oldest = undoStack.length ? undoStack : redoStack;
          if (!oldest.length) return false;
          removeHistory(oldest);
        }
        stack.push(snapshot);
        historyBytes += snapshot.size;
        updateHistoryButtons();
        return true;
      }
      function rememberHistory() {
        while (redoStack.length) removeHistory(redoStack);
        const snapshot = captureHistory();
        if (!snapshot) {
          setStatus(t('No se añadió al historial porque el documento ocupa demasiado espacio.'), true);
          updateHistoryButtons();
          return false;
        }
        const added = addHistory(undoStack, snapshot);
        if (!added) setStatus(t('No se añadió al historial porque el documento ocupa demasiado espacio.'), true);
        return added;
      }
      async function restoreHistory(state) {
        const restored = [];
        for (const entry of state.layers) {
          const layer = makeLayer(entry.id, entry.name, state.width, state.height);
          const image = await loadImage(entry.png);
          layer.ctx.drawImage(image, 0, 0, state.width, state.height);
          layer.visible = entry.visible;
          layer.opacity = entry.opacity;
          layer.blendMode = BLEND_MODES.includes(entry.blendMode) ? entry.blendMode : 'source-over';
          restored.push(layer);
        }
        width = state.width; height = state.height; title = state.title; nextId = state.nextId;
        layers = restored; activeId = layers.some(layer => layer.id === state.activeId) ? state.activeId : layers[0]?.id;
        floating = null; selection = null;
        el.querySelector('[data-title]').value = title;
        el.querySelector('[data-width]').value = String(width);
        el.querySelector('[data-height]').value = String(height);
        stage.width = width; stage.height = height;
        savedAsset = null;
        el.querySelector('[data-saved]').hidden = true;
        renderLayers(); paint();
        await persist();
      }
      async function travelHistory(direction) {
        const source = direction === 'undo' ? undoStack : redoStack;
        const target = direction === 'undo' ? redoStack : undoStack;
        if (historyBusy || !source.length) return;
        historyBusy = true;
        updateHistoryButtons();
        try {
          const previous = source.pop();
          historyBytes -= previous.size;
          const currentState = captureHistory();
          if (!currentState || !addHistory(target, currentState)) {
            source.push(previous); historyBytes += previous.size;
            setStatus(t('No se pudo cambiar el historial por el tamaño del documento.'), true);
            return;
          }
          await restoreHistory(previous.state);
        } finally {
          historyBusy = false;
          updateHistoryButtons();
        }
      }

      async function persist() {
        await datos.kvSet(WORKSPACE_KEY, {
          version: 1, width, height, title,
          layers: layers.map(layer => ({
            name: layer.name, visible: layer.visible, opacity: layer.opacity, blendMode: layer.blendMode,
            png: layer.canvas.toDataURL('image/png')
          }))
        });
        savedAsset = null;
        const savedPanel = el.querySelector('[data-saved]');
        if (savedPanel) savedPanel.hidden = true;
        setStatus(t('El dibujo se guarda automáticamente en este dispositivo.'));
      }
      const saveLocal = () => persist().catch(error => fail(error, 'No se pudo guardar el dibujo en este dispositivo'));
      function updateWebPreview() {
        const tailwind = useTailwind ? '<script src="https://cdn.tailwindcss.com"></script>' : '';
        const policy = "default-src 'none'; img-src data: blob: https:; font-src data: https:; style-src 'unsafe-inline' https:; script-src 'unsafe-inline' https://cdn.tailwindcss.com; connect-src 'none'; form-action 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'";
        preview.srcdoc = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${policy}">${tailwind}<style>${webCss.replace(/<\/style/gi, '<\\/style')}</style></head><body>${webHtml}</body></html>`;
      }
      const saveWebLocal = () => datos.kvSet(WEB_WORKSPACE_KEY, { html: webHtml, css: webCss, tailwind: useTailwind })
        .catch(error => { console.error('[graphics] no se pudo guardar el editor web', error); setWebStatus(t('No se pudo guardar el editor web'), true); app.toast(t('No se pudo guardar el editor web')); });
      let webSaveTimer;
      const scheduleWebSave = () => {
        clearTimeout(webSaveTimer);
        webSaveTimer = setTimeout(() => { saveWebLocal(); updateWebPreview(); }, 250);
      };

      function paint() {
        ctx.clearRect(0, 0, width, height);
        for (const layer of layers) {
          if (!layer.visible) continue;
          ctx.globalAlpha = layer.opacity;
          ctx.globalCompositeOperation = layer.blendMode || 'source-over';
          ctx.drawImage(layer.canvas, 0, 0);
        }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        if (floating) ctx.drawImage(floating.canvas, floating.x, floating.y);
        if (selection) {
          ctx.save(); ctx.globalAlpha = 1; ctx.setLineDash([6, 4]); ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1, width / 640);
          ctx.strokeRect(selection.x, selection.y, selection.width, selection.height); ctx.restore();
        }
      }

      function rectangle(from, to) {
        const x = Math.max(0, Math.floor(Math.min(from.x, to.x))), y = Math.max(0, Math.floor(Math.min(from.y, to.y)));
        const right = Math.min(width, Math.ceil(Math.max(from.x, to.x))), bottom = Math.min(height, Math.ceil(Math.max(from.y, to.y)));
        return { x, y, width: right - x, height: bottom - y };
      }
      function clipSelection(context) {
        if (!selection) return;
        context.beginPath(); context.rect(selection.x, selection.y, selection.width, selection.height); context.clip();
      }

      function cropCanvas(from, to) {
        const bounds = rectangle(from, to), { x: left, y: top, width: nextWidth, height: nextHeight } = bounds;
        if (nextWidth < 16 || nextHeight < 16) { setStatus(t('Selecciona un área de al menos 16 píxeles'), true); return false; }
        layers = layers.map(layer => {
          const cropped = makeLayer(layer.id, layer.name, nextWidth, nextHeight);
          cropped.ctx.drawImage(layer.canvas, left, top, nextWidth, nextHeight, 0, 0, nextWidth, nextHeight);
          cropped.visible = layer.visible;
          cropped.opacity = layer.opacity;
          cropped.blendMode = layer.blendMode;
          return cropped;
        });
        width = nextWidth; height = nextHeight;
        selection = null;
        stage.width = width; stage.height = height;
        el.querySelector('[data-width]').value = String(width);
        el.querySelector('[data-height]').value = String(height);
        renderLayers(); paint();
        return true;
      }

      function flipLayer() {
        const layer = current();
        if (!layer) return;
        const flipped = makeLayer(layer.id, layer.name, width, height);
        flipped.ctx.translate(width, 0);
        flipped.ctx.scale(-1, 1);
        flipped.ctx.drawImage(layer.canvas, 0, 0);
        flipped.visible = layer.visible;
        flipped.opacity = layer.opacity;
        flipped.blendMode = layer.blendMode;
        layers[layers.indexOf(layer)] = flipped;
        paint();
      }

      function rotateCanvas() {
        const nextWidth = height, nextHeight = width;
        layers = layers.map(layer => {
          const rotated = makeLayer(layer.id, layer.name, nextWidth, nextHeight);
          rotated.ctx.translate(nextWidth, 0);
          rotated.ctx.rotate(Math.PI / 2);
          rotated.ctx.drawImage(layer.canvas, 0, 0);
          rotated.visible = layer.visible;
          rotated.opacity = layer.opacity;
          rotated.blendMode = layer.blendMode;
          return rotated;
        });
        width = nextWidth; height = nextHeight;
        stage.width = width; stage.height = height;
        el.querySelector('[data-width]').value = String(width);
        el.querySelector('[data-height]').value = String(height);
        renderLayers(); paint();
      }

      function applyFilter() {
        const layer = current(), filter = el.querySelector('[data-filter]').value;
        if (!layer || filter === 'none') return;
        const filters = { grayscale: 'grayscale(1)', sepia: 'sepia(1)', invert: 'invert(1)', blur: 'blur(3px)', brightness: 'brightness(1.25)', contrast: 'contrast(1.3)', saturate: 'saturate(1.8)', hue: 'hue-rotate(45deg)' };
        const source = makeLayer(layer.id, layer.name, width, height);
        source.ctx.drawImage(layer.canvas, 0, 0);
        layer.ctx.clearRect(0, 0, width, height);
        layer.ctx.filter = filters[filter];
        layer.ctx.drawImage(source.canvas, 0, 0);
        layer.ctx.filter = 'none';
        paint();
      }

      function renderLayers() {
        layerList.innerHTML = [...layers].reverse().map((layer, reversedIndex) => {
          const index = layers.length - reversedIndex - 1;
          return `<div class="graphics-layer ${layer.id === activeId ? 'is-active' : ''}" data-layer="${layer.id}">
            <button class="graphics-layer-visible" type="button" data-action="visibility" data-id="${layer.id}" aria-label="${esc(t(layer.visible ? 'Ocultar capa' : 'Mostrar capa'))}">${layer.visible ? '●' : '○'}</button>
            <button class="graphics-layer-select" type="button" data-action="select-layer" data-id="${layer.id}">${esc(layer.name)}</button>
            <input class="graphics-layer-name" data-layer-name data-id="${layer.id}" aria-label="${esc(t('Nombre de capa'))}" value="${esc(layer.name)}">
            <select class="graphics-layer-blend" data-layer-blend data-id="${layer.id}" aria-label="${esc(t('Modo de fusión de la capa'))}">${BLEND_MODES.map((mode, i) => `<option value="${mode}" ${layer.blendMode === mode ? 'selected' : ''}>${esc(t(['Normal', 'Multiplicar', 'Trama', 'Superponer', 'Oscurecer', 'Aclarar'][i]))}</option>`).join('')}</select>
            <button class="graphics-layer-order" type="button" data-action="layer-up" data-id="${layer.id}" aria-label="${esc(t('Subir capa'))}" ${index === layers.length - 1 ? 'disabled' : ''}>↑</button>
            <button class="graphics-layer-order" type="button" data-action="layer-down" data-id="${layer.id}" aria-label="${esc(t('Bajar capa'))}" ${index === 0 ? 'disabled' : ''}>↓</button>
            <button class="graphics-layer-delete" type="button" data-action="delete-layer" data-id="${layer.id}" aria-label="${esc(t('Eliminar capa'))}" ${layers.length === 1 ? 'disabled' : ''}>×</button>
            <label class="graphics-layer-opacity">${esc(t('Opacidad'))}<input type="range" min="0" max="100" value="${Math.round(layer.opacity * 100)}" data-opacity data-id="${layer.id}"></label>
          </div>`;
        }).join('');
        const blend = el.querySelector('[data-blend]');
        if (blend) blend.value = current()?.blendMode || 'source-over';
      }

      function coords(event) {
        const rect = stage.getBoundingClientRect();
        return {
          x: Math.max(0, Math.min(width, (event.clientX - rect.left) * width / rect.width)),
          y: Math.max(0, Math.min(height, (event.clientY - rect.top) * height / rect.height))
        };
      }

      function stroke(ctx_, from, to, erase = false) {
        ctx_.save();
        clipSelection(ctx_);
        ctx_.globalCompositeOperation = erase ? 'destination-out' : 'source-over';
        ctx_.globalAlpha = brushOpacity / 100;
        ctx_.strokeStyle = color;
        ctx_.fillStyle = color;
        ctx_.lineWidth = brushSize * width / stage.getBoundingClientRect().width;
        ctx_.lineCap = 'round';
        ctx_.lineJoin = 'round';
        ctx_.beginPath();
        ctx_.moveTo(from.x, from.y);
        ctx_.lineTo(to.x, to.y);
        ctx_.stroke();
        if (from.x === to.x && from.y === to.y) {
          ctx_.beginPath();
          ctx_.arc(from.x, from.y, ctx_.lineWidth / 2, 0, Math.PI * 2);
          ctx_.fill();
        }
        ctx_.restore();
      }

      function shape(ctx_, kind, from, to) {
        ctx_.save();
        clipSelection(ctx_);
        ctx_.strokeStyle = color;
        ctx_.fillStyle = color; ctx_.globalAlpha = brushOpacity / 100;
        ctx_.lineWidth = brushSize * width / stage.getBoundingClientRect().width;
        ctx_.lineCap = 'round';
        ctx_.lineJoin = 'round';
        ctx_.beginPath();
        if (kind === 'line') {
          ctx_.moveTo(from.x, from.y);
          ctx_.lineTo(to.x, to.y);
        } else if (kind === 'gradient') {
          const samePoint = from.x === to.x && from.y === to.y;
          const gradient = ctx_.createLinearGradient(from.x, from.y, samePoint ? to.x + 1 : to.x, samePoint ? to.y + 1 : to.y);
          gradient.addColorStop(0, color); gradient.addColorStop(1, gradientColor);
          ctx_.globalAlpha = brushOpacity / 100;
          ctx_.fillStyle = gradient;
          const area = rectangle(from, to);
          ctx_.fillRect(area.x, area.y, Math.max(1, area.width), Math.max(1, area.height));
          ctx_.restore();
          return;
        } else if (kind === 'rect') {
          ctx_.rect(from.x, from.y, to.x - from.x, to.y - from.y);
        } else if (kind === 'crop') {
          ctx_.setLineDash([7, 5]);
          ctx_.strokeStyle = '#fff';
          ctx_.rect(from.x, from.y, to.x - from.x, to.y - from.y);
        } else {
          ctx_.ellipse((from.x + to.x) / 2, (from.y + to.y) / 2, Math.abs(to.x - from.x) / 2, Math.abs(to.y - from.y) / 2, 0, 0, Math.PI * 2);
        }
        if (fillShapes && !['line', 'crop'].includes(kind)) ctx_.fill();
        ctx_.stroke();
        ctx_.restore();
      }

      const cuenta = app.use('cuenta');
      const driveStatus = el.querySelector('[data-drive-status]');
      const driveUploadButton = el.querySelector('[data-action=drive-export]');
      const driveDisconnectButton = el.querySelector('[data-action=drive-disconnect]');
      const actualizarDrive = () => {
        const status = cuenta.estadoGoogleDrive();
        driveStatus.textContent = status.conectado
          ? `${t('Conectado a Google Drive')}${status.email ? ` · ${status.email}` : ''}`
          : t('Drive no conectado en esta pestaña');
        driveUploadButton.disabled = !status.conectado;
        driveDisconnectButton.hidden = !status.conectado;
      };
      actualizarDrive();
      const offDrive = app.bus.on('auth:drive', actualizarDrive);
      const fabricPanel = el.querySelector('[data-graphics-panel=fabric]');
      const fabricStatus = el.querySelector('[data-fabric-status]');
      const photopeaFrame = el.querySelector('[data-photopea-frame]');
      const photopeaStatus = el.querySelector('[data-photopea-status]');
      let fabricCleanup = null, fabricMountPromise = null, photopeaStarted = false, photopeaReady = false, photopeaProbe = '', photopeaProbeTimer = 0;
      const setFabricStatus = (message, error = false) => {
        fabricStatus.textContent = t(message);
        fabricStatus.classList.toggle('is-error', error);
      };
      const setPhotopeaStatus = (message, error = false) => {
        photopeaStatus.textContent = t(message);
        photopeaStatus.classList.toggle('is-error', error);
      };
      const startPhotopea = () => {
        if (photopeaStarted) return;
        photopeaStarted = true;
        setPhotopeaStatus('Conectando con Photopea…');
        photopeaFrame.src = PHOTOPEA_ORIGIN;
      };
      const onPhotopeaLoad = () => {
        if (!photopeaStarted) return;
        photopeaReady = false;
        photopeaProbe = `nodustudio-photopea-${globalThis.crypto?.randomUUID?.() || Date.now().toString(36)}`;
        photopeaFrame.contentWindow?.postMessage(`app.echoToOE(${JSON.stringify(photopeaProbe)});`, PHOTOPEA_ORIGIN);
        clearTimeout(photopeaProbeTimer);
        photopeaProbeTimer = setTimeout(() => {
          if (!photopeaReady) setPhotopeaStatus(t('No se pudo conectar con Photopea. Comprueba tu conexión e inténtalo de nuevo.'), true);
        }, 12_000);
      };
      const onPhotopeaMessage = async event => {
        if (event.origin !== PHOTOPEA_ORIGIN || event.source !== photopeaFrame.contentWindow) return;
        if (event.data === photopeaProbe && photopeaProbe) {
          photopeaReady = true;
          clearTimeout(photopeaProbeTimer);
          setPhotopeaStatus('Photopea está listo. Elige una imagen para enviarla al editor.');
          return;
        }
        const bytes = photopeaPngBytes(event.data);
        if (!bytes) return;
        try {
          await importImage(new File([bytes], `${title.trim() || 'photopea'}.png`, { type: 'image/png' }));
          setPhotopeaStatus('PNG recibido como una capa nueva en Graphics.');
        } catch (error) {
          console.error('[graphics:photopea] no se pudo importar el PNG', error);
          setPhotopeaStatus(error.message || 'No se pudo importar el PNG de Photopea.', true);
        }
      };
      photopeaFrame.addEventListener('load', onPhotopeaLoad, { signal });
      window.addEventListener('message', onPhotopeaMessage, { signal });

      let drawing = false, origin = null, previous = null;
      const pointerDown = event => {
        if (event.button !== 0) return;
        const point = coords(event);
        if (tool === 'eyedropper') {
          const pixel = ctx.getImageData(Math.min(width - 1, Math.floor(point.x)), Math.min(height - 1, Math.floor(point.y)), 1, 1).data;
          color = `#${[...pixel.slice(0, 3)].map(value => value.toString(16).padStart(2, '0')).join('')}`;
          el.querySelector('[data-color]').value = color;
          return;
        }
        const layer = current();
        if (!layer || !layer.visible) {
          setStatus(t('Muestra y selecciona una capa para dibujar'), true);
          return;
        }
        if (tool === 'text') {
          const text = el.querySelector('[data-text]').value.trim();
          if (!text) { setStatus(t('Escribe el texto que quieres insertar'), true); return; }
          rememberHistory();
          layer.ctx.save();
          clipSelection(layer.ctx);
          layer.ctx.fillStyle = color;
          layer.ctx.globalAlpha = brushOpacity / 100;
          layer.ctx.font = `${Math.max(8, brushSize * width / stage.getBoundingClientRect().width * 2)}px ${fontFamily}`;
          text.split('\n').forEach((line, index) => layer.ctx.fillText(line, point.x, point.y + index * brushSize * 3));
          layer.ctx.restore();
          paint(); saveLocal();
          return;
        }
        if (tool === 'select') {
          selection = null; drawing = true; origin = previous = point;
          stage.setPointerCapture(event.pointerId); paint(); return;
        }
        if (tool === 'move') {
          const bounds = selection || { x: 0, y: 0, width, height };
          const layerCopy = makeLayer(layer.id, layer.name, width, height);
          if (selection) layerCopy.ctx.drawImage(layer.canvas, bounds.x, bounds.y, bounds.width, bounds.height, bounds.x, bounds.y, bounds.width, bounds.height);
          else layerCopy.ctx.drawImage(layer.canvas, 0, 0);
          rememberHistory();
          layer.ctx.clearRect(bounds.x, bounds.y, bounds.width, bounds.height);
          floating = { canvas: layerCopy.canvas, x: 0, y: 0, start: point, bounds, selected: !!selection };
          drawing = true; origin = point; stage.setPointerCapture(event.pointerId); paint(); return;
        }
        rememberHistory();
        drawing = true;
        origin = previous = point;
        stage.setPointerCapture(event.pointerId);
        if (tool === 'brush' || tool === 'eraser') stroke(layer.ctx, origin, origin, tool === 'eraser');
        paint();
      };
      const pointerMove = event => {
        if (!drawing) return;
        const layer = current(), point = coords(event);
        if (tool === 'select') {
          paint();
          const area = rectangle(origin, point);
          ctx.save(); ctx.setLineDash([6, 4]); ctx.strokeStyle = '#fff'; ctx.strokeRect(area.x, area.y, area.width, area.height); ctx.restore();
        } else if (tool === 'move' && floating) {
          const minX = floating.selected ? -floating.bounds.x : -width, minY = floating.selected ? -floating.bounds.y : -height;
          const maxX = floating.selected ? width - floating.bounds.x - floating.bounds.width : width;
          const maxY = floating.selected ? height - floating.bounds.y - floating.bounds.height : height;
          floating.x = Math.min(maxX, Math.max(minX, point.x - floating.start.x));
          floating.y = Math.min(maxY, Math.max(minY, point.y - floating.start.y));
          paint();
        } else if (tool === 'brush' || tool === 'eraser') {
          stroke(layer.ctx, previous, point, tool === 'eraser');
          previous = point;
          paint();
        } else {
          paint();
          shape(ctx, tool, origin, point);
        }
      };
      const pointerUp = event => {
        if (!drawing) return;
        const layer = current(), point = coords(event);
        if (tool === 'crop') {
          if (cropCanvas(origin, point)) saveLocal();
        } else if (tool === 'select') {
          const area = rectangle(origin, point);
          selection = area.width > 0 && area.height > 0 ? area : null;
        } else if (tool === 'move' && floating) {
          layer.ctx.drawImage(floating.canvas, floating.x, floating.y);
          if (floating.selected && selection) selection = { ...selection, x: Math.max(0, Math.min(width - selection.width, selection.x + floating.x)), y: Math.max(0, Math.min(height - selection.height, selection.y + floating.y)) };
          floating = null;
        } else if (tool !== 'brush' && tool !== 'eraser') shape(layer.ctx, tool, origin, point);
        drawing = false;
        paint();
        if (!['crop', 'select'].includes(tool)) saveLocal();
      };

      stage.addEventListener('pointerdown', pointerDown, { signal });
      stage.addEventListener('pointermove', pointerMove, { signal });
      stage.addEventListener('pointerup', pointerUp, { signal });
      stage.addEventListener('pointercancel', pointerUp, { signal });

      function toSvg() {
        const content = layers.filter(layer => layer.visible && layer.opacity > 0).map(layer =>
          `<image x="0" y="0" width="${width}" height="${height}" opacity="${layer.opacity}" style="mix-blend-mode:${layer.blendMode === 'source-over' ? 'normal' : layer.blendMode}" href="${layer.canvas.toDataURL('image/png')}"/>`
        ).join('');
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${xmlText(title)}">${content}</svg>`;
      }

      function pngBytes(dataUrl) {
        const encoded = dataUrl.slice(dataUrl.indexOf(',') + 1), binary = atob(encoded), bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        return bytes;
      }

      async function exportWorkspace() {
        const entries = [], manifest = {
          version: 1, title, width, height,
          layers: layers.map((layer, index) => ({
            name: layer.name, visible: layer.visible, opacity: layer.opacity, blendMode: layer.blendMode,
            file: `nodustudio-graphics/layers/layer-${index + 1}.png`
          })),
          web: { html: webHtml, css: webCss, tailwind: useTailwind }
        };
        entries.push({ ruta: 'nodustudio-graphics/workspace.json', datos: JSON.stringify(manifest) });
        for (const [index, layer] of layers.entries()) {
          entries.push({ ruta: manifest.layers[index].file, datos: pngBytes(layer.canvas.toDataURL('image/png')) });
        }
        const zip = crearZip(entries, { maxTotal: MAX_ARCHIVE_SIZE });
        await archivos.entregar(`${title.trim() || 'creacion'}.nodugraphics.zip`.replace(/[\\/:*?"<>|]+/g, '-'), zip, 'application/zip');
        setStatus(t('Proyecto ZIP exportado'));
      }

      async function importWorkspace(file) {
        if (!file || file.size > MAX_ARCHIVE_SIZE) throw new Error(t('El archivo ZIP supera el límite de 60 MB'));
        const result = await leerZip(new Uint8Array(await file.arrayBuffer()), { maxArchivos: MAX_LAYERS + 1, maxArchivo: 20_000_000, maxTotal: MAX_ARCHIVE_SIZE });
        if (result.omitidos.length) throw new Error(t('El ZIP contiene archivos inválidos o que superan los límites'));
        const manifestEntry = result.entradas.find(entry => entry.ruta === 'nodustudio-graphics/workspace.json');
        if (!manifestEntry || manifestEntry.datos.length > 1_000_000) throw new Error(t('El ZIP no contiene un proyecto de Graphics válido'));
        let manifest;
        try { manifest = JSON.parse(new TextDecoder().decode(manifestEntry.datos)); }
        catch { throw new Error(t('El archivo de Graphics no tiene un formato válido.')); }
        const invalid = validarWorkspaceGraphics(manifest);
        if (invalid) throw new Error(t(invalid));
        if (result.entradas.length !== manifest.layers.length + 1) throw new Error(t('El ZIP contiene archivos inesperados'));
        const files = new Map(result.entradas.map(entry => [entry.ruta, entry.datos]));
        let candidateId = 1;
        const candidateLayers = [];
        for (const entry of manifest.layers) {
          const bytes = files.get(entry.file);
          if (!bytes || bytes.length < 8 || ![137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value)) {
            throw new Error(t('Una capa del ZIP no es una imagen PNG válida'));
          }
          const url = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
          try {
            const image = await loadImage(url);
            if (image.width !== manifest.width || image.height !== manifest.height) throw new Error(t('Las dimensiones de una capa no coinciden con el lienzo'));
            const layer = makeLayer(candidateId++, entry.name, manifest.width, manifest.height);
            layer.ctx.drawImage(image, 0, 0);
            layer.visible = entry.visible;
            layer.opacity = entry.opacity;
            candidateLayers.push(layer);
          } finally { URL.revokeObjectURL(url); }
        }
        rememberHistory();
        width = manifest.width; height = manifest.height; title = manifest.title;
        layers = candidateLayers; nextId = candidateId;
        activeId = layers.find(layer => layer.visible)?.id ?? layers[0].id;
        webHtml = manifest.web.html; webCss = manifest.web.css; useTailwind = manifest.web.tailwind;
        el.querySelector('[data-title]').value = title;
        el.querySelector('[data-width]').value = String(width);
        el.querySelector('[data-height]').value = String(height);
        el.querySelector('[data-web-html]').value = webHtml;
        el.querySelector('[data-web-css]').value = webCss;
        el.querySelector('[data-tailwind]').checked = useTailwind;
        savedAsset = null; savedWeb = null;
        el.querySelector('[data-saved]').hidden = true;
        el.querySelector('[data-web-saved]').hidden = true;
        stage.width = width; stage.height = height;
        renderLayers(); paint(); updateWebPreview();
        await persist(); await saveWebLocal();
        setStatus(t('Proyecto ZIP importado'));
      }

      async function download(type) {
        const previousSelection = selection;
        selection = null; paint();
        let blob;
        try {
          if (type === 'image/svg+xml') blob = new Blob([toSvg()], { type });
          else if (type === 'image/jpeg') {
            const flattened = document.createElement('canvas');
            flattened.width = width; flattened.height = height;
            const flattenedContext = flattened.getContext('2d');
            if (!flattenedContext) throw new Error(t('No se pudo exportar el lienzo'));
            flattenedContext.fillStyle = '#fff'; flattenedContext.fillRect(0, 0, width, height); flattenedContext.drawImage(stage, 0, 0);
            blob = await new Promise((resolve, reject) => flattened.toBlob(result => result ? resolve(result) : reject(new Error(t('No se pudo exportar el lienzo'))), type, 0.92));
          } else blob = await new Promise((resolve, reject) => stage.toBlob(result => result ? resolve(result) : reject(new Error(t('No se pudo exportar el lienzo'))), type, 0.92));
          if (blob.type !== type) throw new Error(t('Este navegador no admite este formato de exportación.'));
        } finally { selection = previousSelection; paint(); }
        const extension = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/svg+xml': 'svg' }[type];
        const fileName = `${title.trim() || 'creacion'}.${extension}`;
        const url = URL.createObjectURL(blob), link = document.createElement('a');
        link.href = url;
        link.download = fileName.replace(/[\\/:*?"<>|]+/g, '-');
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
        setStatus(t('Exportación completada'));
      }

      async function importImage(file) {
        if (!file || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error(t('Usa una imagen PNG, JPEG o WebP'));
        if (file.size > 15_000_000) throw new Error(t('La imagen supera el límite de 15 MB'));
        if (layers.length >= MAX_LAYERS) throw new Error(t('Has alcanzado el límite de capas'));
        const image = typeof createImageBitmap === 'function'
          ? await createImageBitmap(file)
          : await (async () => {
            const url = URL.createObjectURL(file);
            try { return await loadImage(url); }
            finally { URL.revokeObjectURL(url); }
          })();
        rememberHistory();
        const layer = freshLayer(file.name.replace(/\.[^.]+$/, '').slice(0, 60) || `${t('Capa')} ${nextId}`);
        const scale = Math.min(1, width / image.width, height / image.height);
        const imageWidth = image.width * scale, imageHeight = image.height * scale;
        layer.ctx.drawImage(image, (width - imageWidth) / 2, (height - imageHeight) / 2, imageWidth, imageHeight);
        image.close?.();
        renderLayers();
        paint();
        await persist();
      }

      async function loadVisualExample(id) {
        const example = GRAPHICS_EXAMPLES.find(item => item.id === id);
        if (!example) throw new Error(t('No se encontró el ejemplo visual'));
        if (layers.length >= MAX_LAYERS && layers.length === MAX_LAYERS) {
          setStatus(t('El ejemplo sustituirá el documento actual.'), false);
        }
        const url = URL.createObjectURL(new Blob([example.svg], { type: 'image/svg+xml' }));
        try {
          const image = await loadImage(url);
          rememberHistory();
          width = DEFAULT_WIDTH; height = DEFAULT_HEIGHT; title = example.title;
          layers = []; nextId = 1;
          const layer = freshLayer(example.title);
          layer.ctx.drawImage(image, 0, 0, width, height);
          selection = null; floating = null;
          webHtml = example.html; webCss = example.css; useTailwind = false;
          el.querySelector('[data-title]').value = title;
          el.querySelector('[data-width]').value = String(width); el.querySelector('[data-height]').value = String(height);
          el.querySelector('[data-web-html]').value = webHtml; el.querySelector('[data-web-css]').value = webCss;
          el.querySelector('[data-tailwind]').checked = false;
          stage.width = width; stage.height = height;
          renderLayers(); paint(); updateWebPreview();
          await persist(); await saveWebLocal();
          setStatus(`${t('Ejemplo visual importado')}: ${example.title}`);
        } finally { URL.revokeObjectURL(url); }
      }

      async function nuevaCreacion() {
        rememberHistory();
        width = preferences.width; height = preferences.height; title = t('Mi creación');
        layers = []; nextId = 1; selection = null; floating = null;
        const layer = freshLayer();
        el.querySelector('[data-title]').value = title; el.querySelector('[data-width]').value = String(width); el.querySelector('[data-height]').value = String(height);
        stage.width = width; stage.height = height;
        renderLayers(); paint(); await persist();
      }

      function findLayer(id) {
        return layers.find(layer => layer.id === Number(id));
      }

      const onClick = async event => {
        const mode = event.target.closest('[data-mode]');
        if (mode) {
          el.querySelectorAll('[data-mode]').forEach(button => {
            const active = button === mode;
            button.classList.toggle('on', active);
            button.setAttribute('aria-pressed', String(active));
          });
          el.querySelectorAll('[data-graphics-panel]').forEach(panel => { panel.hidden = panel.dataset.graphicsPanel !== mode.dataset.mode; });
          if (mode.dataset.mode === 'fabric' && !fabricCleanup && !fabricMountPromise) {
            fabricMountPromise = mountFabricEditor(fabricPanel, {
              width, height, getTitle: () => title, datos, onImport: importImage, t
            }).then(cleanup => {
              if (signal.aborted) cleanup();
              else fabricCleanup = cleanup;
            }).catch(error => {
              console.error('[graphics:fabric]', error);
              setFabricStatus(error.message || 'No se pudo iniciar Fabric.js.', true);
              fabricMountPromise = null;
            });
          }
          if (mode.dataset.mode === 'photopea') startPhotopea();
          return;
        }
        if (event.target.closest('[data-photopea-export]')) {
          if (!photopeaReady || !photopeaFrame.contentWindow) {
            setPhotopeaStatus('Espera a que Photopea termine de cargar antes de exportar.', true);
            return;
          }
          photopeaFrame.contentWindow.postMessage('app.activeDocument.saveToOE("png");', PHOTOPEA_ORIGIN);
          setPhotopeaStatus('Solicitando el PNG al documento activo de Photopea…');
          return;
        }
        const button = event.target.closest('[data-action]');
        if (!button) return;
        try {
          const id = Number(button.dataset.id), layer = findLayer(id);
          switch (button.dataset.action) {
            case 'app-menu':
              app.use('ui').menu({ titulo: 'NoduStudio Graphics', items: [
                { ico: 'plus', txt: 'Nueva creación', fn: nuevaCreacion },
                { ico: 'gear', txt: 'Ajustes de Graphics', ruta: 'graphics/settings' },
                { ico: 'wand', txt: 'Asistente IA de Graphics', fn: () => app.use('ia').abrirProducto('graphics', { nombre: `${title}.html`, texto: `HTML:\n${webHtml}\n\nCSS:\n${webCss}` }) },
                { ico: 'link', txt: 'Conectores y capacidades', ruta: 'conectores' },
                { ico: 'book', txt: 'Biblioteca visual', ruta: 'biblioteca' },
                { ico: 'out', txt: 'Suite Launcher', ruta: 'launcher' }
              ] });
              break;
            case 'tool':
              tool = button.dataset.tool;
              el.querySelectorAll('[data-action=tool]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
              break;
            case 'undo':
            case 'redo':
              await travelHistory(button.dataset.action); break;
            case 'add-layer':
              if (layers.length >= MAX_LAYERS) { setStatus(t('Has alcanzado el límite de capas'), true); return; }
              rememberHistory();
              freshLayer(); renderLayers(); paint(); await persist(); break;
            case 'duplicate-layer':
              if (layer && layers.length < MAX_LAYERS) {
                rememberHistory();
                const duplicate = makeLayer(nextId++, `${layer.name} (${t('copia')})`, width, height);
                duplicate.ctx.drawImage(layer.canvas, 0, 0); duplicate.visible = layer.visible; duplicate.opacity = layer.opacity; duplicate.blendMode = layer.blendMode;
                layers.splice(layers.indexOf(layer) + 1, 0, duplicate); activeId = duplicate.id; renderLayers(); paint(); await persist();
              } else if (layers.length >= MAX_LAYERS) setStatus(t('Has alcanzado el límite de capas'), true);
              break;
            case 'delete-layer':
              if (layer && layers.length > 1) { rememberHistory(); layers = layers.filter(item => item !== layer); activeId = layers.at(-1).id; renderLayers(); paint(); await persist(); }
              break;
            case 'visibility':
              if (layer) { rememberHistory(); layer.visible = !layer.visible; renderLayers(); paint(); await persist(); }
              break;
            case 'select-layer':
              if (layer) { activeId = layer.id; renderLayers(); }
              break;
            case 'layer-up':
            case 'layer-down':
              if (layer) {
                const index = layers.indexOf(layer), next = index + (button.dataset.action === 'layer-up' ? 1 : -1);
                if (next >= 0 && next < layers.length) { rememberHistory(); layers.splice(index, 1); layers.splice(next, 0, layer); renderLayers(); paint(); await persist(); }
              }
              break;
            case 'clear-layer':
              if (current()) { rememberHistory(); current().ctx.clearRect(0, 0, width, height); paint(); await persist(); } break;
            case 'clear-selection':
              selection = null; paint(); break;
            case 'resize': {
              const newWidth = Number(el.querySelector('[data-width]').value), newHeight = Number(el.querySelector('[data-height]').value);
              if (!Number.isInteger(newWidth) || !Number.isInteger(newHeight) || newWidth < 16 || newHeight < 16 || newWidth > MAX_DIMENSION || newHeight > MAX_DIMENSION) {
                setStatus(t('El lienzo debe medir entre 16 y 2048 píxeles'), true); return;
              }
              rememberHistory();
              width = newWidth; height = newHeight;
              for (const item of layers) {
                const resized = makeLayer(item.id, item.name, width, height);
                resized.ctx.drawImage(item.canvas, 0, 0);
                resized.visible = item.visible;
                resized.opacity = item.opacity;
                resized.blendMode = item.blendMode;
                Object.assign(item, resized);
              }
              stage.width = width; stage.height = height;
              renderLayers(); paint(); await persist(); break;
            }
            case 'export-png':
              await download('image/png'); break;
            case 'export-jpeg':
              await download('image/jpeg'); break;
            case 'export-webp':
              await download('image/webp'); break;
            case 'export-svg':
              await download('image/svg+xml'); break;
            case 'export-workspace':
              button.disabled = true; await exportWorkspace(); button.disabled = false; break;
            case 'fill-layer': {
              const layer = current();
              if (layer) { rememberHistory(); layer.ctx.save(); layer.ctx.globalCompositeOperation = 'source-over'; layer.ctx.fillStyle = color; layer.ctx.fillRect(0, 0, width, height); layer.ctx.restore(); paint(); await persist(); }
              break;
            }
            case 'flip-layer':
              if (current()) { rememberHistory(); flipLayer(); await persist(); } break;
            case 'apply-filter':
              if (current() && el.querySelector('[data-filter]').value !== 'none') { rememberHistory(); applyFilter(); await persist(); } break;
            case 'rotate-canvas':
              rememberHistory(); rotateCanvas(); await persist(); break;
            case 'drive-connect': {
              button.disabled = true; driveStatus.textContent = t('Esperando autorización de Google…');
              try { await cuenta.conectarGoogleDrive(); actualizarDrive(); }
              finally { button.disabled = false; }
              break;
            }
            case 'drive-disconnect':
              cuenta.desconectarGoogleDrive(); actualizarDrive(); break;
            case 'drive-export': {
              button.disabled = true;
              const previousSelection = selection; selection = null; paint();
              try {
                const blob = await new Promise((resolve, reject) => stage.toBlob(result => result ? resolve(result) : reject(new Error(t('No se pudo exportar el lienzo'))), 'image/png'));
                const result = await cuenta.guardarGoogleDrive({ nombre: `${title.trim() || 'creacion'}.png`, blob, tipo: 'image/png' });
                driveStatus.textContent = `${t('PNG guardado en Google Drive')}: ${result.nombre}`;
                if (result.url) {
                  const link = document.createElement('a'); link.href = result.url; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = t('Abrir archivo en Google Drive'); driveStatus.append(document.createElement('br'), link);
                }
              } finally {
                selection = previousSelection; paint(); button.disabled = !cuenta.estadoGoogleDrive().conectado;
              }
              break;
            }
            case 'save-project': {
              const save = el.querySelector('[data-action=save-project]');
              save.disabled = true;
              const result = await engine.saveSvgToProject({ project: el.querySelector('[data-project]').value, name: title, svg: toSvg() });
              save.disabled = false;
              if (!result.ok) { setStatus(t(result.error), true); return; }
              savedAsset = result;
              const panel = el.querySelector('[data-saved]');
              panel.hidden = false;
              panel.querySelector('[data-saved-path]').textContent = result.file.name;
              panel.querySelector('[data-html-snippet]').textContent = result.html;
              setStatus(`${t('Recurso guardado en el proyecto')}: ${result.file.name}`);
              break;
            }
            case 'save-web': {
              button.disabled = true;
              const result = await engine.saveWebToProject({
                project: el.querySelector('[data-web-project]').value,
                name: title,
                html: webHtml,
                css: webCss,
                tailwind: useTailwind
              });
              button.disabled = false;
              if (!result.ok) { setWebStatus(t(result.error), true); return; }
              savedWeb = result;
              el.querySelector('[data-web-saved-path]').textContent = result.folder;
              el.querySelector('[data-web-saved]').hidden = false;
              setWebStatus(`${t('Página web guardada en el proyecto')}: ${result.folder}`);
              break;
            }
            case 'apply-example': {
              const example = WEB_EXAMPLES.find(item => item.id === el.querySelector('[data-web-example]').value);
              if (!example) { setWebStatus(t('Elige un ejemplo'), true); return; }
              webHtml = example.html;
              webCss = example.css;
              useTailwind = example.tailwind === true;
              el.querySelector('[data-web-html]').value = webHtml;
              el.querySelector('[data-web-css]').value = webCss;
              el.querySelector('[data-tailwind]').checked = useTailwind;
              savedWeb = null;
              el.querySelector('[data-web-saved]').hidden = true;
              saveWebLocal();
              updateWebPreview();
              break;
            }
            case 'copy-html':
              if (savedAsset) {
                await navigator.clipboard.writeText(savedAsset.html);
                setStatus(t('Etiqueta HTML copiada'));
              }
              break;
            case 'open-ide':
              if (savedAsset?.principalId != null) app.navigate(`ide/${encodeURIComponent(savedAsset.principalId)}`);
              break;
            case 'open-web-ide':
              if (savedWeb?.principalId != null) app.navigate(`ide/${encodeURIComponent(savedWeb.principalId)}`);
              break;
          }
        } catch (error) {
          const key = error.message?.startsWith('graphics-') ? error.message : 'No se pudo completar la operación gráfica';
          fail(error, key);
          if (button.dataset.action.startsWith('drive-')) driveStatus.textContent = error.message || t(key);
          if (button.dataset.action === 'save-web') setWebStatus(error.message || t(key), true);
          el.querySelectorAll('[data-action=save-project],[data-action=save-web],[data-action=export-workspace]').forEach(save => { save.disabled = false; });
        }
      };

      const onInput = event => {
        const target = event.target;
        if (target.matches('[data-color]')) { color = target.value; preferences.color = color; datos.kvSet(SETTINGS_KEY, preferences); }
        else if (target.matches('[data-gradient-color]')) { gradientColor = target.value; preferences.gradientColor = gradientColor; datos.kvSet(SETTINGS_KEY, preferences); }
        else if (target.matches('[data-brush]')) {
          brushSize = Number(target.value);
          preferences.brushSize = brushSize; datos.kvSet(SETTINGS_KEY, preferences);
          el.querySelector('[data-brush-value]').value = String(brushSize);
        } else if (target.matches('[data-brush-opacity]')) {
          brushOpacity = Number(target.value); preferences.brushOpacity = brushOpacity; datos.kvSet(SETTINGS_KEY, preferences);
          el.querySelector('[data-brush-opacity-value]').value = `${brushOpacity}%`;
        } else if (target.matches('[data-zoom]')) {
          zoom = Number(target.value); preferences.zoom = zoom; applyZoom(); datos.kvSet(SETTINGS_KEY, preferences);
        } else if (target.matches('[data-fill-shapes]')) {
          fillShapes = target.checked;
        } else if (target.matches('[data-title]')) {
          title = target.value.slice(0, 80);
          savedAsset = null;
          el.querySelector('[data-saved]').hidden = true;
        } else if (target.matches('[data-layer-name]')) {
          const layer = findLayer(target.dataset.id);
          if (layer) layer.name = target.value.slice(0, 60);
        } else if (target.matches('[data-opacity]')) {
          const layer = findLayer(target.dataset.id);
          if (layer) { layer.opacity = Number(target.value) / 100; paint(); }
        } else if (target.matches('[data-layer-blend],[data-blend]')) {
          const layer = target.matches('[data-blend]') ? current() : findLayer(target.dataset.id);
          if (layer && BLEND_MODES.includes(target.value)) { layer.blendMode = target.value; paint(); }
        } else if (target.matches('[data-font]')) {
          fontFamily = target.value; preferences.font = fontFamily; datos.kvSet(SETTINGS_KEY, preferences);
        } else if (target.matches('[data-web-html]')) {
          webHtml = target.value;
          savedWeb = null;
          el.querySelector('[data-web-saved]').hidden = true;
          scheduleWebSave();
        } else if (target.matches('[data-web-css]')) {
          webCss = target.value;
          savedWeb = null;
          el.querySelector('[data-web-saved]').hidden = true;
          scheduleWebSave();
        }
      };

      const onChange = async event => {
        const target = event.target;
        if (target.matches('[data-title]')) { title = target.value.trim().slice(0, 80) || t('Mi creación'); target.value = title; await saveLocal(); }
        if (target.matches('[data-layer-name]')) { renderLayers(); await saveLocal(); }
        if (target.matches('[data-opacity],[data-layer-blend],[data-blend]')) { renderLayers(); await saveLocal(); }
        if (target.matches('[data-tailwind]')) {
          useTailwind = target.checked;
          savedWeb = null;
          el.querySelector('[data-web-saved]').hidden = true;
          saveWebLocal();
          updateWebPreview();
        }
        if (target.matches('[data-image]')) {
          try { await importImage(target.files?.[0]); }
          catch (error) { fail(error, error.message || 'No se pudo cargar la imagen'); }
          target.value = '';
        }
        if (target.matches('[data-photopea-image]')) {
          const file = target.files?.[0];
          target.value = '';
          try {
            if (!file) return;
            if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 15_000_000) {
              throw new Error(t('Usa una imagen PNG, JPEG o WebP de hasta 15 MB.'));
            }
            if (!photopeaReady || !photopeaFrame.contentWindow) throw new Error(t('Photopea aún no está listo.'));
            photopeaFrame.contentWindow.postMessage(await file.arrayBuffer(), PHOTOPEA_ORIGIN);
            setPhotopeaStatus(`${t('Imagen enviada a Photopea')}: ${file.name}`);
          } catch (error) {
            setPhotopeaStatus(error.message || t('No se pudo enviar la imagen a Photopea.'), true);
          }
        }
        if (target.matches('[data-workspace]')) {
          try { await importWorkspace(target.files?.[0]); }
          catch (error) { fail(error, error.message || 'No se pudo importar el proyecto ZIP'); }
          target.value = '';
        }
      };
      const onFocusIn = event => {
        if (event.target.matches('[data-layer-name],[data-opacity],[data-layer-blend],[data-blend]')) rememberHistory();
      };
      const onHistoryKey = event => {
        if (!(event.ctrlKey || event.metaKey) || event.altKey || !['z', 'y'].includes(event.key.toLowerCase())) return;
        if (event.target?.matches?.('input,textarea,select,[contenteditable="true"]')) return;
        event.preventDefault();
        const direction = event.key.toLowerCase() === 'y' || event.shiftKey ? 'redo' : 'undo';
        travelHistory(direction).catch(error => fail(error));
      };

      el.addEventListener('click', onClick, { signal });
      el.addEventListener('input', onInput, { signal });
      el.addEventListener('change', onChange, { signal });
      el.addEventListener('focusin', onFocusIn, { signal });
      document.addEventListener('keydown', onHistoryKey, { signal });
      renderLayers();
      paint();
      applyZoom();
      updateWebPreview();
      updateHistoryButtons();

      if (routeCtx?.params?.[0] === 'example' && routeCtx.params[1]) await loadVisualExample(routeCtx.params[1]);
      if (routeCtx?.q?.imageId) {
        const requestedScope = ['ide', 'graphics', 'ai'].includes(routeCtx.q.scope) ? routeCtx.q.scope : null;
        let asset = null;
        for (const scope of requestedScope ? [requestedScope] : ['ide', 'graphics', 'ai']) {
          const catalog = await datos.kvGet(`ai_catalog_${scope}_v1`, []);
          asset = Array.isArray(catalog) ? catalog.find(item => item?.id === routeCtx.q.imageId && item?.type === 'image') : null;
          if (asset) break;
        }
        if (!asset || !/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(asset.imageData || '') || asset.imageData.length > 8_000_000) {
          setStatus(t('No se encontró una imagen generada válida en el catálogo.'), true);
        } else if (layers.length >= MAX_LAYERS) {
          setStatus(t('Has alcanzado el límite de capas'), true);
        } else {
          try {
            const image = await loadImage(asset.imageData);
            rememberHistory();
            const layer = freshLayer(String(asset.title || t('Imagen generada')).slice(0, 60));
            const scale = Math.min(width / image.width, height / image.height);
            const imageWidth = image.width * scale, imageHeight = image.height * scale;
            layer.ctx.drawImage(image, (width - imageWidth) / 2, (height - imageHeight) / 2, imageWidth, imageHeight);
            title = String(asset.title || t('Imagen generada')).slice(0, 80);
            el.querySelector('[data-title]').value = title;
            renderLayers(); paint(); await persist();
            setStatus(t('Imagen generada importada como una nueva capa'));
          } catch (error) {
            setStatus(t('No se pudo cargar la imagen'), true);
            console.error('[graphics] no se pudo importar la imagen generada', error);
          }
        }
      }
      return () => { clearTimeout(webSaveTimer); clearTimeout(photopeaProbeTimer); controller.abort(); offDrive(); fabricCleanup?.(); };
    }

    async function ajustes(el) {
      const saved = validarAjustesGraphics(await datos.kvGet(SETTINGS_KEY, {}));
      el.innerHTML = `<main class="graphics-settings">
        <header class="graphics-settings-header"><div><a class="graphics-back" href="#/graphics">${esc(t('Volver a Graphics'))}</a><p class="graphics-kicker">NODUSTUDIO GRAPHICS · ${GRAPHICS_VERSION}</p><h1>${esc(t('Ajustes de Graphics'))}</h1></div><button class="btn" type="button" data-graphics-menu>${esc(t('Menú de Graphics'))}</button></header>
        <nav class="graphics-settings-nav"><a class="chip" href="#/ajustes">${esc(t('Ajustes generales'))}</a><a class="chip" href="#/ajustes/ide">${esc(t('Ajustes del IDE'))}</a><a class="chip on" href="#/graphics/settings">${esc(t('Ajustes de Graphics'))}</a></nav>
        <form class="graphics-settings-form">
          <section><h2>${esc(t('Nuevo lienzo'))}</h2><p>${esc(t('Estos valores se usan al crear una nueva imagen; no cambian el documento actual.'))}</p><div class="graphics-settings-grid">
            <label>${esc(t('Ancho predeterminado'))}<input class="campo" name="width" type="number" min="16" max="${MAX_DIMENSION}" value="${saved.width}" required></label>
            <label>${esc(t('Alto predeterminado'))}<input class="campo" name="height" type="number" min="16" max="${MAX_DIMENSION}" value="${saved.height}" required></label>
            <label>${esc(t('Color predeterminado'))}<input name="color" type="color" value="${saved.color}"></label>
            <label>${esc(t('Tamaño de pincel predeterminado'))}<input class="campo" name="brushSize" type="number" min="1" max="120" value="${saved.brushSize}" required></label>
            <label>${esc(t('Opacidad del pincel'))}<input class="campo" name="brushOpacity" type="number" min="1" max="100" value="${saved.brushOpacity}" required></label>
            <label>${esc(t('Tipografía'))}<select class="campo" name="font">${['sans-serif', 'serif', 'monospace', 'cursive'].map(font => `<option value="${font}" ${saved.font === font ? 'selected' : ''}>${esc(t({ 'sans-serif': 'Sans serif', serif: 'Serif', monospace: 'Monoespaciada', cursive: 'Manuscrita' }[font]))}</option>`).join('')}</select></label>
            <label>${esc(t('Zoom inicial'))}<input class="campo" name="zoom" type="number" min="25" max="200" step="5" value="${saved.zoom}" required></label>
            <label>${esc(t('Fondo del lienzo'))}<select class="campo" name="background"><option value="checkerboard" ${saved.background === 'checkerboard' ? 'selected' : ''}>${esc(t('Cuadrícula de transparencia'))}</option><option value="plain" ${saved.background === 'plain' ? 'selected' : ''}>${esc(t('Fondo claro'))}</option><option value="dark" ${saved.background === 'dark' ? 'selected' : ''}>${esc(t('Fondo oscuro'))}</option></select></label>
          </div></section>
          <p class="graphics-settings-status" role="status" aria-live="polite" data-settings-status></p>
          <div class="graphics-settings-actions"><button class="btn btn-primario" type="submit">${esc(t('Guardar ajustes'))}</button><button class="btn" type="button" data-reset-graphics-settings>${esc(t('Restablecer ajustes'))}</button></div>
          <p class="graphics-engine-note">${esc(t('Los ajustes de Graphics se guardan en este dispositivo y no cambian los del IDE.'))}</p>
        </form></main>`;
      const form = el.querySelector('form'), status = el.querySelector('[data-settings-status]');
      const guardar = async event => {
        event.preventDefault();
        const raw = Object.fromEntries(new FormData(form));
        const settings = validarAjustesGraphics({
          width: Number(raw.width), height: Number(raw.height), color: raw.color,
          brushSize: Number(raw.brushSize), brushOpacity: Number(raw.brushOpacity), font: raw.font,
          zoom: Number(raw.zoom), background: raw.background
        });
        const numericFields = ['width', 'height', 'brushSize', 'brushOpacity', 'zoom'];
        if (numericFields.some(key => !Number.isInteger(Number(raw[key])) || settings[key] !== Number(raw[key]))) {
          status.textContent = t('Revisa los valores: dimensiones 16–2048 px, pincel 1–120, opacidad 1–100 y zoom 25–200.');
          status.classList.add('is-error'); return;
        }
        await datos.kvSet(SETTINGS_KEY, settings);
        status.classList.remove('is-error'); status.textContent = t('Ajustes guardados.');
      };
      const reset = async () => {
        await datos.kvSet(SETTINGS_KEY, { ...DEFAULT_SETTINGS });
        await ajustes(el);
      };
      const menu = () => app.use('ui').menu({ titulo: 'NoduStudio Graphics', items: [
        { ico: 'edit', txt: 'Abrir editor', ruta: 'graphics' },
        { ico: 'wand', txt: 'Asistente IA de Graphics', fn: () => app.use('ia').abrirProducto('graphics') },
        { ico: 'book', txt: 'Biblioteca visual', ruta: 'biblioteca' },
        { ico: 'home', txt: 'Suite Launcher', ruta: 'launcher' }
      ] });
      form.addEventListener('submit', guardar);
      form.addEventListener('click', event => { if (event.target.closest('[data-reset-graphics-settings]')) reset(); });
      el.querySelector('[data-graphics-menu]').addEventListener('click', menu);
      return () => form.removeEventListener('submit', guardar);
    }

    return { _graphics: graphics, _settings: ajustes };
  },
  routes: {
    graphics: (el, ctx, app) => ctx.params?.[0] === 'settings'
      ? app.use('graphics')._settings(el)
      : app.use('graphics')._graphics(el, ctx)
  }
};
