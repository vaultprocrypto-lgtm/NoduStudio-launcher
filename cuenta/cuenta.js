/**
 * cuenta/cuenta.js — CAPA DE CUENTA
 * Absorbe: Auth.js, perfiles.js (perfil propio)
 *
 * Qué hace: acceso (Google, correo, sin cuenta), sesión, perfil, exportar datos, eliminar cuenta.
 * Pantallas (rutas): #/login  #/perfil
 * Modos:  'nube' (con sesión) · 'invitado' (sin cuenta, todo local) · null (sin elegir -> va a #/login)
 * Emite:  auth:user  ({uid,email,nombre,verificado,proveedores} | null)  ·  auth:modo
 * API (app.use('cuenta')): usuario() modo() invitado() loginGoogle() correo() salir() exportar() borrar(clave) alEliminar(fn)
 *   - alEliminar(fn): otros módulos (muro, foro...) registran aquí su limpieza; se ejecuta antes de borrar la cuenta.
 * Guard: define app.guard() -> sin modo elegido solo se puede ver #/login; con modo no se vuelve a #/login.
 * Firebase solo se carga si el usuario ya tenía sesión o pulsa un botón de acceso (en modo invitado no se descarga nada).
 * Seguridad: todo texto se escapa con esc(). Datos locales nunca se borran al cerrar sesión o eliminar la cuenta.
 */
import { esc, APP } from '../main.js';
import { conectarPreferencias, preferenciasHTML } from '../interfaz/preferencias.js';

const P = { // iconos (trazo)
  logo: 'M8 8l-5 4 5 4M16 8l5 4-5 4M14 5l-4 14', mail: 'M3 6h18v12H3zM3 7l9 7 9-7', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21a8 8 0 0 1 16 0'
};
const ico = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k]}"/></svg>`;
const G = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>';
const ERR = {
  'auth/invalid-credential': 'Correo o contraseña incorrectos', 'auth/user-not-found': 'Correo o contraseña incorrectos', 'auth/wrong-password': 'Correo o contraseña incorrectos',
  'auth/email-already-in-use': 'Ese correo ya tiene una cuenta', 'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres', 'auth/invalid-email': 'Correo no válido',
  'auth/popup-closed-by-user': '', 'auth/cancelled-popup-request': '', 'auth/popup-blocked': 'El navegador bloqueó la ventana: permite las ventanas emergentes',
  'auth/unauthorized-domain': 'Este dominio no está autorizado en Firebase', 'auth/network-request-failed': 'Sin conexión', 'auth/too-many-requests': 'Demasiados intentos: espera un momento',
  'auth/operation-not-allowed': 'Este método de acceso no está activado en Firebase', 'auth/requires-recent-login': 'Vuelve a iniciar sesión para hacer esto', 'modo-local': 'Estás en modo sin cuenta'
};
const iosPWA = () => typeof navigator !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent) && (navigator.standalone || matchMedia('(display-mode: standalone)').matches);

export default {
  name: 'cuenta', deps: ['datos'],
  async init(app) {
    const datos = app.use('datos'), bus = app.bus, ganchos = [], t = k => (app.has('idiomas') ? app.use('idiomas').T(k) : k);
    const errMsg = e => t(ERR[e?.code] ?? e?.code ?? e?.message ?? 'Error');
    const DURACION_CARGA = 1400, MARCA_ACCESO = 'nodustudio:acceso-pendiente';
    let user = null, modo = null, F = null, enlazado = false, esperando = false, accesoSolicitado = false, bienvenida = false, bienvenidaTimer = 0;
    let driveToken = null, driveTokenExpires = 0, driveUid = null;
    const ir = p => { if (location.hash === '#/' + p) app.render(); else location.hash = '#/' + p; };
    const emitir = () => { bus.emit('auth:user', user); bus.emit('auth:modo', modo); };
    const aviso = e => { const m = errMsg(e); if (m) app.toast(m); };
    const marcarAcceso = () => {
      accesoSolicitado = true;
      try { globalThis.sessionStorage?.setItem(MARCA_ACCESO, '1'); } catch (e) { console.warn('[cuenta] no se pudo guardar el acceso pendiente', e); }
    };
    const consumirAcceso = () => {
      let resultado = accesoSolicitado; accesoSolicitado = false;
      try { resultado ||= globalThis.sessionStorage?.getItem(MARCA_ACCESO) === '1'; globalThis.sessionStorage?.removeItem(MARCA_ACCESO); }
      catch (e) { console.warn('[cuenta] no se pudo leer el acceso pendiente', e); }
      return resultado;
    };
    const cancelarMarcaAcceso = () => {
      accesoSolicitado = false;
      try { globalThis.sessionStorage?.removeItem(MARCA_ACCESO); } catch (e) { console.warn('[cuenta] no se pudo limpiar el acceso pendiente', e); }
    };
    const cancelarBienvenida = () => { clearTimeout(bienvenidaTimer); bienvenida = false; };
    const iniciarBienvenida = () => {
      cancelarBienvenida(); bienvenida = true;
      bienvenidaTimer = setTimeout(() => { bienvenida = false; ir('launcher'); }, DURACION_CARGA);
      bienvenidaTimer?.unref?.();
    };

    /* ---------- Firebase Auth ---------- */
    async function nube() {
      await datos.localOnly(false); F = await datos.firebase();
      if (!enlazado) {
        enlazado = true;
        F.u.onAuthStateChanged(F.auth, x => {
          esperando = false;
          if (driveUid !== x?.uid) { driveToken = null; driveTokenExpires = 0; driveUid = x?.uid || null; }
          user = x ? { uid: x.uid, email: x.email, nombre: x.displayName || '', verificado: x.emailVerified, proveedores: x.providerData.map(p => p.providerId) } : null;
          if (x) { modo = 'nube'; if (consumirAcceso()) iniciarBienvenida(); }
          else { if (bienvenida) cancelarBienvenida(); if (modo === 'nube') modo = null; }
          if (x) x.getIdTokenResult?.().then(r => { if (user && user.uid === x.uid && !!r.claims.admin !== !!user.admin) { user.admin = !!r.claims.admin; emitir(); if (user.admin) app.render(); } }).catch(() => {});   // reclamo admin (lo pone servidor/set-admin.js)
          emitir(); app.render();
        });
        F.u.getRedirectResult?.(F.auth).catch(e => { cancelarMarcaAcceso(); aviso(e); });
      }
      return F;
    }
    async function loginGoogle() {
      try {
        marcarAcceso();
        const f = await nube(), p = new f.u.GoogleAuthProvider(); await datos.setSetting('sesion', true);
        if (iosPWA()) return await f.u.signInWithRedirect(f.auth, p);        // iPhone con la app instalada: la ventana emergente falla
        await f.u.signInWithPopup(f.auth, p); return true;
      } catch (e) { cancelarMarcaAcceso(); await datos.setSetting('sesion', !!user); aviso(e); return false; }
    }
    async function conectarGoogleDrive() {
      if (modo === 'invitado' || !user) throw new Error(t('Inicia sesión para conectar Google Drive.'));
      const f = await nube(), raw = f.auth.currentUser;
      if (!raw || raw.uid !== user.uid) throw new Error(t('No se encontró una sesión activa para autorizar Google Drive.'));
      if (iosPWA()) throw new Error(t('Para autorizar Drive, abre NoduStudio en el navegador; la ventana OAuth no funciona en la app instalada de iOS.'));
      const provider = new f.u.GoogleAuthProvider();
      provider.addScope('https://www.googleapis.com/auth/drive.file');
      provider.setCustomParameters({ prompt: 'consent', access_type: 'online' });
      const tieneGoogle = raw.providerData.some(item => item.providerId === 'google.com');
      const result = tieneGoogle
        ? await f.u.reauthenticateWithPopup(raw, provider)
        : await f.u.linkWithPopup(raw, provider);
      if (result.user?.uid !== raw.uid) throw new Error(t('La cuenta de Google no coincide con el usuario actual.'));
      const credential = f.u.GoogleAuthProvider.credentialFromResult(result);
      if (!credential?.accessToken) throw new Error(t('Google no devolvió autorización para Drive. Revisa el proveedor OAuth de Firebase.'));
      driveToken = credential.accessToken;
      driveTokenExpires = Date.now() + 55 * 60 * 1000;
      driveUid = raw.uid;
      bus.emit('auth:drive', { conectado: true });
      return { conectado: true, email: raw.email || user.email, expiresAt: driveTokenExpires };
    }
    function estadoGoogleDrive() {
      const conectado = !!driveToken && Date.now() < driveTokenExpires && driveUid === user?.uid;
      if (!conectado) { driveToken = null; driveTokenExpires = 0; }
      return { conectado, email: conectado ? (F?.auth?.currentUser?.email || user?.email || '') : '' };
    }
    function desconectarGoogleDrive() {
      driveToken = null; driveTokenExpires = 0; driveUid = null;
      bus.emit('auth:drive', { conectado: false });
    }
    async function guardarGoogleDrive({ nombre, blob, tipo = 'image/png' }) {
      if (!estadoGoogleDrive().conectado) throw new Error(t('Conecta Google Drive de nuevo para continuar.'));
      if (!(blob instanceof Blob) || !['image/png', 'image/jpeg', 'image/svg+xml', 'application/zip'].includes(tipo)) {
        throw new Error(t('El archivo no tiene un formato admitido para Google Drive.'));
      }
      const safeName = String(nombre || 'nodustudio-export').replace(/[\\/:*?"<>|]+/g, '-').slice(0, 120);
      const boundary = `nodustudio_${globalThis.crypto?.randomUUID?.() || Date.now().toString(36)}`;
      const metadata = JSON.stringify({ name: safeName, mimeType: tipo });
      const body = new Blob([
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n`,
        `--${boundary}\r\nContent-Type: ${tipo}\r\n\r\n`, blob, `\r\n--${boundary}--`
      ], { type: `multipart/related; boundary=${boundary}` });
      let response;
      try {
        response = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,webViewLink', {
          method: 'POST',
          headers: { Authorization: `Bearer ${driveToken}`, 'Content-Type': `multipart/related; boundary=${boundary}` },
          body
        });
      } catch (error) {
        if (error instanceof TypeError) throw new Error(t('No se pudo conectar con Google Drive. Comprueba tu conexión.'));
        throw error;
      }
      let result;
      try { result = await response.json(); }
      catch { throw new Error(`${t('Respuesta no válida de Google Drive, HTTP')} ${response.status}.`); }
      if (!response.ok) {
        if (response.status === 401) desconectarGoogleDrive();
        throw new Error(result?.error?.message || `${t('Google Drive respondió con HTTP')} ${response.status}.`);
      }
      if (!result?.id || !result?.name) throw new Error(t('Google Drive no confirmó el archivo subido.'));
      return { id: result.id, nombre: result.name, url: result.webViewLink || '' };
    }
    async function correo(tipo, email, clave, nombre) {
      try {
        marcarAcceso();
        const f = await nube(); await datos.setSetting('sesion', true);
        if (tipo === 'nuevo') {
          const c = await f.u.createUserWithEmailAndPassword(f.auth, email, clave);
          if (nombre) await ponerNombre(nombre, c.user);
          await f.u.sendEmailVerification(c.user).catch(() => {}); app.toast(t('Cuenta creada. Revisa tu correo para verificarla'));
        } else await f.u.signInWithEmailAndPassword(f.auth, email, clave);
        return true;
      } catch (e) { cancelarMarcaAcceso(); await datos.setSetting('sesion', !!user); aviso(e); return false; }
    }
    async function olvido(email) { try { const f = await nube(); await f.u.sendPasswordResetEmail(f.auth, email); app.toast(t('Si el correo existe, te hemos enviado un enlace')); } catch (e) { aviso(e); } }
    async function invitado() { await datos.localOnly(true); await datos.setSetting('sesion', false); user = null; modo = 'invitado'; emitir(); ir('launcher'); }
    async function salir() {
      cancelarMarcaAcceso(); cancelarBienvenida();
      if (modo === 'invitado') { await datos.localOnly(false); modo = null; emitir(); return ir('login'); }
      try { await F.u.signOut(F.auth); await datos.setSetting('sesion', false); } catch (e) { aviso(e); }
    }
    async function ponerNombre(nombre, raw) {
      nombre = nombre.trim().slice(0, 30); const f = F, u = raw || f.auth.currentUser;
      await f.u.updateProfile(u, { displayName: nombre });
      await f.f.setDoc(f.f.doc(f.db, 'profiles', u.uid), { name: nombre, ts: Date.now() }, { merge: true });  // perfil público (lo leerá el muro)
      if (user) { user.nombre = nombre; }
    }

    /* ---------- Exportar y eliminar ---------- */
    async function exportar() {
      const docs = await datos.list();
      return { exportado: new Date().toISOString(), usuario: user ? { email: user.email, nombre: user.nombre } : 'invitado', documentos: docs.map(({ id, name, text, p, ts }) => ({ id, name, text, p, ts })) };
    }
    async function borrar(clave) {
      if (!user || !F) throw new Error('sin-sesion'); const { u, f, db, auth } = F, raw = auth.currentUser;
      if (user.proveedores.includes('password')) await u.reauthenticateWithCredential(raw, u.EmailAuthProvider.credential(user.email, clave));
      else await u.reauthenticateWithPopup(raw, new u.GoogleAuthProvider());
      for (const fn of ganchos) await fn(user.uid);                                       // limpieza de otros módulos (publicaciones, comentarios...)
      const snap = await f.getDocs(f.collection(db, 'users', user.uid, 'docs'));
      for (let i = 0; i < snap.docs.length; i += 400) { const b = f.writeBatch(db); snap.docs.slice(i, i + 400).forEach(d => b.delete(d.ref)); await b.commit(); }
      const b = f.writeBatch(db); b.delete(f.doc(db, 'profiles', user.uid)); await b.commit();
      await u.deleteUser(raw); await datos.setSetting('sesion', false); return true;
    }
    const bajar = (nombre, obj) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' })); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e3); };

    /* ---------- Diálogo (pasará a interfaz/ui.js) ---------- */
    const dialogo = o => (app.has('ui') ? app.use('ui').dialogo(o) : dialogoLocal(o));   // si existe interfaz/ui.js se usa su diálogo
    function dialogoLocal({ titulo, texto = '', campos = [], ok = 'Aceptar', peligro = false }) {
      return new Promise(res => {
        const d = document.createElement('div'); d.className = 'dlg';
        d.innerHTML = `<form><h2>${esc(t(titulo))}</h2>${texto ? `<p>${esc(t(texto))}</p>` : ''}${campos.map(c => `<label class="l" for="d_${c.id}">${esc(t(c.label))}</label><input class="campo" id="d_${c.id}" type="${c.tipo || 'text'}" value="${esc(c.valor || '')}" autocomplete="off">`).join('')}
          <div class="fila"><button type="button" class="btn btn-ghost" data-n>${esc(t('Cancelar'))}</button><button class="btn ${peligro ? 'btn-peligro' : 'btn-primario'}">${esc(t(ok))}</button></div></form>`;
        const cerrar = v => { d.remove(); removeEventListener('keydown', esc2); res(v); }, esc2 = e => e.key === 'Escape' && cerrar(null);
        d.querySelector('form').onsubmit = e => { e.preventDefault(); cerrar(Object.fromEntries(campos.map(c => [c.id, d.querySelector('#d_' + c.id).value]))); };
        d.querySelector('[data-n]').onclick = () => cerrar(null); d.onclick = e => e.target === d && cerrar(null); addEventListener('keydown', esc2);
        document.body.appendChild(d); d.querySelector('input')?.focus();
      });
    }

    /* ---------- Pantalla de acceso ---------- */
    function login(el) {
      let vista = 'inicio', tipo = 'entrar', correoGuardado = '';
      const escapar = k => esc(t(k));
      const escaparHtml = v => esc(v);
      const selectorIdioma = () => {
        const idiomas = app.has('idiomas') ? app.use('idiomas') : null;
        const temas = app.has('temas') ? app.use('temas') : null;
        return `<div class="auth-preferences">${preferenciasHTML(idiomas, temas, t, esc)}</div>`;
      };
      const showcase = `<aside class="auth-showcase"><div class="auth-brand"><img class="logo-marca" src="assets/iconos/marca.png" alt="" width="132" height="78"><span>${escaparHtml(APP.nombre)}</span></div><p class="auth-tagline">${escapar('Un ecosistema. Múltiples herramientas. Una experiencia conectada.')}</p><p class="auth-intro">${escapar('Centro de acceso y gestión del ecosistema NoduStudio Suite')}</p>
        <div class="auth-art" aria-hidden="true"><div class="auth-art-top"><span></span><span></span><span></span><i>main.js</i></div><div class="auth-code"><span class="auth-line">01</span><code><b>const</b> project = <em>"NoduStudio"</em>;</code><span class="auth-line">02</span><code><b>function</b> create() {</code><span class="auth-line">03</span><code>&nbsp;&nbsp;<b>return</b> true;</code><span class="auth-line">04</span><code>}</code></div></div></aside>`;
      const envoltura = html => `<section class="auth"><div class="auth-shell">${showcase}<div class="auth-panel">${selectorIdioma()}${html}</div></div></section>`;
      const contenido = () => vista === 'inicio'
          ? `<div class="auth-card"><h1>${escapar('Iniciar sesión o crear cuenta')}</h1>
              <button class="btn btn-claro auth-google" data-a="google">${G}${escapar('Continuar con Google')}</button>
              <button class="btn i auth-email" data-a="correo">${ico('mail')}${escapar('Continuar con correo')}</button>
              <div class="sep"><span>${escapar('o')}</span></div>
              <button class="btn auth-local" data-a="invitado">${ico('user')}${escapar('Entrar sin cuenta')}</button>
              <p class="mini auth-local-note">${escapar('Sin cuenta, tus proyectos se guardan solo en este dispositivo.')}</p>
              <p class="mini legal-min">${escapar('Al continuar aceptas los {t} y la {p}').replace('{t}', `<a href="#/legal/terminos">${escapar('Términos')}</a>`).replace('{p}', `<a href="#/legal/privacidad">${escapar('Política de privacidad')}</a>`)}</p></div>`
          : `<form class="auth-card" data-f><h1>${escapar('Iniciar sesión o crear cuenta')}</h1><div class="tabs2"><button type="button" data-t="entrar" class="${tipo === 'entrar' ? 'on' : ''}">${escapar('Entrar')}</button><button type="button" data-t="nuevo" class="${tipo === 'nuevo' ? 'on' : ''}">${escapar('Crear cuenta')}</button></div>
              ${tipo === 'nuevo' ? `<label class="l" for="n">${escapar('Nombre de usuario')}</label><input class="campo" id="n" maxlength="30" autocomplete="nickname">` : ''}
              <label class="l" for="e">${escapar('Correo')}</label><input class="campo" id="e" type="email" autocomplete="email" required>
              <label class="l" for="c">${escapar('Contraseña')}</label><input class="campo" id="c" type="password" minlength="6" autocomplete="${tipo === 'nuevo' ? 'new-password' : 'current-password'}" required>
              <p class="err" id="err" role="alert"></p><button class="btn btn-primario" id="ok">${escapar(tipo === 'nuevo' ? 'Crear cuenta' : 'Entrar')}</button>
              ${tipo === 'entrar' ? `<button type="button" class="enlace" data-a="olvido">${escapar('Olvidé mi contraseña')}</button>` : ''}<button type="button" class="enlace" data-a="atras">${escapar('Volver')}</button></form>`;
      const pinta = () => {
        const panel = el.querySelector('.auth-panel'), correoActual = panel?.querySelector('#e')?.value;
        if (correoActual) correoGuardado = correoActual;
        if (panel) panel.innerHTML = selectorIdioma() + contenido();
        else el.innerHTML = envoltura(contenido());
        const correo = el.querySelector('#e'); if (correo && correoGuardado) correo.value = correoGuardado;
        const tarjeta = el.querySelector('.auth-card'), reduceMotion = document.body?.classList?.contains?.('sin-mov') || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        if (tarjeta && !reduceMotion && typeof tarjeta.animate === 'function') {
          tarjeta.animate([{ opacity: 0, transform: 'translateY(8px) scale(.99)' }, { opacity: 1, transform: 'translateY(0) scale(1)' }], { duration: 200, easing: 'cubic-bezier(.2,.7,.2,1)' });
        }
      };
      const click = async e => {
        const b = e.target.closest('[data-a],[data-t]'); if (!b) return;
        if (b.dataset.t) { tipo = b.dataset.t; pinta(); el.querySelector(`[data-t="${tipo}"]`)?.focus(); return; }
        const a = b.dataset.a;
        if (a === 'google') { b.disabled = true; await loginGoogle(); b.disabled = false; }
        else if (a === 'correo') { vista = 'correo'; pinta(); el.querySelector('#e')?.focus(); }
        else if (a === 'atras') { vista = 'inicio'; pinta(); el.querySelector('[data-a="correo"]')?.focus(); }
        else if (a === 'invitado') invitado();
        else if (a === 'olvido') { const m = el.querySelector('#e').value.trim(); if (m) olvido(m); else el.querySelector('#err').textContent = t('Escribe tu correo arriba'); }
      };
      const envia = async e => {
        e.preventDefault(); const ok = el.querySelector('#ok'); ok.disabled = true;
        await correo(tipo, el.querySelector('#e').value.trim(), el.querySelector('#c').value, el.querySelector('#n')?.value); ok.disabled = false;
      };
      pinta(); const desconectarPreferencias = conectarPreferencias(el, app);
      el.addEventListener('click', click); el.addEventListener('submit', envia);
      return () => { desconectarPreferencias(); el.removeEventListener('click', click); el.removeEventListener('submit', envia); };
    }

    function cargando(el) {
      el.innerHTML = `<section class="suite-login-loading" aria-label="${esc(t('Preparando NoduStudio Suite'))}">
        <div class="suite-login-loading-card">
          <div class="suite-login-loading-brand"><img src="assets/iconos/marca.png" alt="" width="44" height="44"><span>NoduStudio <b>Suite</b></span></div>
          <p class="suite-kicker">${esc(t('Verificando el acceso'))}</p>
          <h1>${esc(t('Preparando NoduStudio Suite'))}</h1>
          <p class="suite-login-loading-status" aria-live="polite">${esc(t('Cargando el catálogo de productos'))}</p>
          <div class="suite-login-progress" role="progressbar" aria-label="${esc(t('Preparando NoduStudio Suite'))}" aria-valuemin="0" aria-valuemax="100"><span></span></div>
        </div>
      </section>`;
      const progress = el.querySelector('.suite-login-progress > span');
      progress.style.animationDuration = `${DURACION_CARGA}ms`;
      return () => {};
    }

    /* ---------- Perfil ---------- */
    function perfil(el) {
      const nube_ = modo === 'nube', conClave = nube_ && user.proveedores.includes('password');
      const nombre = user?.nombre || (nube_ ? user.email.split('@')[0] : t('Invitado'));
      el.innerHTML = `<section class="perfil"><div class="avatar">${esc(nombre[0].toUpperCase())}</div><h1>${esc(nombre)}</h1>
        ${nube_ ? `<span class="badge ${user.verificado ? 'ok' : ''}">${esc(user.email)} · ${esc(t(user.verificado ? 'verificado' : 'sin verificar'))}</span>` : `<span class="badge">${esc(t('Modo sin cuenta: tus proyectos están solo en este dispositivo'))}</span>`}
        ${nube_ ? `<button class="btn" data-a="nombre">${esc(t('Cambiar nombre'))}</button>` : ''}
        ${nube_ && !user.verificado && conClave ? `<button class="btn" data-a="verif">${esc(t('Reenviar correo de verificación'))}</button>` : ''}
        ${conClave ? `<button class="btn" data-a="clave">${esc(t('Cambiar contraseña'))}</button>` : ''}
        <button class="btn" data-a="exportar">${esc(t('Exportar mis datos'))}</button><button class="btn" data-a="zip">${esc(t('Copia de seguridad (ZIP)'))}</button><p class="mini legal-min"><a href="#/legal/privacidad">${esc(t('Privacidad'))}</a> · <a href="#/legal/terminos">${esc(t('Términos'))}</a> · <a href="#/legal/faq">${esc(t('Preguntas frecuentes'))}</a></p>
        ${nube_ ? `<button class="btn" data-a="salir">${esc(t('Cerrar sesión'))}</button><button class="btn btn-peligro" data-a="borrar">${esc(t('Eliminar cuenta'))}</button>` : `<button class="btn btn-primario" data-a="salir">${esc(t('Iniciar sesión o crear cuenta'))}</button>`}</section>`;
      const click = async e => {
        const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
        try {
          if (a === 'salir') await salir();
          else if (a === 'zip') { const A = app.has('archivos') ? app.use('archivos') : null, x = A && await A.exportarZip(); if (x) await A.entregar(x.nombre, x.bytes); else app.toast(t('No hay archivos para exportar')); }
          else if (a === 'exportar') { bajar('mis-datos.json', await exportar()); }
          else if (a === 'nombre') { const r = await dialogo({ titulo: 'Cambiar nombre', campos: [{ id: 'n', label: 'Nombre de usuario', valor: user.nombre }], ok: 'Guardar' }); if (r?.n.trim()) { await ponerNombre(r.n); app.render(); } }
          else if (a === 'verif') { await F.u.sendEmailVerification(F.auth.currentUser); app.toast(t('Correo enviado')); }
          else if (a === 'clave') {
            const r = await dialogo({ titulo: 'Cambiar contraseña', campos: [{ id: 'a', label: 'Contraseña actual', tipo: 'password' }, { id: 'n', label: 'Contraseña nueva', tipo: 'password' }], ok: 'Guardar' });
            if (r) { await F.u.reauthenticateWithCredential(F.auth.currentUser, F.u.EmailAuthProvider.credential(user.email, r.a)); await F.u.updatePassword(F.auth.currentUser, r.n); app.toast(t('Contraseña cambiada')); }
          } else if (a === 'borrar') {
            const r = await dialogo({ titulo: 'Eliminar cuenta', texto: 'Se borrarán tu cuenta, tus datos en la nube y tus publicaciones. Tus proyectos de este dispositivo se conservan. Escribe ELIMINAR (o DELETE) para confirmar.', peligro: true, ok: 'Eliminar',
              campos: [{ id: 'x', label: 'Confirmación' }, ...(conClave ? [{ id: 'k', label: 'Contraseña', tipo: 'password' }] : [])] });
            if (r && ['ELIMINAR', 'DELETE'].includes(r.x.trim().toUpperCase())) { await borrar(r.k); app.toast(t('Cuenta eliminada')); }
          }
        } catch (x) { aviso(x); }
      };
      el.addEventListener('click', click); return () => el.removeEventListener('click', click);
    }

    /* ---------- Arranque ---------- */
    app.guard = ctx => {
      if (bienvenida && ctx.name !== 'cargando') return 'cargando';
      if (ctx.name === 'cargando' && !bienvenida) return modo ? 'launcher' : 'login';
      if (esperando) return null;
      if (!modo && ctx.name !== 'login' && ctx.name !== 'legal') return 'login';
      if (modo && ctx.name === 'login') return 'launcher';
      return null;
    };
    if (await datos.localOnly()) { modo = 'invitado'; emitir(); }
    else if (datos.setting('sesion')) {                                          // tenía sesión: se restaura sin parpadeo de login
      esperando = true;
      nube().catch(() => { esperando = false; modo = 'invitado'; emitir(); app.toast(t('Sin conexión: trabajas en modo local')); app.render(); });
    }
    return { usuario: () => user, modo: () => modo, invitado, loginGoogle, conectarGoogleDrive, estadoGoogleDrive, desconectarGoogleDrive, guardarGoogleDrive, correo, olvido, salir, exportar, borrar, alEliminar: fn => ganchos.push(fn), _login: login, _perfil: perfil, _cargando: cargando };
  },
  routes: { login: (el, ctx, app) => app.use('cuenta')._login?.(el), perfil: (el, ctx, app) => app.use('cuenta')._perfil?.(el), cargando: (el, ctx, app) => app.use('cuenta')._cargando?.(el) }
};
