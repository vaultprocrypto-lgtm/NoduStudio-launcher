/**
 * proyectos/creador.js — CREAR Y GESTIONAR PROYECTOS (asistente con 3 modos + recomendación)
 * Un proyecto es una carpeta de primer nivel con un archivo «.nodustudio.json» (ver proyectos/plantillas.js): se sincroniza, se exporta en ZIP y se importa como cualquier archivo.
 * Asistente (botón «Nuevo proyecto» en Mis proyectos y en la ventana de lenguaje del IDE): nombre, descripción (opcional), modo (simple · estándar · profesional), tipo
 *   (web · python · sql · js) y la lista de archivos que se van a crear. «Recomendar» elige modo y tipo leyendo la descripción (por reglas, sin IA ni servidor).
 * Mis proyectos muestra la sección «Proyectos» con Abrir y Eliminar proyecto (los archivos van a la papelera: se pueden recuperar).
 * API (app.use('creador')): nuevo() crear({nombre,descripcion,modo,tipo}) proyectos() abrir(p) eliminar(p) pintar(el)
 */
import { esc } from '../main.js';
import { plan, recomendar, leerMeta, slug, MODOS, TIPOS, META } from './plantillas.js';
export default {
  name: 'creador', deps: ['datos', 'archivos'],
  init(app) {
    const datos = app.use('datos'), A = () => app.use('archivos'), t = k => (app.has('idiomas') ? app.use('idiomas').T(k) : k), ui = () => (app.has('ui') ? app.use('ui') : null);
    const NOM = { simple: 'Simple', estandar: 'Estándar', profesional: 'Profesional' }, DESC = { simple: 'Un solo archivo, sin base de datos', estandar: 'Archivos separados y una base de datos inicial', profesional: 'Carpetas, módulos, varios formatos y base de datos completa' };
    const TIPO = { web: 'Web (HTML, CSS y JavaScript)', python: 'Python', sql: 'SQL (base de datos)', js: 'JavaScript (consola)' };
    async function proyectos() {
      const docs = (await datos.list()).filter(d => !d.deleted), out = [];
      for (const d of docs) { const m = /^([^/]+)\/\.nodustudio\.json$/.exec(d.name); if (!m) continue; const meta = leerMeta(d.text || ''); if (!meta) continue; const archivos = docs.filter(x => x.name.startsWith(m[1] + '/') && x.name !== d.name); out.push({ ...meta, carpeta: m[1], archivos, n: archivos.length, principalId: archivos.find(x => x.name === m[1] + '/' + meta.principal)?.id ?? archivos[0]?.id }); }
      return out.sort((a, b) => (b.creado || 0) - (a.creado || 0));
    }
    async function crear({ nombre, descripcion = '', modo, tipo }) {
      const n = String(nombre || '').trim().replace(/\s+/g, ' '); if (!n) return { error: 'Escribe un nombre' }; if (!MODOS.includes(modo) || !TIPOS.includes(tipo)) return { error: 'Modo o tipo no válido' };
      const usados = new Set((await datos.list()).filter(d => !d.deleted).map(d => d.name.split('/')[0].toLowerCase())); let carpeta = slug(n), i = 2; while (usados.has(carpeta.toLowerCase())) carpeta = slug(n).slice(0, 36) + '-' + i++;
      const p = plan(tipo, modo, n); let principal = null;
      for (const a of p.archivos) { const d = await A().nuevo({ nombre: carpeta + '/' + a.ruta, texto: a.texto }); if (a.ruta === p.principal) principal = d; }
      await A().nuevo({ nombre: carpeta + '/' + META, texto: JSON.stringify({ version: 1, nombre: n.slice(0, 60), descripcion: String(descripcion).slice(0, 300), modo, tipo, principal: p.principal, creado: Date.now() }, null, 2) + '\n' });
      app.bus.emit('proyecto:creado', { carpeta }); return { ok: true, carpeta, principal };
    }
    const abrir = p => p.principalId != null && app.navigate('ide/' + p.principalId);
    async function eliminar(p) {
      if (!(await ui()?.confirmar(t('¿Eliminar el proyecto «{n}» y sus {k} archivos? Podrás recuperarlos desde la papelera.').replace('{n}', p.nombre).replace('{k}', p.n), t('Eliminar'), true))) return false;
      const docs = (await datos.list()).filter(d => !d.deleted && d.name.startsWith(p.carpeta + '/')); for (const d of docs) await A().borrar(d.id); app.bus.emit('proyecto:eliminado', { carpeta: p.carpeta }); return true;
    }
    function nuevo() {
      if (!ui()) return; const f = k => esc(t(k));
      const h = ui().hoja({ titulo: 'Nuevo proyecto', html: `<form class="comp np"><label class="l">${f('Nombre del proyecto')}<input class="campo" name="nombre" maxlength="60" required></label>
        <label class="l">${f('Describe qué quieres construir (opcional)')}<textarea class="campo" name="desc" rows="3" maxlength="300"></textarea></label><button type="button" class="btn" data-a="rec">${f('Recomendar')}</button><p class="mini np-rec" role="status" hidden></p>
        <div class="np-modos">${MODOS.map((m, i) => `<label class="np-modo"><input type="radio" name="modo" value="${m}" ${i ? '' : 'checked'}><b>${f(NOM[m])}</b><small>${f(DESC[m])}</small></label>`).join('')}</div>
        <label class="l">${f('Tipo de proyecto')}<select class="campo" name="tipo">${TIPOS.map(x => `<option value="${x}">${f(TIPO[x])}</option>`).join('')}</select></label>
        <p class="mini">${f('Archivos que se crearán')}:</p><ul class="np-arch"></ul><p class="err" role="alert"></p><button class="btn btn-primario">${f('Crear proyecto')}</button></form>` });
      const form = h.el.querySelector('form'), lista = form.querySelector('.np-arch'), rec = form.querySelector('.np-rec'), err = form.querySelector('.err'), val = () => Object.fromEntries(new FormData(form));
      const pinta = () => { const v = val(), c = slug(v.nombre); lista.innerHTML = plan(v.tipo, v.modo, v.nombre || 'Mi proyecto').archivos.map(a => `<li>${esc(c + '/' + a.ruta)}</li>`).join(''); };
      form.addEventListener('input', pinta); form.addEventListener('change', pinta); pinta();
      form.querySelector('[data-a=rec]').addEventListener('click', () => {
        const v = val(), r = recomendar(v.desc || v.nombre); form.elements.modo.value = r.modo; form.elements.tipo.value = r.tipo; pinta(); rec.hidden = false;
        const m = t(NOM[r.modo]), ty = t(TIPO[r.tipo]); rec.textContent = r.señales.length ? t('Te recomiendo el modo {m} ({t}). Detecté: {r}').replace('{m}', m).replace('{t}', ty).replace('{r}', r.señales.map(s => t(s)).join(', ')) : t('No he detectado nada concreto: te recomiendo el modo {m} ({t})').replace('{m}', m).replace('{t}', ty);
      });
      form.addEventListener('submit', async e => {
        e.preventDefault(); const v = val(), b = form.querySelector('.btn-primario'); b.disabled = true; const r = await crear({ nombre: v.nombre, descripcion: v.desc, modo: v.modo, tipo: v.tipo });
        if (r.error) { err.textContent = t(r.error); b.disabled = false; return; } h.cerrar(); app.toast(t('Proyecto creado')); if (r.principal) app.navigate('ide/' + r.principal.id);
      });
    }
    async function pintar(el) {
      if (!el) return; const l = await proyectos(); if (!l.length) { el.innerHTML = ''; return; }
      el.innerHTML = `<h2 class="sec-t">${esc(t('Proyectos'))}</h2><div class="lista-arch">${l.map(p => `<div class="arch proy" data-c="${esc(p.carpeta)}"><div class="arch-i"><b>${esc(p.nombre)}</b><small>${esc(t(NOM[p.modo]))} · ${esc(t(TIPO[p.tipo]))} · ${esc(t('{n} archivos').replace('{n}', p.n))}</small></div><button class="btn" data-a="pabrir">${esc(t('Abrir'))}</button><button class="btn btn-peligro" data-a="pdel">${esc(t('Eliminar proyecto'))}</button></div>`).join('')}</div>`;
      el.addEventListener('click', async e => { const b = e.target.closest('[data-a]'), p = b && l.find(x => x.carpeta === b.closest('.proy')?.dataset.c); if (!p) return; if (b.dataset.a === 'pabrir') abrir(p); else if (b.dataset.a === 'pdel' && await eliminar(p)) app.render(); /* repinta Mis proyectos entero */ });
    }
    return { nuevo, crear, proyectos, abrir, eliminar, pintar };
  }
};
