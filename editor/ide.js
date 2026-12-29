/**
 * editor/ide.js — EDITOR
 * Absorbe (esta fase): editor con resaltado, pestañas, guardado automático, autoindentado, autocierre, atajos, vista previa.
 * Búsqueda: en el archivo (Ctrl+F) y en TODOS los archivos (botón «En todos los archivos»). Modo Zen: menú ⋯ (se sale con la X o con Escape).
 * Pendiente: minimapa, curado.
 * Pantalla: #/ide  o  #/ide/ID  (sin ID abre el último archivo; si no hay ninguno, crea index.html con plantilla).
 * Cómo funciona: un <textarea> transparente encima de un <pre> que pinta los colores (lenguajes.resaltar). Se sincronizan al hacer scroll.
 * Guardado: en cada cambio, datos.saveSoon (600 ms) -> solo dispositivo. Al salir de la pantalla se guarda lo pendiente. La nube es manual.
 * Atajos: Tab (4 espacios) · Ctrl/Cmd+Enter ejecutar · Ctrl/Cmd+S guardar ahora.   Móvil: barra de símbolos y cursor táctil (movil.attach).
 * Depende de: datos, lenguajes.  Opcionales: archivos (nuevo/renombrar/borrar), ejecutar (vista previa), ui (menús y diálogos), movil, idiomas.
 */
import { esc } from '../main.js';
import { crearMinimapa } from './minimapa.js';
/** Busca en TODOS los archivos. docs: [{id,name,text}], re: RegExp. Devuelve [{id,name,linea,txt}] (máx. max). Pura: se prueba sin navegador. */
export function buscarEnTodos(docs, re, max = 200) {
  const r = []; for (const d of docs) { const L = String(d.text || '').split('\n'); for (let i = 0; i < L.length; i++) { re.lastIndex = 0; if (re.test(L[i])) { r.push({ id: d.id, name: d.name, linea: i, txt: L[i].trim().slice(0, 90) }); if (r.length >= max) return r; } } } return r;
}
const PAR = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'", '`': '`' };
export const normalizarIdArchivo = id => typeof id === 'string' && /^\d+$/.test(id) ? Number(id) : id;
export default {
  name: 'ide', deps: ['datos', 'lenguajes'],
  init(app) {
    const datos = app.use('datos'), L = app.use('lenguajes'), bus = app.bus;
    /* ---------- Ventana «¿Qué vas a programar?» al tocar IDE (se puede desactivar con «No volver a preguntar» o en Ajustes) ---------- */
    const tr = k => (app.has('idiomas') ? app.use('idiomas').T(k) : k);
    async function elegirLenguaje() {
      const a = app.has('archivos') ? app.use('archivos') : null, ultimo = (await datos.list()).sort((x, y) => y.ts - x.ts)[0], langs = L.lista().filter(l => l.id !== 'txt');
      const h = app.use('ui').hoja({ titulo: '¿Qué vas a programar?', html: `${ultimo ? `<button class="btn btn-primario" data-cont>${esc(tr('Continuar donde lo dejaste'))}: <b>${esc(ultimo.name)}</b></button>` : ''}${app.has('creador') ? `<button class="btn" data-proy>${esc(tr('Nuevo proyecto'))}</button>` : ''}<div class="leng-grid">${langs.map(l => `<button class="leng" data-l="${esc(l.id)}"><b>${esc(l.nombre)}</b><small>.${esc(l.ext[0])}</small></button>`).join('')}</div><label class="chk"><input type="checkbox" data-no> ${esc(tr('No volver a preguntar'))}</label>` });
      h.el.addEventListener('click', async e => {
        const b = e.target.closest('[data-l],[data-cont],[data-proy]'); if (!b) return; if (b.dataset.proy) { h.cerrar(); app.use('creador').nuevo(); return; } if (h.el.querySelector('[data-no]')?.checked) await datos.setSetting('preguntar_lenguaje', false); h.cerrar();
        if (b.dataset.cont) app.navigate('ide/' + ultimo.id); else { const f = await a?.nuevo({ nombre: L.base(b.dataset.l), texto: L.plantilla(b.dataset.l) }); app.navigate('ide/' + (f ? f.id : '')); }
      });
    }
    document.addEventListener('click', e => {
      const b = e.target.closest?.('[data-r=ide], a[href="#/ide"]'); if (!b || e.defaultPrevented || /^#\/ide/.test(location.hash) || datos.setting('preguntar_lenguaje') === false || !app.has('ui')) return;
      e.preventDefault(); e.stopPropagation(); elegirLenguaje();
    }, true);
    const t = k => (app.has('idiomas') ? app.use('idiomas').T(k) : k), ico = n => (app.has('ui') ? app.use('ui').ico(n) : n), ui = () => (app.has('ui') ? app.use('ui') : null);
    const arch = () => (app.has('archivos') ? app.use('archivos') : null), ej = () => (app.has('ejecutar') ? app.use('ejecutar') : null), mv = () => (app.has('movil') ? app.use('movil') : null);

    async function ide(el, ctx) {
      let activo = true, doc = null, lang = 'txt', abiertos = (datos.setting('ide_abiertos') || []).slice(), vivo = null, detach = null, rf, tpv, pendiente = false, mm = null;
      el.innerHTML = `<div class="ide"><div class="ide-bar"><div class="ide-tabs" role="tablist"></div><button class="ib" data-a="nuevo" aria-label="${esc(t('Nuevo archivo'))}">${ico('plus')}</button></div>
        <div class="ide-sub"><button class="ide-tool" data-a="archivos" aria-expanded="false">${ico('folder')}<span>${esc(t('Archivos'))}</span></button><span class="ide-estado"></span><span class="grow"></span>${app.has('ia') ? `<button class="ib" data-a="ia" aria-label="${esc(t('Asistente IA'))}" title="${esc(t('Preguntar al asistente sobre este archivo'))}">${ico('wand')}</button>` : ''}<button class="ib" data-a="insertar" aria-label="${esc(t('Insertar'))}">${ico('sym')}</button><button class="ib" data-a="buscar" aria-label="${esc(t('Buscar'))}">${ico('search')}</button><button class="ib" data-a="run" aria-label="${esc(t('Ejecutar'))}">${ico('play')}</button><button class="ib" data-a="mas" aria-label="${esc(t('Más'))}">${ico('dots')}</button></div>
        <div class="ide-find" hidden><input class="campo f-q" placeholder="${esc(t('Buscar'))}" aria-label="${esc(t('Buscar'))}"><input class="campo f-r" placeholder="${esc(t('Reemplazar por'))}" aria-label="${esc(t('Reemplazar por'))}">
          <label class="f-rx"><input type="checkbox" class="f-x"> ${esc(t('Expresión regular'))}</label><button class="btn" data-a="f-sig">${esc(t('Siguiente'))}</button><button class="btn" data-a="f-rep">${esc(t('Reemplazar'))}</button><button class="btn" data-a="f-todo">${esc(t('Todo'))}</button><button class="btn" data-a="f-todos">${esc(t('En todos los archivos'))}</button><button class="ib" data-a="f-x" aria-label="${esc(t('Cerrar'))}">${ico('x')}</button><span class="f-n"></span></div><div class="f-res" hidden></div>
        <div class="ide-main"><aside class="ide-files" aria-label="${esc(t('Archivos del proyecto'))}">
          <button class="files-scrim" data-a="files-close" aria-label="${esc(t('Cerrar'))}"></button>
          <div class="files-panel"><header class="files-head"><div><small>${esc(t('PROYECTO'))}</small><b>${esc(t('Archivos'))}</b></div><button class="ib" data-a="files-close" aria-label="${esc(t('Cerrar'))}">${ico('x')}</button></header>
            <div class="files-actions"><button class="files-action" data-a="files-new">${ico('plus')}<span>${esc(t('Nuevo archivo'))}</span></button><button class="files-action" data-a="files-new-folder">${ico('folder')}<span>${esc(t('Nueva carpeta'))}</span></button><button class="files-action" data-a="files-architecture">${ico('map')}<span>${esc(t('Arquitectura'))}</span></button></div>
            <div class="files-body"></div><footer class="files-foot"><span class="files-count"></span><a href="#/proyectos">${esc(t('Todos los proyectos'))}</a></footer>
          </div></aside><div class="ide-work"><div class="ed"><pre class="gut" aria-hidden="true"></pre><div class="cw"><pre class="hl" aria-hidden="true"><code></code></pre><textarea class="ta" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" aria-label="Editor"></textarea></div></div><div class="pv" hidden></div></div></div></div>`;
      const $ = s => el.querySelector(s), root = $('.ide'), ta = $('.ta'), code = $('.hl code'), hl = $('.hl'), pv = $('.pv'), estado = $('.ide-estado'), gutEl = $('.gut');
      const filesPanel = $('.ide-files'), filesBody = $('.files-body'), filesCount = $('.files-count');
      let filesOpen = innerWidth >= 760, filesView = 'tree', plegadas = new Set(datos.setting('ide_carpetas_plegadas') || []);
      const interno = d => d.name === '.nodustudio.json' || d.name.endsWith('/.nodustudio.json');
      function dibujarRama(node) {
        return `<ul class="file-tree">${node.folders.map(folder => {
          const cerrada = plegadas.has(folder.path);
          return `<li class="tree-folder"><div class="tree-row"><button class="tree-label" data-folder-toggle="${esc(folder.path)}" aria-expanded="${!cerrada}"><span class="tree-chevron">${cerrada ? '›' : '⌄'}</span>${ico('folder')}<span class="tree-name">${esc(folder.name)}</span></button><button class="tree-more" data-folder-menu="${esc(folder.path)}" aria-label="${esc(t('Opciones de carpeta'))}">···</button></div>${cerrada ? '' : dibujarRama(folder)}</li>`;
        }).join('')}${node.files.map(file => {
          const ext = file.name.split('.').at(-1).slice(0, 4).toUpperCase();
          return `<li class="tree-file"><div class="tree-row"><button class="tree-label ${doc?.id === file.id ? 'active' : ''}" data-file-id="${esc(file.id)}" title="${esc(file.name)}"><span class="tree-ext">${esc(ext || 'TXT')}</span><span class="tree-name">${esc(file.name.split('/').at(-1))}</span></button><button class="tree-more" data-file-menu="${esc(file.id)}" aria-label="${esc(t('Opciones de archivo'))}">···</button></div></li>`;
        }).join('')}</ul>`;
      }
      async function dibujarArquitectura(tree) {
        const docs = (await datos.list()).filter(d => !interno(d)), folders = [];
        const walk = n => { for (const f of n.folders) { folders.push(f); walk(f); } }; walk(tree);
        const tipos = new Map(); for (const d of docs) { const ext = d.name.includes('.') ? d.name.split('.').at(-1).toLowerCase() : 'sin extensión'; tipos.set(ext, (tipos.get(ext) || 0) + 1); }
        return `<section class="architecture-view"><div class="architecture-stats"><div><b>${docs.length}</b><small>${esc(t('archivos'))}</small></div><div><b>${folders.length}</b><small>${esc(t('carpetas'))}</small></div></div>
          <h3>${esc(t('Mapa del proyecto'))}</h3><div class="architecture-roots">${tree.folders.map(f => `<button data-folder-toggle="${esc(f.path)}">${ico('folder')}<span>${esc(f.name)}</span><small>${esc(t('carpeta'))}</small></button>`).join('') || `<p class="vacio">${esc(t('Todavía no hay carpetas'))}</p>`}</div>
          <h3>${esc(t('Archivos principales'))}</h3><div class="architecture-files">${docs.filter(d => /\.(html?|js|mjs|css|py|sql)$/i.test(d.name)).slice(0, 12).map(d => `<button data-file-id="${esc(d.id)}"><span>${ico('file')}</span><b>${esc(d.name)}</b></button>`).join('') || `<p class="vacio">${esc(t('Todavía no hay archivos'))}</p>`}</div>
          <h3>${esc(t('Tipos de archivo'))}</h3><div class="architecture-types">${[...tipos].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([ext, n]) => `<span><b>.${esc(ext)}</b><small>${n}</small></span>`).join('')}</div>
        </section>`;
      }
      async function pintarArchivos() {
        if (!activo || !filesBody) return;
        const tree = await arch()?.arbol(), docs = (await datos.list()).filter(d => !interno(d));
        if (!tree) return;
        filesCount.textContent = `${docs.length} ${t(docs.length === 1 ? 'archivo' : 'archivos')}`;
        if (filesView === 'architecture') {
          filesBody.innerHTML = await dibujarArquitectura(tree);
          $('[data-a=files-architecture] span').textContent = t('Explorador');
        } else {
          filesBody.innerHTML = docs.length ? dibujarRama(tree) : `<div class="files-empty">${ico('file')}<b>${esc(t('Aún no hay archivos'))}</b><small>${esc(t('Crea un archivo para empezar'))}</small></div>`;
          $('[data-a=files-architecture] span').textContent = t('Arquitectura');
        }
        filesPanel.classList.toggle('open', filesOpen);
        root.classList.toggle('files-open', filesOpen);
        root.classList.toggle('files-hidden', !filesOpen);
        $('[data-a=archivos]').setAttribute('aria-expanded', String(filesOpen));
      }
      function mostrarArchivos(visible = !filesOpen) { filesOpen = visible; pintarArchivos(); }
      root.classList.toggle('nums', !!datos.setting('ide_nums'));
      const gut = () => { if (root.classList.contains('nums')) gutEl.textContent = Array.from({ length: ta.value.split('\n').length }, (_, i) => i + 1).join('\n'); };
      const pinta = () => { code.innerHTML = L.resaltar(ta.value, lang) + '\n'; gut(); mm?.actualizar(); };
      const mmQuiere = () => { const v = datos.setting('minimapa'); return v === undefined || v === null ? innerWidth >= 900 : !!v; };
      const aplicarMM = () => { if (mmQuiere() && !mm) { mm = crearMinimapa({ ta, ed: $('.ed'), texto: () => ta.value, tokens: () => L.tokens(ta.value, lang) }); mm.actualizar(); } else if (!mmQuiere() && mm) { mm.destruir(); mm = null; } };
      const sync = () => { hl.scrollTop = ta.scrollTop; hl.scrollLeft = ta.scrollLeft; gutEl.scrollTop = ta.scrollTop; };
      const ins = (txt, back = 0) => { ta.focus(); if (!document.execCommand('insertText', false, txt)) { ta.setRangeText(txt, ta.selectionStart, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); } if (back) ta.selectionStart = ta.selectionEnd = ta.selectionEnd - back; };

      const setText = v => { ta.focus(); ta.select(); if (!document.execCommand('insertText', false, v)) { ta.value = v; ta.dispatchEvent(new Event('input')); } };
      /* ---- Buscar y reemplazar ---- */
      const f = { res: $('.f-res'), bar: $('.ide-find'), q: $('.f-q'), r: $('.f-r'), x: $('.f-x'), n: $('.f-n') };
      const rx = () => { const q = f.q.value; if (!q) return null; try { return new RegExp(f.x.checked ? q : q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'); } catch (e) { f.n.textContent = t('Expresión regular') + ' ✗'; return null; } };
      const ver = (a, b) => { ta.focus(); ta.setSelectionRange(a, b); ta.scrollTop = Math.max(0, ta.scrollHeight * a / Math.max(1, ta.value.length) - ta.clientHeight / 3); sync(); };
      const buscaSig = () => {
        const re = rx(); if (!re) return false; re.lastIndex = ta.selectionEnd; let m = re.exec(ta.value); if (!m) { re.lastIndex = 0; m = re.exec(ta.value); }
        if (!m || !m[0].length) { f.n.textContent = t('Sin resultados'); return false; } ver(m.index, m.index + m[0].length); f.n.textContent = ''; return true;
      };
      const reemplazar = () => { const re = rx(); if (!re) return; const s = ta.value.slice(ta.selectionStart, ta.selectionEnd); re.lastIndex = 0; const m = re.exec(s); if (s && m && m[0] === s) ins(f.x.checked ? s.replace(new RegExp(re.source, 'i'), f.r.value) : f.r.value); buscaSig(); };
      const todo = async () => { const re = rx(); if (!re) return; const n = (ta.value.match(re) || []).length; if (n) await snap('Antes de reemplazar'); if (n) setText(ta.value.replace(re, f.x.checked ? f.r.value : () => f.r.value)); f.n.textContent = n + ' ' + t('reemplazos'); };
      async function buscaTodos() {
        const re = rx(); if (!re) return; const docs = (await datos.list()).map(d => (doc && d.id === doc.id ? { ...d, text: doc.text } : d)), r = buscarEnTodos(docs, re);
        f.res.hidden = false; f.n.textContent = r.length ? `${r.length}${r.length >= 200 ? '+' : ''} ${t(r.length === 1 ? 'resultado' : 'resultados')}` : t('Sin resultados');
        f.res.innerHTML = r.map((x, i) => `<button class="f-it" data-i="${i}"><b>${esc(x.name)}</b><small>${x.linea + 1}</small><span>${esc(x.txt)}</span></button>`).join(''); f.res._r = r;
      }
      async function irA(x) { if (!doc || doc.id !== x.id) await abrir(x.id); const L = ta.value.split('\n'), a = L.slice(0, x.linea).reduce((s, l) => s + l.length + 1, 0); ver(a, a + (L[x.linea] || '').length); }
      const offIr = bus.on('ide:ir', async x => { const d = (await datos.list()).find(q => q.name === x.name && !q.deleted); if (d) irA({ id: d.id, linea: Math.max(0, x.linea - 1) }); });   // clic en «archivo:línea» de la consola
      const abrirInsertar = () => app.has('insertar') && app.use('insertar').abrir({ lang, seleccion: ta.value.slice(ta.selectionStart, ta.selectionEnd), ins }), abrirBuscar = () => { f.bar.hidden = false; const sel = ta.value.slice(ta.selectionStart, ta.selectionEnd); if (sel && !sel.includes('\n')) f.q.value = sel; f.q.focus(); f.q.select(); };
      f.bar.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); buscaSig(); } else if (e.key === 'Escape') { f.bar.hidden = true; f.res.hidden = true; ta.focus(); } });
      async function tabs() {
        const m = new Map((await datos.list()).filter(d => !interno(d)).map(d => [d.id, d.name])); if (!activo || !$('.ide-tabs')) return; abiertos = abiertos.filter(id => m.has(id));
        $('.ide-tabs').innerHTML = abiertos.map(id => `<div class="itab ${doc && id === doc.id ? 'on' : ''}" role="tab" data-id="${esc(id)}"><span>${esc(m.get(id))}</span><b data-x="${esc(id)}" aria-label="${esc(t('Cerrar'))}">×</b></div>`).join('');
      }
      async function abrir(id) {
        const d = await datos.get(id); if (!d || !activo) return false;
        if (interno(d)) return false;
        if (doc && pendiente) await datos.save(doc);
        if (!activo) return false;
        doc = { ...d }; pendiente = false; lang = L.porNombre(doc.name); ta.value = doc.text || ''; ta.scrollTop = 0; pinta();
        if (!abiertos.includes(doc.id)) abiertos.push(doc.id);
        datos.setSetting('ide_abiertos', abiertos); datos.setSetting('ide_ultimo', doc.id); estado.textContent = doc.name;
        history.replaceState(null, '', '#/ide/' + doc.id); await tabs(); await pintarArchivos();
        detach?.(); detach = mv()?.attach(ta, { lenguaje: L.simbolos(lang) }) ?? null; if (!pv.hidden) ejecutar(); return true;
      }
      async function crearArchivo(carpeta = '') {
        const inicial = carpeta ? `${carpeta}/archivo.js` : 'archivo.html', nombre = await arch()?.pedirNombre(inicial);
        if (!nombre) return;
        const d = await arch()?.nuevo({ nombre }); if (!d) { app.toast(t('No se pudo crear el archivo')); return; }
        await abrir(d.id); if (innerWidth < 760) mostrarArchivos(false);
      }
      async function crearCarpeta(parent = '') {
        const r = await ui()?.dialogo({ titulo: parent ? 'Nueva subcarpeta' : 'Nueva carpeta', campos: [{ id: 'nombre', label: 'Nombre de carpeta' }], ok: 'Crear' });
        if (!r) return;
        const x = await arch()?.crearCarpeta(parent, r.nombre);
        if (!x?.ok) { app.toast(t(x?.motivo === 'nombre-ocupado' ? 'Ya existe una carpeta con ese nombre' : 'No se pudo crear la carpeta')); return; }
        await pintarArchivos();
      }
      async function renombrarArchivo(id) {
        const d = await datos.get(id); if (!d) return;
        const nombre = await arch()?.pedirNombre(d.name, 'Renombrar'); if (!nombre) return;
        if (doc?.id === id) await guardar();
        const r = await arch()?.renombrar(id, nombre);
        if (!r) { app.toast(t('No se pudo renombrar el archivo')); return; }
        if (doc?.id === id) await abrir(id);
      }
      async function borrarArchivo(id) {
        const d = await datos.get(id); if (!d || !await ui()?.confirmar(`¿Enviar «${d.name}» a la papelera?`, 'Enviar a papelera', true)) return;
        if (doc?.id === id) await guardar();
        await arch()?.borrar(id); abiertos = abiertos.filter(x => x !== id); await datos.setSetting('ide_abiertos', abiertos);
        if (doc?.id === id) {
          doc = null; pendiente = false;
          const siguienteDoc = (await datos.list()).find(x => !interno(x));
          if (siguienteDoc) await abrir(siguienteDoc.id);
          else { ta.value = ''; pinta(); estado.textContent = ''; await tabs(); await pintarArchivos(); }
        } else { await tabs(); await pintarArchivos(); }
      }
      function menuArchivo(id) {
        ui()?.menu({ titulo: 'Opciones de archivo', items: [
          { ico: 'code', txt: 'Abrir', fn: () => abrir(id) },
          { ico: 'copy', txt: 'Duplicar', fn: async () => { if (doc?.id === id) await guardar(); const r = await arch()?.duplicar(id); if (r) await abrir(r.id); } },
          { ico: 'edit', txt: 'Renombrar', fn: () => renombrarArchivo(id) },
          { ico: 'trash', txt: 'Enviar a papelera', peligro: true, fn: () => borrarArchivo(id) }
        ] });
      }
      function menuCarpeta(ruta) {
        ui()?.menu({ titulo: 'Opciones de carpeta', items: [
          { ico: 'plus', txt: 'Nuevo archivo aquí', fn: () => crearArchivo(ruta) },
          { ico: 'folder', txt: 'Nueva subcarpeta', fn: () => crearCarpeta(ruta) },
          { ico: 'edit', txt: 'Renombrar carpeta', fn: async () => {
            const viejo = ruta.split('/').at(-1), r = await ui()?.dialogo({ titulo: 'Renombrar carpeta', campos: [{ id: 'nombre', label: 'Nombre de carpeta', valor: viejo }], ok: 'Renombrar' });
            if (!r) return; if (doc && doc.name.startsWith(ruta + '/')) await guardar(); const x = await arch()?.renombrarCarpeta(ruta, r.nombre);
            if (!x?.ok) { app.toast(t(x?.motivo === 'nombre-ocupado' ? 'Ya existe una carpeta con ese nombre' : 'No se pudo renombrar la carpeta')); return; }
            if (doc && x.ids?.includes(doc.id)) { doc = await datos.get(doc.id); estado.textContent = doc?.name || ''; }
            await tabs(); await pintarArchivos();
          } },
          { ico: 'copy', txt: 'Duplicar carpeta', fn: async () => { if (doc && doc.name.startsWith(ruta + '/')) await guardar(); const x = await arch()?.duplicarCarpeta(ruta); if (x?.ok) app.toast(t('Carpeta duplicada')); else app.toast(t('No se pudo duplicar la carpeta')); await pintarArchivos(); } },
          { ico: 'trash', txt: 'Enviar carpeta a papelera', peligro: true, fn: async () => {
            if (!await ui()?.confirmar(`¿Enviar «${ruta}» y su contenido a la papelera?`, 'Enviar a papelera', true)) return;
            if (doc && doc.name.startsWith(ruta + '/')) await guardar();
            const x = await arch()?.borrarCarpeta(ruta);
            if (!x?.ok) { app.toast(t(x?.motivo === 'papelera-limite' ? 'La carpeta es demasiado grande para la papelera; no se borró nada' : 'No se pudo enviar la carpeta a la papelera')); return; }
            const ids = new Set((await datos.list()).map(q => q.id)); abiertos = abiertos.filter(x => ids.has(x)); await datos.setSetting('ide_abiertos', abiertos);
            if (doc && !ids.has(doc.id)) { doc = null; pendiente = false; const siguienteDoc = (await datos.list()).find(q => !interno(q)); if (siguienteDoc) await abrir(siguienteDoc.id); else { ta.value = ''; pinta(); estado.textContent = ''; } }
            app.toast(t('Carpeta enviada a la papelera')); await tabs(); await pintarArchivos();
          } }
        ] });
      }
      async function ejecutar() {
        if (!activo || !ej() || !doc) return; pv.hidden = false; root.classList.add('con-pv');
        if (!vivo) { vivo = ej().montar(pv, { fresco: async () => (doc ? [{ ...doc, text: ta.value }, await datos.list()] : null) }); pv.insertAdjacentHTML('afterbegin', `<button class="ib pv-x" data-a="cerrarpv" aria-label="${esc(t('Cerrar'))}">${ico('x')}</button>`); }
        const todos = await datos.list(); if (activo) vivo.run(doc, todos);
      }
      const snap = e => (doc && app.has('versiones') ? app.use('versiones').guardar(doc, { etiqueta: e }) : null);   // versión de seguridad
      const guardar = async () => { if (doc) { clearTimeout(tpv); await datos.save(doc); pendiente = false; await snap('Guardado manual'); estado.textContent = t('Guardado'); } };

      ta.addEventListener('input', () => {
        doc.text = ta.value; pendiente = true; estado.textContent = t('Guardando…'); datos.saveSoon(doc); cancelAnimationFrame(rf); rf = requestAnimationFrame(pinta);
        if (!pv.hidden) { clearTimeout(tpv); tpv = setTimeout(ejecutar, 500); }
      });
      aplicarMM();
      ta.addEventListener('scroll', sync);
      ta.addEventListener('dragover', e => { if (e.dataTransfer?.types?.includes('Files')) e.preventDefault(); });
      ta.addEventListener('drop', async e => { if (!e.dataTransfer?.files?.length || !arch()) return; e.preventDefault(); const r = await arch().importar(e.dataTransfer.files); arch().informe(r); if (r.creados[0]) abrir(r.creados[0].id); });
      ta.addEventListener('keydown', e => {
        const m = e.ctrlKey || e.metaKey;
        if (m && e.key.toLowerCase() === 'f') { e.preventDefault(); abrirBuscar(); } else if (e.key === 'Tab') { e.preventDefault(); ins('    '); } else if (m && e.key === 'Enter') { e.preventDefault(); ejecutar(); } else if (m && e.key === 's') { e.preventDefault(); guardar(); }
      });
      ta.addEventListener('beforeinput', e => {
        const v = ta.value, s = ta.selectionStart, f = ta.selectionEnd, c = e.data, cod = lang !== 'txt' && lang !== 'md';
        if (e.inputType === 'insertLineBreak') {
          e.preventDefault(); const ls = v.lastIndexOf('\n', s - 1) + 1, ind = v.slice(ls, s).match(/^\s*/)[0], p = v[s - 1], n = v[s];
          if (cod && (p === '{' || p === '[') && (n === '}' || n === ']')) ins('\n' + ind + '    \n' + ind, ind.length + 1); else ins('\n' + ind + (cod && p && '{[('.includes(p) ? '    ' : '')); return;
        }
        if (e.inputType !== 'insertText' || !c || c.length !== 1 || !cod) return;
        if (s === f && v[s] === c && ')]}"\'`'.includes(c)) { e.preventDefault(); ta.selectionStart = ta.selectionEnd = s + 1; return; }
        if (PAR[c]) { if ('"\'`'.includes(c) && /\w/.test(v[s - 1] || '')) return; e.preventDefault(); const sel = v.slice(s, f); ins(c + sel + PAR[c], sel ? 0 : 1); }
      });
      const siguiente = async () => {
        const docs = (await datos.list()).filter(q => !interno(q)), ids = new Set(docs.map(q => q.id)), id = abiertos.find(x => ids.has(x)) ?? docs[0]?.id;
        if (id == null || !(await abrir(id))) app.navigate('proyectos');
      };
      const click = async e => {
        const toggle = e.target.closest('[data-folder-toggle]');
        if (toggle) {
          const path = toggle.dataset.folderToggle;
          if (filesView === 'architecture') { filesView = 'tree'; plegadas.delete(path); }
          else if (plegadas.has(path)) plegadas.delete(path); else plegadas.add(path);
          await datos.setSetting('ide_carpetas_plegadas', [...plegadas]); await pintarArchivos(); return;
        }
        const fileButton = e.target.closest('[data-file-id]');
        if (fileButton) { await abrir(normalizarIdArchivo(fileButton.dataset.fileId)); if (innerWidth < 760) mostrarArchivos(false); return; }
        const fileMore = e.target.closest('[data-file-menu]');
        if (fileMore) { menuArchivo(normalizarIdArchivo(fileMore.dataset.fileMenu)); return; }
        const folderMore = e.target.closest('[data-folder-menu]');
        if (folderMore) { menuCarpeta(folderMore.dataset.folderMenu); return; }
        const fi = e.target.closest('.f-it'); if (fi) { irA(f.res._r[+fi.dataset.i]); return; }
        const x = e.target.closest('[data-x]'), tb = e.target.closest('.itab'), a = e.target.closest('[data-a]')?.dataset.a;
        if (a === 'archivos') mostrarArchivos(); else if (a === 'files-close') mostrarArchivos(false);
        else if (a === 'files-new') crearArchivo();
        else if (a === 'files-new-folder') crearCarpeta();
        else if (a === 'files-architecture') { filesView = filesView === 'tree' ? 'architecture' : 'tree'; pintarArchivos(); }
        else if (x) { e.stopPropagation(); const id = +x.dataset.x || x.dataset.x; abiertos = abiertos.filter(i => i !== id); datos.setSetting('ide_abiertos', abiertos); if (doc && id === doc.id) await siguiente(); else tabs(); }
        else if (tb) abrir(+tb.dataset.id || tb.dataset.id);
        else if (a === 'run') ejecutar();
        else if (a === 'ia' && doc && app.has('ia')) { await guardar(); app.use('ia').abrir({ nombre: doc.name, texto: ta.value }); }
        else if (a === 'insertar') abrirInsertar(); else if (a === 'buscar') abrirBuscar(); else if (a === 'f-sig') buscaSig(); else if (a === 'f-rep') reemplazar(); else if (a === 'f-todo') todo(); else if (a === 'f-todos') buscaTodos(); else if (a === 'f-x') { f.bar.hidden = true; f.res.hidden = true; ta.focus(); }
        else if (a === 'cerrarpv') { vivo?.stop(); pv.hidden = true; root.classList.remove('con-pv'); }
        else if (a === 'nuevo' && arch()) { const n = await arch().pedirNombre(); if (n) { const d = await arch().nuevo({ nombre: n }); if (d) abrir(d.id); } }
        else if (a === 'mas' && ui()) ui().menu({ titulo: doc?.name || 'Archivo', items: [
          { ico: 'sym', txt: 'Insertar', fn: abrirInsertar }, { ico: 'hist', txt: 'Historial de versiones', fn: async () => { await guardar(); app.navigate('versiones/' + doc.id); } }, { ico: 'search', txt: 'Buscar y reemplazar', fn: abrirBuscar }, { ico: 'wand', txt: 'Formatear', fn: async () => { await snap('Antes de formatear'); setText(L.formatear(ta.value, lang)); } }, { ico: 'broom', txt: 'Limpiar caracteres raros', fn: async () => { await snap('Antes de limpiar'); setText(L.limpiar(ta.value)); } },
          { ico: 'list', txt: 'Números de línea', fn: () => { const v = !root.classList.contains('nums'); root.classList.toggle('nums', v); datos.setSetting('ide_nums', v); gut(); sync(); } },
          { ico: 'map', txt: mm ? 'Ocultar minimapa' : 'Minimapa', fn: async () => { await datos.setSetting('minimapa', !mm); aplicarMM(); } },
          { ico: 'zen', txt: 'Modo Zen', fn: () => ui().modo('zen', true) },
          { ico: 'folder', txt: 'Importar archivos…', fn: async () => { const r = await arch()?.elegirYImportar(); if (r) { arch().informe(r); if (r.creados[0]) abrir(r.creados[0].id); } } },
          { ico: 'file', txt: 'Exportar este archivo', fn: () => arch()?.exportarArchivo(doc) },
          { ico: 'edit', txt: 'Renombrar', fn: async () => { const n = await arch()?.pedirNombre(doc.name, 'Renombrar'); if (n) { await guardar(); await arch().renombrar(doc.id, n); abrir(doc.id); } } },
          { ico: 'trash', txt: 'Eliminar', peligro: true, fn: async () => { if (await ui().confirmar('¿Eliminar este archivo?', 'Eliminar', true)) { await arch().borrar(doc.id); abiertos = abiertos.filter(i => i !== doc.id); doc = null; await siguiente(); } } },
          { ico: 'wand', txt: 'Asistente IA', ruta: 'ia' }, { ico: 'folder', txt: 'Mis proyectos', ruta: 'proyectos' }] });
      };
      el.addEventListener('click', click);
      const off = bus.on('datos:saved', ({ id }) => { if (doc && id === doc.id && !pendiente) estado.textContent = t('Guardado'); else if (doc && id === doc.id) { pendiente = false; estado.textContent = t('Guardado'); } });
      const off2 = bus.on('archivos:cambio', async e => {
        if (doc && e?.renombrada && e.ids?.includes(doc.id)) { doc = await datos.get(doc.id); if (doc) estado.textContent = doc.name; }
        await tabs(); await pintarArchivos();
      });

      let id = +ctx.params[0] || ctx.params[0] || datos.setting('ide_ultimo');
      if (!id || !(await abrir(id))) {
        const primero = (await datos.list()).find(q => !interno(q)); if (primero) await abrir(primero.id); else { const d = await arch()?.nuevo({ nombre: 'index.html' }); if (d) await abrir(d.id); }
      }
      await pintarArchivos();
      return () => { activo = false; el.removeEventListener('click', click); off(); off2(); offIr(); detach?.(); vivo?.destroy(); mm?.destruir(); clearTimeout(tpv); if (doc && pendiente) datos.save(doc); };
    }
    return { _ide: ide };
  },
  routes: { ide: (el, ctx, app) => app.use('ide')._ide(el, ctx) }
};
