/**
 * plataforma/notificaciones.js — LA CAMPANITA
 * Qué hace: avisa de comentarios y likes en TUS publicaciones. Sin servidor: consulta, con la sesión iniciada, los likes y comentarios
 *   que llevan owner = tu uid (consulta de grupo; necesita los índices de servidor/firestore.indexes.json).
 * Cuándo mira: al iniciar sesión, al volver a la pestaña y cada 90 s con la app visible. Tus propias acciones no cuentan.
 * "Leídas": se guarda en este dispositivo (la marca no se comparte entre dispositivos).
 * API (app.use('notificaciones')): lista() contador() refrescar() marcarLeidas() publicar({ modulo, texto, ruta })
 * Evento: notif:count (número sin leer). Los módulos pueden añadir avisos locales al panel compartido.
 * La campanita (interfaz/ui.js) muestra lista() y llama a marcarLeidas() al abrirse.
 */
const MAX = 30, MAX_GLOBALES = 100, CADA = 90000;
const rutaValida = ruta => /^[a-z0-9._~%/-]{1,180}$/i.test(ruta) && !/(^|\/)\.\.?($|\/)/.test(ruta);
/** 'wall/abc/comments/xyz' -> 'social/post/wall/abc' */
export const rutaDe = path => { const s = String(path).split('/'); return `social/post/${s[0]}/${s[1]}`; };
export default {
  name: 'notificaciones', deps: ['datos'],
  init(app) {
    const datos = app.use('datos'), bus = app.bus, t = k => (app.has('idiomas') ? app.use('idiomas').T(k) : k), yo = () => (app.has('cuenta') ? app.use('cuenta').usuario() : null);
    let items = [], globales = [], visto = 0, n = 0;
    const emitir = () => { n = items.filter(i => i.ts > visto).length + globales.filter(i => !i.leida).length; bus.emit('notif:count', n); };
    const clave = u => 'notif_visto:' + u.uid;
    const claveGlobal = () => `notif_globales:${yo()?.uid || 'local'}`;
    async function refrescar() {
      const guardadas = await datos.kvGet(claveGlobal(), []);
      globales = (Array.isArray(guardadas) ? guardadas : []).filter(i =>
        i && typeof i.texto === 'string' && typeof i.modulo === 'string' &&
        typeof i.ruta === 'string' && rutaValida(i.ruta)
      ).slice(0, MAX_GLOBALES).map(i => ({
        id: String(i.id || ''), modulo: i.modulo.slice(0, 40), texto: i.texto.slice(0, 240),
        ruta: i.ruta, ts: Number(i.ts) || 0, leida: i.leida === true
      }));
      const u = yo(); if (!u) { items = []; visto = 0; emitir(); return lista(); }
      try {
        const { f, db } = await datos.firebase(), q = c => f.query(f.collectionGroup(db, c), f.where('owner', '==', u.uid), f.orderBy('ts', 'desc'), f.limit(20));
        const [a, b] = await Promise.all([f.getDocs(q('comments')), f.getDocs(q('likes'))]); visto = await datos.kvGet(clave(u), 0);
        const x = [...a.docs.filter(d => d.data().uid !== u.uid).map(d => ({ tipo: 'comentario', quien: d.data().name, ts: Number(d.data().ts) || 0, ruta: rutaDe(d.ref.path), modulo: 'Social' })),
          ...b.docs.filter(d => d.id !== u.uid).map(d => ({ tipo: 'like', quien: d.data().name, ts: Number(d.data().ts) || 0, ruta: rutaDe(d.ref.path), modulo: 'Social' }))];
        items = x.sort((p, q2) => q2.ts - p.ts).slice(0, MAX).map(i => ({ ...i, texto: `${i.quien} ${t(i.tipo === 'like' ? 'dio like a tu publicación' : 'comentó en tu publicación')}` })); emitir();
      } catch (e) { console.warn('[notificaciones]', e.message); }
      return lista();
    }
    function lista() {
      return [...items.map(i => ({ ...i, leida: i.ts <= visto })), ...globales]
        .sort((a, b) => b.ts - a.ts).slice(0, MAX);
    }
    async function publicar({ modulo, texto, ruta = 'launcher' } = {}) {
      const titulo = String(modulo || '').trim().slice(0, 40), mensaje = String(texto || '').trim().slice(0, 240), destino = String(ruta || '').replace(/^#\/?/, '');
      if (!titulo || !mensaje || !rutaValida(destino)) throw new Error('Notificación no válida.');
      const item = { id: `${Date.now()}-${globales.length}`, modulo: titulo, texto: mensaje, ruta: destino, ts: Date.now(), leida: false };
      globales = [item, ...globales].slice(0, MAX_GLOBALES);
      await datos.kvSet(claveGlobal(), globales); emitir(); return item;
    }
    async function marcarLeidas() {
      const u = yo();
      if (u) { visto = Math.max(visto, Date.now(), ...items.map(i => i.ts)); await datos.kvSet(clave(u), visto); }
      globales = globales.map(i => ({ ...i, leida: true }));
      await datos.kvSet(claveGlobal(), globales); emitir();
    }
    bus.on('notif:publish', item => publicar(item).catch(error => console.error('[notificaciones] aviso de módulo no válido', error)));
    const refrescarSincrono = () => refrescar().catch(error => console.error('[notificaciones] no se pudieron actualizar', error));
    bus.on('auth:user', refrescarSincrono);
    refrescarSincrono();
    if (typeof document !== 'undefined') { setInterval(() => { if (!document.hidden && yo()) refrescarSincrono(); }, CADA); document.addEventListener('visibilitychange', () => { if (!document.hidden && yo()) refrescarSincrono(); }); }
    return { lista: async () => lista(), contador: () => n, refrescar, marcarLeidas, publicar };
  }
};
