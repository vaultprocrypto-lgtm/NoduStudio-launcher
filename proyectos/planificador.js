import { esc } from '../main.js';

export const COLORES = ['#5b7cfa', '#19a987', '#e69b35', '#db5b72', '#9b6ce0', '#168da8'];
export const SECCIONES_PLANIFICADOR = [
  ['hoja-de-ruta', 'Hoja de ruta'], ['changelog', 'Changelog'], ['timeline', 'Timeline'],
  ['documentacion', 'Documentación'], ['pitch', 'Pitch']
];
const HOY = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const idNuevo = () => globalThis.crypto?.randomUUID?.() || `plan-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const texto = (x, max) => String(x ?? '').trim().slice(0, max);
const idSeguro = x => /^[\w-]{1,80}$/.test(String(x ?? '')) ? String(x) : '';
const validarFecha = x => /^\d{4}-\d{2}-\d{2}$/.test(String(x)) && !Number.isNaN(Date.parse(`${x}T00:00:00Z`)) && new Date(`${x}T00:00:00Z`).toISOString().slice(0, 10) === x;
const colorValido = x => COLORES.includes(x) ? x : COLORES[0];
export function crearAlmacen(v = {}) {
  const hito = x => x && typeof x === 'object' && x.id && x.titulo ? {
    id: idSeguro(x.id), titulo: texto(x.titulo, 100), fecha: validarFecha(x.fecha) ? x.fecha : HOY(),
    nota: texto(x.nota, 600), etiqueta: texto(x.etiqueta, 32), color: colorValido(x.color), hecho: !!x.hecho
  } : null;
  const changelog = x => x && typeof x === 'object' && x.id && x.titulo ? {
    id: idSeguro(x.id), titulo: texto(x.titulo, 100), fecha: validarFecha(x.fecha) ? x.fecha : HOY(),
    nota: texto(x.nota, 1000), tipo: ['Nuevo', 'Mejora', 'Corregido'].includes(x.tipo) ? x.tipo : 'Nuevo'
  } : null;
  const documento = x => x && typeof x === 'object' && x.id && x.titulo ? {
    id: idSeguro(x.id), titulo: texto(x.titulo, 100), cuerpo: texto(x.cuerpo, 12000),
    actualizado: Number.isFinite(x.actualizado) ? x.actualizado : Date.now()
  } : null;
  const pitch = x => x && typeof x === 'object' && x.id && x.titulo ? {
    id: idSeguro(x.id), titulo: texto(x.titulo, 100), subtitulo: texto(x.subtitulo, 180),
    color: colorValido(x.color),     diapositivas: (Array.isArray(x.diapositivas) ? x.diapositivas : []).map(s => s && ({
      id: idSeguro(s.id), titulo: texto(s.titulo, 100), cuerpo: texto(s.cuerpo, 3000)
    })).filter(s => s?.id && s.titulo).slice(0, 30)
  } : null;
  return {
    hitos: (Array.isArray(v.hitos) ? v.hitos : []).map(hito).filter(x => x?.id && x.titulo).slice(0, 200),
    cambios: (Array.isArray(v.cambios) ? v.cambios : []).map(changelog).filter(x => x?.id && x.titulo).slice(0, 300),
    documentos: (Array.isArray(v.documentos) ? v.documentos : []).map(documento).filter(x => x?.id && x.titulo).slice(0, 100),
    pitches: (Array.isArray(v.pitches) ? v.pitches : []).map(pitch).filter(x => x?.id && x.titulo).slice(0, 30),
    pitchActivo: texto(v.pitchActivo, 80)
  };
}

export function ordenarPorFecha(lista) {
  return [...lista].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.titulo.localeCompare(b.titulo));
}

const atributoColor = c => `style="--planner-item:${colorValido(c)}"`;
const fechaBonita = (iso, locale) => new Date(`${iso}T00:00:00Z`).toLocaleDateString(locale || undefined, { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });

export default {
  name: 'planificador', deps: ['datos', 'ui'],
  async init(app) {
    const datos = app.use('datos'), bus = app.bus, t = k => app.has('idiomas') ? app.use('idiomas').T(k) : k;
    await datos.localOnly();
    let store = crearAlmacen(await datos.kvGet('planificador', {}));
    const guardar = async () => {
      store = crearAlmacen(store);
      await datos.kvSet('planificador', store);
      bus.emit('planificador:cambio', {});
    };
    const mensaje = x => app.toast(t(x));
    const selectorColor = actual => `<div class="planner-colors" role="group" aria-label="${esc(t('Color'))}">${COLORES.map(c => `<button type="button" class="planner-color ${actual === c ? 'selected' : ''}" data-color="${c}" aria-label="${esc(t('Color'))} ${c}" aria-pressed="${actual === c}" style="--planner-item:${c}"></button>`).join('')}</div>`;
    const boton = (accion, nombre, clase = '') => `<button type="button" class="btn planner-button ${clase}" data-a="${accion}">${esc(t(nombre))}</button>`;

    function formulario(tipo, actual = null, pitchId = null, slideId = null) {
      const esHito = tipo === 'hito', esCambio = tipo === 'cambio', esDocumento = tipo === 'documento', esPitch = tipo === 'pitch', esDiapositiva = tipo === 'diapositiva';
      const titulo = t(esHito ? 'Hito de hoja de ruta' : esCambio ? 'Entrada de changelog' : esDocumento ? 'Nota o documentación' : esPitch ? 'Presentación' : 'Diapositiva');
      const h = app.use('ui').hoja({ titulo, html: `<form class="planner-form">
        <label class="l">${esc(t('Título'))}<input class="campo" name="titulo" maxlength="100" required value="${esc(actual?.titulo || '')}" placeholder="${esc(t(esDocumento ? 'Idea, decisión o nota' : esDiapositiva ? 'Título de la diapositiva' : esPitch ? 'Presentación del proyecto' : esCambio ? 'Título del cambio' : 'Nombre del hito'))}"></label>
        ${esHito || esCambio ? `<label class="l">${esc(t('Fecha'))}<input class="campo" type="date" name="fecha" value="${esc(actual?.fecha || HOY())}" required></label>` : ''}
        ${esHito ? `<label class="l">${esc(t('Etiqueta'))}<input class="campo" name="etiqueta" maxlength="32" value="${esc(actual?.etiqueta || '')}" placeholder="${esc(t('Ej. Diseño, Beta, Lanzamiento'))}"></label>` : ''}
        ${esCambio ? `<label class="l">${esc(t('Tipo'))}<select class="campo" name="tipo">${['Nuevo', 'Mejora', 'Corregido'].map(x => `<option value="${x}" ${actual?.tipo === x ? 'selected' : ''}>${esc(t(x))}</option>`).join('')}</select></label>` : ''}
        ${esPitch ? `<label class="l">${esc(t('Subtítulo'))}<input class="campo" name="subtitulo" maxlength="180" value="${esc(actual?.subtitulo || '')}" placeholder="${esc(t('Una frase para presentar el proyecto'))}"></label><label class="l">${esc(t('Color de la presentación'))}${selectorColor(actual?.color || COLORES[0])}<input type="hidden" name="color" value="${esc(colorValido(actual?.color))}"></label>` : ''}
        ${esHito ? `<label class="l">${esc(t('Color'))}${selectorColor(actual?.color || COLORES[0])}<input type="hidden" name="color" value="${esc(colorValido(actual?.color))}"></label>` : ''}
        ${esDocumento || esCambio || esHito || esDiapositiva ? `<label class="l">${esc(t(esDiapositiva ? 'Contenido' : esDocumento ? 'Notas e ideas' : 'Descripción'))}<textarea class="campo" name="${esDocumento || esDiapositiva ? 'cuerpo' : 'nota'}" rows="${esDiapositiva ? 8 : 5}" maxlength="${esDocumento ? 12000 : esDiapositiva ? 3000 : esCambio ? 1000 : 600}" placeholder="${esc(t(esDocumento ? 'Apunta ideas, decisiones y documentación del proyecto…' : esDiapositiva ? 'Escribe el contenido. Cada salto de línea se conserva en la exportación.' : 'Añade contexto o detalles…'))}">${esc(actual?.[esDocumento || esDiapositiva ? 'cuerpo' : 'nota'] || '')}</textarea></label>` : ''}
        <p class="err planner-form-error" role="alert"></p><button class="btn btn-primario" type="submit">${esc(t('Guardar'))}</button></form>` });
      const form = h.el.querySelector('form'), color = form.querySelector('[name=color]');
      form.addEventListener('click', e => {
        const c = e.target.closest('[data-color]'); if (!c || !color) return;
        color.value = c.dataset.color;
        form.querySelectorAll('[data-color]').forEach(x => { const selected = x === c; x.classList.toggle('selected', selected); x.setAttribute('aria-pressed', String(selected)); });
      });
      form.addEventListener('submit', async e => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(form)), id = actual?.id || idNuevo();
        if (!texto(f.titulo, 100)) { form.querySelector('.planner-form-error').textContent = t('Escribe un título.'); return; }
        if ((esHito || esCambio) && !validarFecha(f.fecha)) { form.querySelector('.planner-form-error').textContent = t('Elige una fecha válida.'); return; }
        if (esHito) {
          const item = { id, titulo: texto(f.titulo, 100), fecha: f.fecha, etiqueta: texto(f.etiqueta, 32), nota: texto(f.nota, 600), color: colorValido(f.color), hecho: !!actual?.hecho };
          store.hitos = [item, ...store.hitos.filter(x => x.id !== id)];
        } else if (esCambio) {
          store.cambios = [{ id, titulo: texto(f.titulo, 100), fecha: f.fecha, tipo: ['Nuevo', 'Mejora', 'Corregido'].includes(f.tipo) ? f.tipo : 'Nuevo', nota: texto(f.nota, 1000) }, ...store.cambios.filter(x => x.id !== id)];
        } else if (esDocumento) {
          store.documentos = [{ id, titulo: texto(f.titulo, 100), cuerpo: texto(f.cuerpo, 12000), actualizado: Date.now() }, ...store.documentos.filter(x => x.id !== id)];
        } else if (esPitch) {
          const p = { ...(actual || { id, diapositivas: [] }), id, titulo: texto(f.titulo, 100), subtitulo: texto(f.subtitulo, 180), color: colorValido(f.color) };
          store.pitches = [p, ...store.pitches.filter(x => x.id !== id)];
          store.pitchActivo = p.id;
        } else if (esDiapositiva) {
          const p = store.pitches.find(x => x.id === pitchId); if (!p) return;
          const s = { id: slideId || id, titulo: texto(f.titulo, 100), cuerpo: texto(f.cuerpo, 3000) };
          p.diapositivas = slideId ? p.diapositivas.map(x => x.id === slideId ? s : x) : [...p.diapositivas, s];
        }
        await guardar(); h.cerrar(); app.render();
      });
    }

    function pitchActivo() { return store.pitches.find(p => p.id === store.pitchActivo) || store.pitches[0] || null; }
    function imprimirPitch(p) {
      if (!p?.diapositivas.length) { mensaje('Añade al menos una diapositiva para exportar.'); return; }
      if (typeof globalThis.print !== 'function') { mensaje('La exportación PDF requiere un navegador con impresión.'); return; }
      globalThis.print();
    }
    function descargar(nombre, contenido, tipo) {
      const url = URL.createObjectURL(new Blob([contenido], { type })), a = document.createElement('a');
      a.href = url; a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function renderRoadmap() {
      const hitos = ordenarPorFecha(store.hitos);
      return `<section class="planner-content"><header class="planner-section-head"><div><p class="planner-kicker">${esc(t('DEL PRIMER PASO AL LANZAMIENTO'))}</p><h2>${esc(t('Hoja de ruta'))}</h2><p>${esc(t('Define hitos, fechas y avances del proyecto.'))}</p></div>${boton('nuevo-hito', 'Añadir hito', 'btn-primario')}</header>
        ${hitos.length ? `<div class="planner-roadmap">${hitos.map((x, i) => `<article class="planner-milestone ${x.hecho ? 'done' : ''}" ${atributoColor(x.color)}><div class="planner-milestone-rail"><span>${x.hecho ? '✓' : String(i + 1).padStart(2, '0')}</span></div><div class="planner-card"><div class="planner-card-top"><time datetime="${esc(x.fecha)}">${esc(fechaBonita(x.fecha))}</time>${x.etiqueta ? `<span class="planner-tag">${esc(x.etiqueta)}</span>` : ''}</div><h3>${esc(x.titulo)}</h3>${x.nota ? `<p>${esc(x.nota)}</p>` : ''}<footer>${boton(`hito-done:${x.id}`, x.hecho ? 'Reabrir' : 'Marcar como hecho')}${boton(`hito-edit:${x.id}`, 'Editar')}${boton(`hito-delete:${x.id}`, 'Eliminar', 'planner-danger')}</footer></div></article>`).join('')}</div>` : `<div class="planner-empty"><span>◎</span><h3>${esc(t('Tu hoja de ruta empieza aquí'))}</h3><p>${esc(t('Añade objetivos y fechas para visualizar el avance.'))}</p>${boton('nuevo-hito', 'Crear primer hito', 'btn-primario')}</div>`}
      </section>`;
    }
    function renderChangelog() {
      const cambios = [...store.cambios].sort((a, b) => b.fecha.localeCompare(a.fecha));
      return `<section class="planner-content"><header class="planner-section-head"><div><p class="planner-kicker">${esc(t('HISTORIAL DEL PROYECTO'))}</p><h2>${esc(t('Changelog'))}</h2><p>${esc(t('Registra novedades, mejoras y correcciones.'))}</p></div>${boton('nuevo-cambio', 'Añadir cambio', 'btn-primario')}</header>
        ${cambios.length ? `<div class="planner-log">${cambios.map(x => `<article class="planner-log-item"><div><span class="planner-log-type type-${x.tipo.toLowerCase()}">${esc(t(x.tipo))}</span><time datetime="${esc(x.fecha)}">${esc(fechaBonita(x.fecha))}</time></div><h3>${esc(x.titulo)}</h3>${x.nota ? `<p>${esc(x.nota)}</p>` : ''}<footer>${boton(`cambio-edit:${x.id}`, 'Editar')}${boton(`cambio-delete:${x.id}`, 'Eliminar', 'planner-danger')}</footer></article>`).join('')}</div>` : `<div class="planner-empty"><span>✳</span><h3>${esc(t('Aún no hay cambios registrados'))}</h3><p>${esc(t('Anota los avances para tener un changelog claro.'))}</p>${boton('nuevo-cambio', 'Añadir cambio', 'btn-primario')}</div>`}
      </section>`;
    }
    async function renderTimeline() {
      const plazos = app.has('plazos') ? await app.use('plazos').lista() : [];
      const items = [
        ...store.hitos.map(x => ({ id: x.id, titulo: x.titulo, fecha: x.fecha, color: x.color, hecho: x.hecho, tipo: 'Hito' })),
        ...plazos.map(x => ({ id: x.id, titulo: x.nombre, fecha: x.fecha, color: COLORES[4], hecho: x.hecho, tipo: 'Plazo' }))
      ].sort((a, b) => a.fecha.localeCompare(b.fecha));
      return `<section class="planner-content"><header class="planner-section-head"><div><p class="planner-kicker">${esc(t('EL PROYECTO, A LO LARGO DEL TIEMPO'))}</p><h2>${esc(t('Timeline'))}</h2><p>${esc(t('Una vista visual de hitos y fechas límite.'))}</p></div><a class="btn planner-button" href="#/plazos">${esc(t('Gestionar plazos'))}</a></header>
        ${items.length ? `<div class="planner-timeline">${items.map(x => `<article class="planner-timeline-item ${x.hecho ? 'done' : ''}" ${atributoColor(x.color)}><span class="planner-timeline-dot"></span><time datetime="${esc(x.fecha)}">${esc(fechaBonita(x.fecha))}</time><div><span class="planner-tag">${esc(t(x.tipo))}</span><h3>${esc(x.titulo)}</h3>${x.hecho ? `<small>${esc(t('Completado'))}</small>` : ''}</div></article>`).join('')}</div>` : `<div class="planner-empty"><span>⌁</span><h3>${esc(t('Todavía no hay fechas en tu timeline'))}</h3><p>${esc(t('Crea hitos o plazos y aparecerán aquí ordenados por fecha.'))}</p>${boton('nuevo-hito', 'Añadir primer hito', 'btn-primario')}</div>`}
      </section>`;
    }
    function renderDocs() {
      const docs = [...store.documentos].sort((a, b) => b.actualizado - a.actualizado);
      return `<section class="planner-content"><header class="planner-section-head"><div><p class="planner-kicker">${esc(t('IDEAS, DECISIONES Y CONTEXTO'))}</p><h2>${esc(t('Documentación y notas'))}</h2><p>${esc(t('Un espacio local para guardar ideas y apuntes del proyecto.'))}</p></div><div class="planner-actions">${docs.length ? boton('exportar-notas', 'Exportar notas') : ''}${boton('nueva-nota', 'Nueva nota', 'btn-primario')}</div></header>
        ${docs.length ? `<div class="planner-doc-grid">${docs.map(x => `<article class="planner-doc"><span class="planner-doc-icon">✎</span><h3>${esc(x.titulo)}</h3><p>${esc(x.cuerpo || t('Sin contenido todavía'))}</p><small>${esc(t('Actualizado'))} · ${esc(new Date(x.actualizado).toLocaleDateString())}</small><footer>${boton(`doc-edit:${x.id}`, 'Editar')}${boton(`doc-delete:${x.id}`, 'Eliminar', 'planner-danger')}${boton(`doc-export:${x.id}`, 'Descargar .md')}</footer></article>`).join('')}</div>` : `<div class="planner-empty"><span>✎</span><h3>${esc(t('Ideas, decisiones y notas en un solo lugar'))}</h3><p>${esc(t('Crea un bloc de notas para documentar lo que se te ocurra.'))}</p>${boton('nueva-nota', 'Crear una nota', 'btn-primario')}</div>`}
      </section>`;
    }
    function renderPitch() {
      const pitches = store.pitches, p = pitchActivo();
      const deck = p ? `<article class="planner-pitch-card"><div class="planner-pitch-card-top" ${atributoColor(p.color)}><span>✦</span><small>${esc(t('PRESENTACIÓN DEL PROYECTO'))}</small></div><div class="planner-pitch-body"><h3>${esc(p.titulo)}</h3><p>${esc(p.subtitulo || t('Añade una frase para presentar tu proyecto.'))}</p><footer>${boton(`pitch-edit:${p.id}`, 'Editar presentación')}${boton(`pitch-delete:${p.id}`, 'Eliminar', 'planner-danger')}</footer></div></article>
        ${p.diapositivas.length ? `<div class="planner-slides-editor"><header><h3>${esc(t('Diapositivas'))}<span>${p.diapositivas.length}</span></h3>${boton('nueva-diapositiva', 'Añadir diapositiva', 'btn-primario')}</header><ol>${p.diapositivas.map((s, i) => `<li><span class="slide-count">${String(i + 1).padStart(2, '0')}</span><div><b>${esc(s.titulo)}</b><p>${esc(s.cuerpo || '')}</p></div><footer>${boton(`slide-edit:${s.id}`, 'Editar')}${boton(`slide-delete:${s.id}`, 'Eliminar', 'planner-danger')}</footer></li>`).join('')}</ol></div>` : `<div class="planner-empty planner-empty-compact"><h3>${esc(t('Aún no hay diapositivas'))}</h3><p>${esc(t('Añade contenido y prepara el pitch para presentar tu proyecto.'))}</p>${boton('nueva-diapositiva', 'Añadir primera diapositiva', 'btn-primario')}</div>`}
        <div class="planner-actions pitch-tools">${boton('pitch-pdf', 'Exportar a PDF', 'btn-primario')}${boton('nueva-diapositiva', 'Añadir diapositiva')}</div>
        <div class="planner-pitch-print">${p.diapositivas.map((s, i) => `<article class="pitch-slide" ${atributoColor(p.color)}><div class="pitch-slide-inner"><p class="planner-kicker">${esc(i === 0 ? t('PRESENTACIÓN DEL PROYECTO') : `${p.titulo} · ${String(i + 1).padStart(2, '0')}`)}</p><span class="pitch-accent"></span><h1>${esc(i === 0 ? p.titulo : s.titulo)}</h1>${i === 0 && p.subtitulo ? `<h2>${esc(p.subtitulo)}</h2>` : ''}${i === 0 && s.titulo !== p.titulo ? `<h3>${esc(s.titulo)}</h3>` : ''}<p class="pitch-slide-body">${esc(s.cuerpo)}</p><footer>${esc(p.titulo)} <span>${String(i + 1).padStart(2, '0')} / ${String(p.diapositivas.length).padStart(2, '0')}</span></footer></div></article>`).join('')}</div>`
        : `<div class="planner-empty"><span>✦</span><h3>${esc(t('Prepara una presentación para tu proyecto'))}</h3><p>${esc(t('Crea diapositivas, organiza tu historia y exporta un PDF para compartir tu pitch.'))}</p>${boton('nuevo-pitch', 'Crear presentación', 'btn-primario')}</div>`;
      return `<section class="planner-content"><header class="planner-section-head"><div><p class="planner-kicker">${esc(t('CUENTA LA HISTORIA DE TU PROYECTO'))}</p><h2>${esc(t('Creador de pitch'))}</h2><p>${esc(t('Diseña una presentación textual y expórtala como PDF.'))}</p></div><div class="planner-actions">${p ? boton('nuevo-pitch', 'Nueva presentación') : ''}</div></header>
        ${pitches.length > 1 ? `<label class="planner-deck-select">${esc(t('Presentación'))}<select class="campo" data-a="pitch-select">${pitches.map(x => `<option value="${esc(x.id)}" ${x.id === p.id ? 'selected' : ''}>${esc(x.titulo)}</option>`).join('')}</select></label>` : ''}${deck}</section>`;
    }

    async function pantalla(el, ctx) {
      let vivo = true;
      const tab = SECCIONES_PLANIFICADOR.some(x => x[0] === ctx.params[0]) ? ctx.params[0] : 'hoja-de-ruta';
      const vistas = { 'hoja-de-ruta': renderRoadmap, changelog: renderChangelog, timeline: renderTimeline, documentacion: renderDocs, pitch: renderPitch };
      const contenido = await vistas[tab](); if (!vivo) return () => {};
      el.innerHTML = `<main class="planner"><header class="planner-head"><div><p class="planner-kicker">${esc(t('TU ESPACIO DE PLANIFICACIÓN'))}</p><h1>${esc(t('Planificador'))}</h1><p>${esc(t('Organiza hitos, registra cambios, documenta ideas y presenta tu proyecto.'))}</p></div><span class="planner-local">${esc(t('Guardado en este dispositivo'))}</span></header>
        <nav class="planner-tabs" aria-label="${esc(t('Secciones del planificador'))}">${SECCIONES_PLANIFICADOR.map(([id, label]) => `<a href="#/planificador/${id}" ${tab === id ? 'aria-current="page"' : ''}>${esc(t(label))}</a>`).join('')}</nav>${contenido}</main>`;
      const click = async e => {
        const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, [act, ...parts] = a.split(':'), id = parts.join(':');
        if (act === 'nuevo-hito') formulario('hito');
        else if (act === 'nuevo-cambio') formulario('cambio');
        else if (act === 'nueva-nota') formulario('documento');
        else if (act === 'nuevo-pitch') formulario('pitch');
        else if (act === 'nueva-diapositiva') formulario('diapositiva', null, pitchActivo()?.id);
        else if (act === 'hito-edit') { const x = store.hitos.find(q => q.id === id); if (x) formulario('hito', x); }
        else if (act === 'hito-done') { store.hitos = store.hitos.map(x => x.id === id ? { ...x, hecho: !x.hecho } : x); await guardar(); app.render(); }
        else if (act === 'hito-delete' && await app.use('ui').confirmar(t('¿Eliminar este hito?'), t('Eliminar'), true)) { store.hitos = store.hitos.filter(x => x.id !== id); await guardar(); app.render(); }
        else if (act === 'cambio-edit') { const x = store.cambios.find(q => q.id === id); if (x) formulario('cambio', x); }
        else if (act === 'cambio-delete' && await app.use('ui').confirmar(t('¿Eliminar esta entrada?'), t('Eliminar'), true)) { store.cambios = store.cambios.filter(x => x.id !== id); await guardar(); app.render(); }
        else if (act === 'doc-edit') { const x = store.documentos.find(q => q.id === id); if (x) formulario('documento', x); }
        else if (act === 'doc-delete' && await app.use('ui').confirmar(t('¿Eliminar esta nota?'), t('Eliminar'), true)) { store.documentos = store.documentos.filter(x => x.id !== id); await guardar(); app.render(); }
        else if (act === 'doc-export') { const x = store.documentos.find(q => q.id === id); if (x) descargar(`${x.titulo.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'nota'}.md`, `# ${x.titulo}\n\n${x.cuerpo}\n`, 'text/markdown;charset=utf-8'); }
        else if (act === 'exportar-notas') { descargar('documentacion-nodustudio.md', store.documentos.map(x => `# ${x.titulo}\n\n${x.cuerpo}`).join('\n\n---\n\n'), 'text/markdown;charset=utf-8'); }
        else if (act === 'pitch-edit') { const x = store.pitches.find(q => q.id === id); if (x) formulario('pitch', x); }
        else if (act === 'pitch-delete' && await app.use('ui').confirmar(t('¿Eliminar esta presentación y sus diapositivas?'), t('Eliminar'), true)) { store.pitches = store.pitches.filter(x => x.id !== id); if (store.pitchActivo === id) store.pitchActivo = store.pitches[0]?.id || ''; await guardar(); app.render(); }
        else if (act === 'slide-edit') { const p = pitchActivo(), x = p?.diapositivas.find(q => q.id === id); if (x) formulario('diapositiva', x, p.id, x.id); }
        else if (act === 'slide-delete' && await app.use('ui').confirmar(t('¿Eliminar esta diapositiva?'), t('Eliminar'), true)) { const p = pitchActivo(); if (p) { p.diapositivas = p.diapositivas.filter(x => x.id !== id); await guardar(); app.render(); } }
        else if (act === 'pitch-pdf') imprimirPitch(pitchActivo());
      };
      const change = async e => {
        const s = e.target.closest('[data-a=pitch-select]'); if (!s) return;
        store.pitchActivo = s.value; await guardar(); app.render();
      };
      el.addEventListener('click', click); el.addEventListener('change', change);
      return () => { vivo = false; el.removeEventListener('click', click); el.removeEventListener('change', change); };
    }
    return {
      datos: async () => crearAlmacen(await datos.kvGet('planificador', {})),
      _pantalla: pantalla
    };
  },
  routes: { planificador: (el, ctx, app) => app.use('planificador')._pantalla(el, ctx) }
};
