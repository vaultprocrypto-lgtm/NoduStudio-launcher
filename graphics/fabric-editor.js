const WORKSPACE_KEY = 'graphics_fabric_workspace_v1';
const MAX_WORKSPACE_SIZE = 20_000_000;
const MAX_IMAGE_SIZE = 15_000_000;
const MAX_HISTORY_STATES = 30;
const MAX_HISTORY_BYTES = 8_000_000;

let fabricLoader;

export function loadFabric() {
  if (globalThis.fabric?.Canvas) return Promise.resolve(globalThis.fabric);
  if (!fabricLoader) {
    fabricLoader = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL('../vendor/fabric.min.js', import.meta.url).href;
      script.onload = () => globalThis.fabric?.Canvas
        ? resolve(globalThis.fabric)
        : reject(new Error('Fabric.js no está disponible en este navegador.'));
      script.onerror = () => reject(new Error('No se pudo cargar Fabric.js desde el paquete local.'));
      document.head.append(script);
    }).catch(error => {
      fabricLoader = null;
      throw error;
    });
  }
  return fabricLoader;
}

export function photopeaPngBytes(message) {
  let data = message?.type === 'save' ? message.data : message;
  if (ArrayBuffer.isView(data)) data = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
  if (!(data instanceof ArrayBuffer)) return null;
  const bytes = new Uint8Array(data);
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  return bytes.length >= signature.length && signature.every((value, index) => bytes[index] === value)
    ? bytes
    : null;
}

export async function mountFabricEditor(root, { width, height, getTitle, datos, onImport, t }) {
  const library = await loadFabric();
  const canvasElement = root.querySelector('[data-fabric-canvas]');
  const status = root.querySelector('[data-fabric-status]');
  const color = root.querySelector('[data-fabric-color]');
  const list = root.querySelector('[data-fabric-objects]');
  const undoButton = root.querySelector('[data-fabric-action=undo]');
  const redoButton = root.querySelector('[data-fabric-action=redo]');
  let disposed = false, restoring = false, historySuspended = false, timer = 0, canvas;
  let currentState = '', undoStates = [], redoStates = [];

  const report = (message, error = false) => {
    status.textContent = t(message);
    status.classList.toggle('is-error', error);
  };
  canvas = new library.Canvas(canvasElement, {
    width,
    height,
    preserveObjectStacking: true,
    selection: true
  });
  const saved = await datos.kvGet(WORKSPACE_KEY, null);
  if (saved?.version === 1 && typeof saved.json === 'object' &&
      JSON.stringify(saved.json).length <= MAX_WORKSPACE_SIZE) {
    await canvas.loadFromJSON(saved.json);
    canvas.setDimensions({ width, height });
    canvas.requestRenderAll();
  }
  currentState = JSON.stringify(canvas.toJSON());

  function updateHistoryButtons() {
    undoButton.disabled = undoStates.length === 0;
    redoButton.disabled = redoStates.length === 0;
  }

  function trimHistory(states) {
    let bytes = states.reduce((total, state) => total + state.length, 0);
    while (states.length > MAX_HISTORY_STATES || bytes > MAX_HISTORY_BYTES) {
      bytes -= states.shift().length;
    }
  }

  function recordHistory() {
    if (restoring || historySuspended || disposed) return;
    const nextState = JSON.stringify(canvas.toJSON());
    if (nextState === currentState) return;
    undoStates.push(currentState);
    trimHistory(undoStates);
    redoStates = [];
    currentState = nextState;
    updateHistoryButtons();
  }

  async function restoreHistory(source, destination) {
    if (!source.length) return;
    const targetState = source[source.length - 1];
    const previousState = currentState;
    restoring = true;
    try {
      await canvas.loadFromJSON(JSON.parse(targetState));
      canvas.setDimensions({ width, height });
      canvas.requestRenderAll();
    } catch (error) {
      await canvas.loadFromJSON(JSON.parse(previousState));
      throw error;
    } finally {
      restoring = false;
    }
    source.pop();
    destination.push(previousState);
    trimHistory(destination);
    currentState = targetState;
    renderObjects();
    updateHistoryButtons();
    await persist();
  }

  function recordGroupedChange(change) {
    historySuspended = true;
    try {
      change();
    } finally {
      historySuspended = false;
      recordHistory();
    }
  }

  function renderObjects() {
    if (disposed) return;
    const objects = canvas.getObjects();
    list.replaceChildren(...objects.map((object, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn';
      button.dataset.fabricSelect = String(index);
      const label = object.text || object.name || ({
        rect: t('Rectángulo'),
        circle: t('Elipse'),
        image: t('Objeto'),
        'i-text': t('Texto')
      }[object.type] || `${t('Objeto')} ${index + 1}`);
      button.textContent = label;
      button.setAttribute('aria-pressed', String(canvas.getActiveObject() === object));
      return button;
    }).reverse());
  }

  async function persist() {
    if (disposed) return;
    const json = canvas.toJSON();
    if (JSON.stringify(json).length > MAX_WORKSPACE_SIZE) {
      report('El documento avanzado supera el límite de guardado local.', true);
      return;
    }
    await datos.kvSet(WORKSPACE_KEY, { version: 1, json });
    renderObjects();
  }

  const scheduleSave = () => {
    if (restoring || disposed) return;
    clearTimeout(timer);
    timer = setTimeout(() => persist().catch(error => {
      console.error('[graphics:fabric] no se pudo guardar el documento', error);
      report('No se pudo guardar el documento avanzado.', true);
    }), 300);
  };
  canvas.on('object:added', scheduleSave);
  canvas.on('object:modified', scheduleSave);
  canvas.on('object:removed', scheduleSave);
  for (const event of ['object:added', 'object:modified', 'object:removed', 'path:created', 'text:changed']) {
    canvas.on(event, recordHistory);
  }
  canvas.on('selection:created', renderObjects);
  canvas.on('selection:updated', renderObjects);
  canvas.on('selection:cleared', renderObjects);

  function addObject(object) {
    canvas.add(object);
    canvas.setActiveObject(object);
    canvas.requestRenderAll();
    renderObjects();
    scheduleSave();
  }

  const click = async event => {
    const action = event.target.closest('[data-fabric-action]')?.dataset.fabricAction;
    const selected = event.target.closest('[data-fabric-select]');
    if (selected) {
      const object = canvas.getObjects()[Number(selected.dataset.fabricSelect)];
      if (object) { canvas.setActiveObject(object); canvas.requestRenderAll(); renderObjects(); }
      return;
    }
    if (!action) return;
    try {
      switch (action) {
        case 'undo':
          await restoreHistory(undoStates, redoStates);
          break;
        case 'redo':
          await restoreHistory(redoStates, undoStates);
          break;
        case 'text':
          addObject(new library.IText(t('Tu texto'), { left: 60, top: 60, fill: color.value, fontSize: 42 }));
          break;
        case 'rect':
          addObject(new library.Rect({ left: 80, top: 80, width: 200, height: 130, fill: color.value }));
          break;
        case 'circle':
          addObject(new library.Circle({ left: 100, top: 100, radius: 70, fill: color.value }));
          break;
        case 'draw':
          canvas.isDrawingMode = !canvas.isDrawingMode;
          if (canvas.isDrawingMode) canvas.freeDrawingBrush.color = color.value;
          event.target.setAttribute('aria-pressed', String(canvas.isDrawingMode));
          break;
        case 'delete': {
          const active = canvas.getActiveObjects();
          if (active.length) {
            canvas.discardActiveObject();
            recordGroupedChange(() => active.forEach(object => canvas.remove(object)));
            canvas.requestRenderAll();
            await persist();
          }
          break;
        }
        case 'clear':
          recordGroupedChange(() => {
            canvas.clear();
            canvas.backgroundColor = 'rgba(0,0,0,0)';
            canvas.requestRenderAll();
          });
          await persist();
          break;
        case 'save-to-graphics': {
          const blob = await fetch(canvas.toDataURL({ format: 'png', multiplier: 1 })).then(response => response.blob());
          await onImport(new File([blob], `${getTitle() || 'fabric'}.png`, { type: 'image/png' }));
          report('Diseño Fabric añadido como una capa en Graphics.');
          break;
        }
        case 'export': {
          const blob = await fetch(canvas.toDataURL({ format: 'png', multiplier: 1 })).then(response => response.blob());
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `${getTitle() || 'fabric'}.png`;
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 10_000);
          report('PNG exportado desde Fabric.js.');
          break;
        }
      }
    } catch (error) {
      console.error('[graphics:fabric]', error);
      report(error.message || 'No se pudo completar la acción de Fabric.js.', true);
    }
  };

  const keydown = event => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
    const key = event.key.toLowerCase();
    if (key !== 'z' && key !== 'y') return;
    if (canvas.getActiveObject()?.isEditing) return;
    if (key === 'y' || event.shiftKey) {
      if (!redoStates.length) return;
      event.preventDefault();
      restoreHistory(redoStates, undoStates).catch(error => {
        console.error('[graphics:fabric] no se pudo rehacer', error);
        report('No se pudo completar la acción de Fabric.js.', true);
      });
    } else {
      if (!undoStates.length) return;
      event.preventDefault();
      restoreHistory(undoStates, redoStates).catch(error => {
        console.error('[graphics:fabric] no se pudo deshacer', error);
        report('No se pudo completar la acción de Fabric.js.', true);
      });
    }
  };

  const change = async event => {
    const target = event.target;
    if (target.matches('[data-fabric-image]')) {
      const file = target.files?.[0];
      target.value = '';
      if (!file) return;
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > MAX_IMAGE_SIZE) {
        report('Usa una imagen PNG, JPEG o WebP de hasta 15 MB.', true);
        return;
      }
      const url = URL.createObjectURL(file);
      try {
        const image = await library.FabricImage.fromURL(url);
        const scale = Math.min(1, 800 / image.width, 600 / image.height);
        image.set({
          left: Math.max(0, (width - image.width * scale) / 2),
          top: Math.max(0, (height - image.height * scale) / 2),
          scaleX: scale,
          scaleY: scale
        });
        addObject(image);
      } catch (error) {
        console.error('[graphics:fabric] no se pudo cargar la imagen', error);
        report('No se pudo cargar la imagen en Fabric.js.', true);
      } finally {
        URL.revokeObjectURL(url);
      }
    } else if (target.matches('[data-fabric-color]')) {
      if (canvas.isDrawingMode) canvas.freeDrawingBrush.color = target.value;
      const active = canvas.getActiveObject();
      if (active) {
        active.set('fill', target.value);
        canvas.requestRenderAll();
        recordHistory();
        await persist();
      }
    }
  };

  root.addEventListener('click', click);
  root.addEventListener('change', change);
  root.addEventListener('keydown', keydown);
  renderObjects();
  updateHistoryButtons();
  report('Editor avanzado listo. Selecciona, transforma y organiza objetos.');

  return () => {
    if (timer) {
      clearTimeout(timer);
      timer = 0;
      persist().catch(error => {
        console.error('[graphics:fabric] no se pudo guardar el documento', error);
        report('No se pudo guardar el documento avanzado.', true);
      });
    }
    disposed = true;
    root.removeEventListener('click', click);
    root.removeEventListener('change', change);
    root.removeEventListener('keydown', keydown);
    canvas.dispose();
  };
}
