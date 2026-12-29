/**
 * ejecucion/sandbox.js — EJECUCIÓN SEGURA DEL PROYECTO (librería: construcción del documento + código que corre DENTRO del aislamiento)
 *
 * Capas de seguridad (de fuera hacia dentro):
 *  1. <iframe sandbox="allow-scripts allow-modals allow-forms"> SIN allow-same-origin: origen opaco, no ve tus datos, tu sesión, IndexedDB ni cookies.
 *     Sin popups, sin descargas, sin navegación de la página principal.
 *  2. Política de seguridad (CSP) dentro del documento: modo «seguro» = sin conexiones (connect-src 'none'), sin formularios, sin marcos, sin <base>;
 *     solo carga imágenes, estilos, fuentes y scripts de CDN conocidas. Modo «abierto» = además https y wss.
 *  3. JavaScript sin interfaz (sin document/window/alert…) corre en un Web Worker dentro del iframe: no puede congelar nada y se mata de verdad al detener.
 *  4. Guardián de bucles: while/for/do-while del JavaScript con interfaz se reescriben para que un bucle sin fin falle con un error claro a los pocos segundos.
 *  5. Límite de mensajes de consola por segundo y vigilante (latido) en la pantalla principal: si el iframe deja de responder se elimina.
 *  6. Los enlaces externos, window.open y los formularios no actúan solos: se pide confirmación a la pantalla principal o se bloquean.
 *
 * Para que los proyectos reales funcionen igualmente: localStorage/sessionStorage/cookies simulados (el de localStorage se conserva entre ejecuciones),
 * fetch('archivo.json') lee los archivos de TU proyecto (solo se incrustan si algún HTML/JS del proyecto llama a fetch), y los errores indican archivo y línea.
 * Limitaciones que conviene conocer: un bloqueo sin bucles (una expresión regular catastrófica, repeat(1e9)) no lo puede cortar el guardián; lo corta el vigilante
 * al cabo de unos segundos. No hay módulos ES entre archivos (import './x.js'), ni XMLHttpRequest a archivos del proyecto, ni IndexedDB.
 *
 * TypeScript: transpila con el compilador oficial en un Web Worker; es transpile-only (no comprueba tipos) y no empaqueta imports.
 * PHP: PHP.wasm en un Web Worker; solo permite cargar los runtimes de WordPress Playground desde esm.sh.
 * C/C++: browsercc + WASI en un Web Worker; el toolchain se descarga bajo demanda desde jsDelivr (~95 MB).
 * Python: Pyodide en un Web Worker (hilo aparte); la política CSP solo abre la CDN de Pyodide (o el origen de py_url). input() lee del cuadro «Entrada» de la barra.
 * SQL: SQLite (sql.js) en un Web Worker; mismo esquema que Python. La base se pide a la pantalla principal (nueva o la guardada del proyecto) y se le devuelve al modificarse.
 * Funciones puras (se prueban en Node): csp, guardarBucles, construir, mapear, jsonSeguro, urlPython, urlSql, trazaPython, partirSql, csvAFilas.  fmt/limitador/instalarConsola/instalarFetch/runtime/runtimeWorker
 * se SERIALIZAN con toString() y se ejecutan dentro del iframe o del worker: no deben usar nada de fuera de ellas ni contener «</script».
 */
import { esc } from '../main.js';
import { ext } from '../editor/lenguajes.js';
export const LIMITE_BUCLE_MS = 4000, MAX_ARCHIVOS_BYTES = 1e6, DT = '<!DOCTYPE html>';
/** Python en el navegador con Pyodide. Versión fijada (cámbiala aquí); se carga de jsDelivr, o de tu propio sitio con el ajuste py_url (ver urlPython). */
export const PYODIDE_VERSION = '0.26.4', PYODIDE_URL = 'https://cdn.jsdelivr.net/pyodide/v' + PYODIDE_VERSION + '/full/';
/** Solo https (o http en localhost/127.0.0.1 para pruebas), sin usuario, parámetros ni #; si no vale, la de por defecto. Siempre termina en «/». */
export const SQLJS_VERSION = '1.10.3', SQLJS_URL = 'https://cdn.jsdelivr.net/npm/sql.js@' + SQLJS_VERSION + '/dist/';   // SQLite en WebAssembly (sql-wasm.js y sql-wasm.wasm); ajuste sql_url para alojarlo tú
export const TYPESCRIPT_VERSION = '5.8.3', TYPESCRIPT_URL = 'https://cdn.jsdelivr.net/npm/typescript@' + TYPESCRIPT_VERSION + '/lib/typescript.js';
export const PHP_WASM_VERSION = '3.1.73', PHP_VERSION = '8.4';
export const PHP_UNIVERSAL_URL = 'https://esm.sh/@php-wasm/universal@' + PHP_WASM_VERSION + '?bundle';
export const PHP_WEB_URL = 'https://esm.sh/@php-wasm/web@' + PHP_WASM_VERSION + '?bundle';
export const BROWSERCC_VERSION = '0.1.1', BROWSERCC_URL = 'https://cdn.jsdelivr.net/npm/browsercc@' + BROWSERCC_VERSION + '/dist/index.js';
export const WASI_SHIM_VERSION = '0.4.2', WASI_SHIM_URL = 'https://cdn.jsdelivr.net/npm/@bjorn3/browser_wasi_shim@' + WASI_SHIM_VERSION + '/+esm';
function urlBase(u, def) { try { const x = new URL(String(u)), local = /^(localhost|127\.0\.0\.1)$/.test(x.hostname); if ((x.protocol === 'https:' || (x.protocol === 'http:' && local)) && !x.username && !x.search && !x.hash) return x.href.endsWith('/') ? x.href : x.href + '/'; } catch (e) {} return def; }
export const urlPython = u => urlBase(u, PYODIDE_URL), urlSql = u => urlBase(u, SQLJS_URL);
const CDNS = 'https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://unpkg.com https://code.jquery.com';
export function csp(red = 'seguro', extra = []) {
  const a = red === 'abierto', ex = extra.length ? ' ' + extra.join(' ') : '';   // extra: orígenes que además pueden servir scripts y recibir conexiones (Python)
  return ["default-src 'none'", `script-src 'unsafe-inline' 'unsafe-eval' blob: ${a ? 'https:' : CDNS}${ex}`, `style-src 'unsafe-inline' ${a ? 'https:' : CDNS + ' https://fonts.googleapis.com'}`, `font-src data: ${a ? 'https:' : CDNS + ' https://fonts.gstatic.com'}`,
    'img-src data: blob: https:', 'media-src data: blob: https:', 'worker-src blob:', `child-src blob:${a ? ' https:' : ''}`, `connect-src ${a ? 'https: wss:' + ex : (extra.length ? extra.join(' ') : "'none'")}`, `frame-src ${a ? 'https:' : "'none'"}`, "object-src 'none'", "form-action 'none'", "base-uri 'none'"].join('; ');
}
/** Ruta de un enlace relativo a una página del proyecto: ('sitio/index.html','../otra.html#x') -> 'otra.html'; las que empiezan por «/» parten de la raíz. null si no hay ruta. */
export function resolverRuta(base, href) {
  let h; try { h = decodeURIComponent(String(href).split('#')[0].split('?')[0]); } catch (e) { return null; } if (!h) return null;
  const partes = (h.startsWith('/') ? h.slice(1) : (base.includes('/') ? base.slice(0, base.lastIndexOf('/') + 1) : '') + h).split('/'), out = [];
  for (const p of partes) { if (p === '..') out.pop(); else if (p && p !== '.') out.push(p); } return out.length ? out.join('/') : null;
}
export const jsonSeguro = o => JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

/* ============ Guardián de bucles ============ */
const ID0 = /[A-Za-z_$\u00C0-\uFFFF]/, IDN = /[\w$\u00C0-\uFFFF]/;
function finRegex(s, i) { let j = i + 1, cls = false; while (j < s.length) { const c = s[j]; if (c === '\n') return i; if (c === '\\') { j += 2; continue; } if (cls) { if (c === ']') cls = false; } else if (c === '[') cls = true; else if (c === '/') { j++; while (j < s.length && /[a-z]/i.test(s[j])) j++; return j; } j++; } return i; }
function finLlave(s, i) {
  let d = 0, j = i;
  while (j < s.length) { const c = s[j];
    if (c === '{') d++; else if (c === '}') { d--; if (d === 0) return j + 1; }
    else if (c === '"' || c === "'") { j++; while (j < s.length && s[j] !== c) j += s[j] === '\\' ? 2 : 1; }
    else if (c === '`') { j = finPlantilla(s, j); continue; }
    else if (c === '/' && s[j + 1] === '/') { j = s.indexOf('\n', j); if (j < 0) return s.length; continue; }
    else if (c === '/' && s[j + 1] === '*') { j = s.indexOf('*/', j + 2); if (j < 0) return s.length; j += 2; continue; }
    j++; }
  return s.length;
}
function finPlantilla(s, i) { let j = i + 1; while (j < s.length) { const c = s[j]; if (c === '\\') { j += 2; continue; } if (c === '`') return j + 1; if (c === '$' && s[j + 1] === '{') { j = finLlave(s, j + 1); continue; } j++; } return s.length; }
function tokenizar(s) {
  const T = [], n = s.length; let i = 0, ult = ''; const push = (t, a, b) => T.push({ t, s: s.slice(a, b) });
  const regexOk = () => ult === '' || /^[(,=:[!&|?{};+\-*%<>~^]$/.test(ult) || /^(return|typeof|instanceof|in|of|new|delete|void|throw|case|do|else|yield|await)$/.test(ult);
  while (i < n) {
    const c = s[i], d = s[i + 1];
    if (c === '/' && d === '/') { let j = s.indexOf('\n', i); if (j < 0) j = n; push('com', i, j); i = j; continue; }
    if (c === '/' && d === '*') { let j = s.indexOf('*/', i + 2); j = j < 0 ? n : j + 2; push('com', i, j); i = j; continue; }
    if (c === '"' || c === "'") { let j = i + 1; while (j < n && s[j] !== c && s[j] !== '\n') j += s[j] === '\\' ? 2 : 1; j = Math.min(n, j + 1); push('cad', i, j); ult = '"'; i = j; continue; }
    if (c === '`') { const j = finPlantilla(s, i); push('pl', i, j); ult = '`'; i = j; continue; }
    if (c === '/') { if (regexOk()) { const j = finRegex(s, i); if (j > i) { push('reg', i, j); ult = 'r'; i = j; continue; } } push('p', i, i + 1); ult = '/'; i++; continue; }
    if (ID0.test(c)) { let j = i + 1; while (j < n && IDN.test(s[j])) j++; push('id', i, j); ult = s.slice(i, j); i = j; continue; }
    if (/\d/.test(c)) { let j = i + 1; while (j < n && /[\w.]/.test(s[j])) j++; push('num', i, j); ult = '0'; i = j; continue; }
    if (/\s/.test(c)) { let j = i + 1; while (j < n && /\s/.test(s[j])) j++; push('ws', i, j); i = j; continue; }
    push('p', i, i + 1); ult = c; i++;
  }
  return T;
}
/** Reescribe las condiciones de while/for(;;)/do-while para llamar a g() en cada vuelta. No cambia el número de líneas. Si algo no cuadra devuelve el código sin tocar (ok:false). */
export function guardarBucles(src, g = '__nodu_g') {
  try {
    const T = tokenizar(src); if (T.map(t => t.s).join('') !== src) return { codigo: src, ok: false, bucles: 0 };
    const sig = i => { while (i < T.length && (T[i].t === 'ws' || T[i].t === 'com')) i++; return i; }, ant = i => { i--; while (i >= 0 && (T[i].t === 'ws' || T[i].t === 'com')) i--; return i; }; let bucles = 0;
    for (let i = 0; i < T.length; i++) {
      if (T[i].t !== 'id' || (T[i].s !== 'while' && T[i].s !== 'for')) continue; const a = ant(i); if (a >= 0 && T[a].s === '.') continue;
      const p = sig(i + 1); if (p >= T.length || T[p].t !== 'p' || T[p].s !== '(') continue;
      let d = 0, q = p; for (; q < T.length; q++) { if (T[q].t !== 'p') continue; const c = T[q].s; if (c === '(' || c === '[' || c === '{') d++; else if (c === ')' || c === ']' || c === '}') { d--; if (d === 0) break; } }
      if (q >= T.length) return { codigo: src, ok: false, bucles: 0 };
      if (T[i].s === 'while') { T[p].s = '(' + g + '(),('; T[q].s = '))'; bucles++; continue; }
      const semis = []; d = 0; for (let k = p + 1; k < q; k++) { if (T[k].t !== 'p') continue; const c = T[k].s; if (c === '(' || c === '[' || c === '{') d++; else if (c === ')' || c === ']' || c === '}') d--; else if (c === ';' && d === 0) semis.push(k); }
      if (semis.length !== 2) continue;
      const vacia = T.slice(semis[0] + 1, semis[1]).every(t => t.t === 'ws' || t.t === 'com');
      if (vacia) T[semis[0]].s += ' (' + g + '(),true)'; else { T[semis[0]].s += ' (' + g + '(),('; T[semis[1]].s = '));'; } bucles++;
    }
    return { codigo: T.map(t => t.s).join(''), ok: true, bucles };
  } catch (e) { return { codigo: src, ok: false, bucles: 0 }; }
}

/* ============ Código que se ejecuta DENTRO del iframe / worker (se serializa con toString) ============ */
export function fmt(v, prof, vistos) {
  prof = prof || 0; vistos = vistos || new Set(); const t = typeof v;
  if (v === null) return 'null'; if (t === 'undefined') return 'undefined'; if (t === 'string') return prof ? JSON.stringify(v) : v;
  if (t === 'number' || t === 'boolean') return String(v); if (t === 'bigint') return String(v) + 'n'; if (t === 'symbol') return String(v);
  if (t === 'function') return 'ƒ ' + (v.name || '(anónima)') + '()';
  if (v instanceof Error) return String(v.stack || (v.name + ': ' + v.message)).slice(0, 2000);
  if (vistos.has(v)) return '[circular]'; if (prof > 3) return '…';
  vistos.add(v);
  try {
    if (Array.isArray(v)) return '[' + v.slice(0, 50).map(function (x) { return fmt(x, prof + 1, vistos); }).join(', ') + (v.length > 50 ? ', … +' + (v.length - 50) : '') + ']';
    if (typeof Map !== 'undefined' && v instanceof Map) return 'Map(' + v.size + ') {' + Array.from(v).slice(0, 30).map(function (p) { return fmt(p[0], prof + 1, vistos) + ' => ' + fmt(p[1], prof + 1, vistos); }).join(', ') + '}';
    if (typeof Set !== 'undefined' && v instanceof Set) return 'Set(' + v.size + ') {' + Array.from(v).slice(0, 30).map(function (x) { return fmt(x, prof + 1, vistos); }).join(', ') + '}';
    if (v instanceof Date) return isNaN(v) ? 'Invalid Date' : v.toISOString();
    if (v instanceof RegExp) return String(v);
    if (typeof Node !== 'undefined' && v instanceof Node) return '<' + String(v.nodeName || 'nodo').toLowerCase() + (v.id ? '#' + v.id : '') + '>';
    var k = Object.keys(v), o = k.slice(0, 30).map(function (n) { var x; try { x = v[n]; } catch (e) { x = '[inaccesible]'; } return n + ': ' + fmt(x, prof + 1, vistos); });
    var c = v.constructor && v.constructor.name && v.constructor.name !== 'Object' ? v.constructor.name + ' ' : '';
    return c + '{' + o.join(', ') + (k.length > 30 ? ', … +' + (k.length - 30) : '') + '}';
  } catch (e) { return '[objeto]'; } finally { vistos.delete(v); }
}
export function limitador(envia, max) {
  var vent = 0, n = 0, om = 0;
  var f = function (o) { var ahora = Date.now(); if (ahora - vent >= 1000) { vent = ahora; n = 0; } if (n >= max) { om++; return; } n++; envia(o); };
  f.omitidos = function () { var x = om; om = 0; return x; }; return f;
}
export function instalarConsola(win, envia, formato) {
  var con = win.console, cuentas = {}, tiempos = {}, sangria = '';
  function cuerpo(a) { var s = Array.prototype.map.call(a, function (x) { return formato(x); }).join(' '); if (s.length > 4000) s = s.slice(0, 4000) + '…'; return sangria + s; }
  function mandar(t, a) { try { envia({ t: t, v: cuerpo(a) }); } catch (e) {} }
  ['log', 'info', 'warn', 'error', 'debug'].forEach(function (k) { con[k] = function () { mandar(k, arguments); }; });
  con.table = function (d) { mandar('log', [d]); };
  con.dir = con.dirxml = function () { mandar('log', arguments); };
  con.trace = function () { mandar('debug', ['trace:'].concat(Array.prototype.slice.call(arguments), [new Error().stack])); };
  con.assert = function (c) { if (!c) mandar('error', ['Assertion failed:'].concat(Array.prototype.slice.call(arguments, 1))); };
  con.clear = function () { envia({ t: 'clear' }); };
  con.count = function (l) { l = l === undefined ? 'default' : String(l); cuentas[l] = (cuentas[l] || 0) + 1; mandar('log', [l + ': ' + cuentas[l]]); };
  con.countReset = function (l) { cuentas[l === undefined ? 'default' : String(l)] = 0; };
  con.time = function (l) { tiempos[l === undefined ? 'default' : String(l)] = Date.now(); };
  con.timeEnd = con.timeLog = function (l) { l = l === undefined ? 'default' : String(l); if (l in tiempos) mandar('log', [l + ': ' + (Date.now() - tiempos[l]) + ' ms']); };
  con.group = con.groupCollapsed = function () { if (arguments.length) mandar('log', arguments); sangria += '  '; };
  con.groupEnd = function () { sangria = sangria.slice(2); };
}
export function instalarFetch(win, archivos, aviso, base) {
  base = base || '';
  function unir(h) { var p = (h.charAt(0) === '/' ? h.slice(1) : base + h).split('/'), o = []; for (var i = 0; i < p.length; i++) { if (p[i] === '..') o.pop(); else if (p[i] && p[i] !== '.') o.push(p[i]); } return o.join('/'); }
  var tipos = { json: 'application/json', txt: 'text/plain', csv: 'text/csv', html: 'text/html', css: 'text/css', js: 'text/javascript', md: 'text/markdown', xml: 'application/xml', svg: 'image/svg+xml' };
  function norma(u) { try { var s = String(u && u.url ? u.url : u); if (/^[a-z][a-z0-9+.-]*:/i.test(s) || s.slice(0, 2) === '//') return null; return unir(decodeURIComponent(s.split('#')[0].split('?')[0])); } catch (e) { return null; } }
  var real = win.fetch ? win.fetch.bind(win) : null;
  win.fetch = function (u, o) {
    var k = norma(u);
    if (k === null) return real ? real(u, o) : Promise.reject(new TypeError('Failed to fetch'));
    if (Object.prototype.hasOwnProperty.call(archivos, k)) { var x = k.split('.').pop().toLowerCase(); return Promise.resolve(new Response(archivos[k], { status: 200, headers: { 'content-type': (tipos[x] || 'text/plain') + '; charset=utf-8' } })); }
    aviso(k); return Promise.resolve(new Response('Not found', { status: 404, statusText: 'Not Found' }));
  };
}
/** Corre en el iframe: consola, errores, almacenamiento simulado, fetch de archivos del proyecto, enlaces/formularios/ventanas, guardián de bucles y latido. */
export function runtime(CFG) {
  var P = window.parent, M = CFG.msg || {}, lim = limitador(function (o) { o.n = CFG.n; try { P.postMessage(o, '*'); } catch (e) {} }, 300), tls = 0;
  function raw(o) { o.n = CFG.n; try { P.postMessage(o, '*'); } catch (e) {} }
  function envia(o) { if (o.t === 'latido' || o.t === 'ls' || o.t === 'abrir' || o.t === 'navegar' || o.t === 'pide-db' || o.t === 'dbvolcado') raw(o); else lim(o); }
  function lineaPila(x) { var m = x && x.stack && /srcdoc:(\d+):(\d+)/.exec(x.stack); return m ? +m[1] : undefined; }
  instalarConsola(window, envia, fmt);
  instalarFetch(window, CFG.archivos || {}, function (k) { envia({ t: 'warn', v: (M.noExiste || 'No existe el archivo') + ' «' + k + '»' }); }, CFG.base);
  window.addEventListener('error', function (e) {
    if (e.target && e.target !== window && (e.target.src || e.target.href)) { envia({ t: 'error', v: (M.noCarga || 'No se pudo cargar') + ': ' + (e.target.src || e.target.href) }); return; }
    envia({ t: 'error', v: String(e.message), l: e.lineno, c: e.colno });
  }, true);
  window.addEventListener('unhandledrejection', function (e) { envia({ t: 'error', v: (M.promesa || 'Promesa rechazada sin capturar') + ': ' + fmt(e.reason), l: lineaPila(e.reason) }); });
  document.addEventListener('securitypolicyviolation', function (e) { envia({ t: 'warn', v: (M.bloqueado || 'Bloqueado en la vista previa') + ' (' + e.violatedDirective + '): ' + (e.blockedURI || '') + ((e.violatedDirective === 'connect-src' || e.violatedDirective === 'frame-src') ? ' ' + (M.pistaRed || '') : '') }); });
  function almacen(ini, cambio) {
    var d = {}, k; for (k in ini) d[k] = String(ini[k]); var tiene = function (x) { return Object.prototype.hasOwnProperty.call(d, x); };
    var api = { getItem: function (x) { x = String(x); return tiene(x) ? d[x] : null; }, setItem: function (x, v) { d[String(x)] = String(v); cambio(); }, removeItem: function (x) { delete d[String(x)]; cambio(); }, clear: function () { d = {}; cambio(); }, key: function (i) { var ks = Object.keys(d); return i < ks.length ? ks[i] : null; } };
    return new Proxy(api, {
      get: function (o, x) { if (x === 'length') return Object.keys(d).length; if (x === '__volcar') return function () { return d; }; if (x in o) return o[x]; return typeof x === 'string' && tiene(x) ? d[x] : undefined; },
      set: function (o, x, v) { if (typeof x === 'string') { d[x] = String(v); cambio(); } return true; }, deleteProperty: function (o, x) { delete d[x]; cambio(); return true; },
      has: function (o, x) { return x in o || tiene(x); }, ownKeys: function () { return Object.keys(d); }, getOwnPropertyDescriptor: function (o, x) { return tiene(x) ? { value: d[x], enumerable: true, configurable: true, writable: true } : undefined; }
    });
  }
  var ls = almacen(CFG.ls || {}, function () { clearTimeout(tls); tls = setTimeout(function () { var d = ls.__volcar(); if (JSON.stringify(d).length > 200000) envia({ t: 'warn', v: M.lsGrande || 'localStorage demasiado grande: no se guarda' }); else envia({ t: 'ls', d: d }); }, 300); });
  try { Object.defineProperty(window, 'localStorage', { value: ls, configurable: true }); Object.defineProperty(window, 'sessionStorage', { value: almacen({}, function () {}), configurable: true }); } catch (e) {}
  try { var cook = {}; Object.defineProperty(document, 'cookie', { configurable: true, get: function () { return Object.keys(cook).map(function (x) { return x + '=' + cook[x]; }).join('; '); }, set: function (v) { var p = String(v).split(';'), kv = p[0].split('='), borrar = /max-age=0|expires=.*19(70|69)/i.test(String(v)); if (kv[0].trim()) { if (borrar) delete cook[kv[0].trim()]; else cook[kv[0].trim()] = kv.slice(1).join('='); } } }); } catch (e) {}
  function abrir(u) { try { var s = String(u); if (/^(https?:)?\/\//i.test(s)) envia({ t: 'abrir', url: s.slice(0, 2) === '//' ? 'https:' + s : s }); else if (s && s.charAt(0) !== '#') envia({ t: 'navegar', href: s }); } catch (e) {} }
  window.open = function (u) { abrir(u); return null; };
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null; if (!a) return; var h = a.getAttribute('href') || ''; if (h.charAt(0) === '#') return;
    e.preventDefault(); if (a.hasAttribute('download')) { envia({ t: 'warn', v: M.descargas }); return; }
    if (/^(javascript|mailto|tel|data|blob):/i.test(h)) { envia({ t: 'warn', v: M.enlaceBloq }); return; } abrir(h);
  }, true);
  document.addEventListener('submit', function (e) { if (!e.defaultPrevented) { e.preventDefault(); envia({ t: 'warn', v: M.formulario }); } });
  var tAl = 0, nAl = 0; ['alert', 'confirm', 'prompt'].forEach(function (k) { var o = window[k]; window[k] = function () { var ahora = Date.now(); if (ahora - tAl > 2000) { tAl = ahora; nAl = 0; } if (++nAl > 5) { envia({ t: 'warn', v: M.modales }); return k === 'confirm' ? false : null; } return o.apply(window, arguments); }; });
  var ini = 0, cont = 0;
  window.__nodu_g = function () { if (!ini) { ini = performance.now(); setTimeout(function () { ini = 0; cont = 0; }, 0); } else if ((++cont & 1023) === 0 && performance.now() - ini > CFG.limite) { ini = 0; throw new Error(M.bucle || 'Bucle detenido'); } };
  setInterval(function () { var om = lim.omitidos(); if (om) raw({ t: 'warn', v: (M.omitidos || '{n}').replace('{n}', om) }); raw({ t: 'latido' }); }, 1000);
  var w = null;
  window.addEventListener('message', function (e) { var d = e.data; if (e.source !== P || !d || d.n !== CFG.n || !w) return; try { w.postMessage(d, d.bytes && d.bytes.buffer ? [d.bytes.buffer] : []); } catch (x) {} });   // órdenes de la pantalla principal (base de datos, consola SQL) hacia el worker
  if (CFG.worker) {
    var carga = CFG.php && M.phpCargando || CFG.cpp && M.cppCargando || CFG.ts && M.tsCargando || CFG.py && M.pyCargando || CFG.sql && M.sqlCargando;
    if (carga) envia({ t: 'progress', v: carga, indeterminate: true });
    try {
      var u = URL.createObjectURL(new Blob([CFG.worker.src], { type: 'text/javascript' }));
      w = CFG.worker.type ? new Worker(u, { type: CFG.worker.type }) : new Worker(u);
      w.onmessage = function (e) { var d = e.data; if (d && d.t === 'warn' && typeof d.v === 'string' && d.v.indexOf('#omitidos:') === 0) d.v = (M.omitidos || '{n}').replace('{n}', d.v.slice(10)); if (d && d.t) envia(d); };
      w.onerror = function (e) { e.preventDefault(); envia({ t: 'error', v: String(e.message).replace(/^Uncaught /, ''), l: (e.lineno || 0) - CFG.worker.base, c: e.colno }); };
    } catch (e) { envia({ t: 'error', v: String(e && e.message || e) }); }
  }
}
/** Corre dentro del Web Worker (JavaScript sin interfaz). */
export function runtimeWorker(CFG) {
  var M = CFG.msg || {}, lim = limitador(function (o) { postMessage(o); }, 300);
  instalarConsola(self, lim, fmt);
  instalarFetch(self, CFG.archivos || {}, function (k) { lim({ t: 'warn', v: (M.noExiste || 'No existe el archivo') + ' «' + k + '»' }); }, CFG.base);
  self.addEventListener('unhandledrejection', function (e) { lim({ t: 'error', v: (M.promesa || 'Promesa rechazada sin capturar') + ': ' + fmt(e.reason) }); });
  setInterval(function () { var om = lim.omitidos(); if (om) postMessage({ t: 'warn', v: '#omitidos:' + om }); }, 1000);
}
/** Traduce un traceback de Pyodide a { l, arch, corto }: la línea y el archivo de tu proyecto donde falló (ignora los marcos internos de Python/Pyodide). */
export function trazaPython(txt, nombre) {
  var marcos = [], re = /File "([^"]+)", line (\d+)/g, m;
  while ((m = re.exec(txt))) marcos.push([m[1], +m[2]]);
  var lineas = String(txt).split('\n').filter(function (l) { return l.trim(); }), corto = lineas.length ? lineas[lineas.length - 1].trim() : String(txt);
  for (var i = marcos.length - 1; i >= 0; i--) {
    var f = marcos[i][0];
    if (f === '<exec>' || f === '<string>' || f === nombre) return { l: marcos[i][1], arch: nombre, corto: corto };
    if (f.indexOf('/home/pyodide/') === 0 && f.indexOf('site-packages') < 0) return { l: marcos[i][1], arch: f.slice(14), corto: corto };
  }
  return { l: undefined, arch: nombre, corto: corto };
}
/** Informa a la interfaz del progreso de una descarga externa desde un Worker. */
export function reportarProgreso(v, cargado, total, terminado, indeterminado) {
  var d = { t: 'progress', v: String(v || '') };
  if (typeof cargado === 'number' && isFinite(cargado)) d.loaded = Math.max(0, cargado);
  if (typeof total === 'number' && isFinite(total) && total > 0) d.total = total;
  if (terminado) d.done = true;
  if (indeterminado) d.indeterminate = true;
  postMessage(d);
}
/** Descarga un script clásico con eventos de bytes y lo carga desde un blob dentro del Worker. */
export function descargarScriptProgreso(url, etiqueta) {
  return new Promise(function (resolve, reject) {
    var xhr = new XMLHttpRequest(), cargado = 0, total = 0;
    reportarProgreso(etiqueta, 0, 0, false, true);
    xhr.open('GET', url, true);
    xhr.onprogress = function (e) { cargado = e.loaded; total = e.lengthComputable ? e.total : 0; reportarProgreso(etiqueta, cargado, total); };
    xhr.onerror = function () { reject(new Error('NetworkError')); };
    xhr.onabort = function () { reject(new Error('AbortError')); };
    xhr.onload = function () {
      if (!(xhr.status >= 200 && xhr.status < 300) && xhr.status !== 0) { reject(new Error('HTTP ' + xhr.status)); return; }
      var cuerpo = new Blob([xhr.responseText], { type: 'text/javascript' }), bytes = cuerpo.size, blob = URL.createObjectURL(cuerpo);
      try {
        importScripts(blob);
        reportarProgreso(etiqueta, cargado || bytes, total || bytes, false);
        resolve();
      } catch (e) { reject(e); }
      finally { URL.revokeObjectURL(blob); }
    };
    xhr.send();
  });
}
/** Observa las respuestas de fetch de una CDN sin consumirlas ni quitar el soporte de streaming. */
export function observarDescargas(urls, etiqueta) {
  var original = self.fetch;
  if (typeof original !== 'function' || typeof ReadableStream !== 'function' || typeof Response !== 'function') return function () {};
  var origenes = (urls || []).map(function (u) { try { return new URL(u).origin; } catch (e) { return ''; } }).filter(Boolean), activos = {}, secuencia = 0, restaurado = false;
  function emitir() {
    var ids = Object.keys(activos), cargado = 0, total = 0, completo = ids.length > 0;
    ids.forEach(function (id) { cargado += activos[id].loaded; if (activos[id].total) total += activos[id].total; else completo = false; });
    reportarProgreso(etiqueta, cargado, completo ? total : 0, false, !completo);
  }
  function fetchObservado(input, init) {
    var url = '';
    try { url = new URL(String(input && input.url || input), self.location && self.location.href).origin; } catch (e) {}
    if (!origenes.includes(url)) return original.apply(self, arguments);
    return original.apply(self, arguments).then(function (response) {
      if (!response.ok || !response.body) return response;
      var id = String(++secuencia), total = Number(response.headers.get('content-length')) || 0, lector = response.body.getReader();
      activos[id] = { loaded: 0, total: total }; emitir();
      var cuerpo = new ReadableStream({
        pull: function (control) {
          return lector.read().then(function (r) {
            if (r.done) {
              var cargado = activos[id].loaded;
              delete activos[id];
              if (Object.keys(activos).length) emitir(); else reportarProgreso(etiqueta, cargado, total, false);
              control.close();
            } else {
              activos[id].loaded += r.value.byteLength;
              emitir();
              control.enqueue(r.value);
            }
          }, function (e) { delete activos[id]; control.error(e); });
        },
        cancel: function (razon) { delete activos[id]; return lector.cancel(razon); }
      });
      var copia = new Response(cuerpo, { status: response.status, statusText: response.statusText, headers: response.headers });
      Object.defineProperties(copia, { url: { value: response.url }, redirected: { value: response.redirected }, type: { value: response.type } });
      return copia;
    });
  }
  self.fetch = fetchObservado;
  return function () { if (!restaurado && self.fetch === fetchObservado) { self.fetch = original; restaurado = true; } };
}
/** Corre dentro del Web Worker: carga Pyodide desde CFG.py.url, escribe los archivos del proyecto en su sistema de archivos y ejecuta el código. */
export function runtimePython(CFG) {
  var M = CFG.msg || {}, lim = limitador(function (o) { postMessage(o); }, 300), PY = CFG.py, cola = String(PY.stdin || '').length ? String(PY.stdin).split('\n') : [];
  instalarConsola(self, lim, fmt);
  lim({ t: 'info', v: M.pyCargando || 'Cargando Python…' });
  setInterval(function () { var om = lim.omitidos(); if (om) postMessage({ t: 'warn', v: '#omitidos:' + om }); }, 1000);
  function falla(e) { postMessage({ t: 'error', v: (M.pyFallo || 'No se pudo cargar Python') + ': ' + String(e && e.message || e) }); }
  var quitarObservador = function () {}, etiqueta = M.pyCargando || 'Cargando Python…';
  descargarScriptProgreso(PY.url + 'pyodide.js', etiqueta).then(function () {
    reportarProgreso(etiqueta, 0, 0, false, true);
    quitarObservador = observarDescargas([PY.url], etiqueta);
    return self.loadPyodide({ indexURL: PY.url });
  }).then(function (py) {
    py.setStdout({ batched: function (s) { lim({ t: 'log', v: s }); } });
    py.setStderr({ batched: function (s) { lim({ t: 'warn', v: s }); } });
    py.setStdin({ stdin: function () { return cola.length ? cola.shift() : null; } });
    try { Object.keys(CFG.archivos || {}).forEach(function (n) { var p = n.split('/'); if (p.length > 1) py.FS.mkdirTree('/home/pyodide/' + p.slice(0, -1).join('/')); py.FS.writeFile('/home/pyodide/' + n, CFG.archivos[n]); }); } catch (e) {}
    var fuentes = [PY.codigo]; Object.keys(CFG.archivos || {}).forEach(function (n) { if (/\.py$/.test(n) && n !== PY.nombre) fuentes.push(CFG.archivos[n]); });   // los paquetes (sqlite3, numpy…) también se detectan en los módulos del proyecto
    return fuentes.reduce(function (p, src) { return p.then(function () { return py.loadPackagesFromImports(src); }).catch(function (e) { lim({ t: 'warn', v: (M.pyPaquetes || 'No se pudieron instalar paquetes') + ': ' + String(e && e.message || e) }); }); }, Promise.resolve()).then(function () {
      quitarObservador();
      reportarProgreso(etiqueta, 0, 0, true);
      return py.runPythonAsync(PY.codigo).then(function () { lim({ t: 'info', v: M.pyFin || 'Programa terminado' }); }, function (e) {
        var txt = String(e && e.message || e), z = trazaPython(txt, PY.nombre); if (z.arch !== PY.nombre) z.arch = (PY.base || '') + z.arch;
        postMessage({ t: 'error', v: txt.trim().slice(-3000) + (/EOFError/.test(txt) ? '\n' + (M.pyEntrada || '') : ''), l: z.l, arch: z.arch });
      });
    });
  }).catch(function (e) { quitarObservador(); falla(e); });
}
/** Transpila TypeScript sin comprobar tipos; el código resultante corre en el Worker y se puede detener. */
export function runtimeTypeScript(CFG) {
  var M = CFG.msg || {}, src = CFG.ts.codigo, nombre = CFG.ts.nombre, etiqueta = M.tsCargando || 'Cargando TypeScript…';
  descargarScriptProgreso(CFG.ts.url, etiqueta).then(function () {
    reportarProgreso(etiqueta, 0, 0, true);
    var r = ts.transpileModule(src, { fileName: nombre, reportDiagnostics: true, compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None, strict: false, sourceMap: false } });
    var errores = (r.diagnostics || []).filter(function (d) { return d.category === ts.DiagnosticCategory.Error; });
    if (errores.length) {
      errores.slice(0, 20).forEach(function (d) {
        var pos = d.file && typeof d.start === 'number' ? d.file.getLineAndCharacterOfPosition(d.start) : null;
        postMessage({ t: 'error', v: ts.flattenDiagnosticMessageText(d.messageText, '\n'), l: pos ? pos.line + 1 : undefined, arch: nombre });
      });
      return;
    }
    if (r.outputText.trim()) (0, eval)(r.outputText + '\n//# sourceURL=' + nombre.replace(/[\r\n*]/g, '_'));
    postMessage({ t: 'info', v: M.tsFin || 'TypeScript ejecutado (sin comprobación de tipos)' });
  }).catch(function (e) { postMessage({ t: 'error', v: (M.tsFallo || 'No se pudo cargar TypeScript') + ': ' + String(e && e.message || e), arch: nombre }); });
}
/** Ejecuta PHP CLI en PHP.wasm dentro del Worker; los archivos del proyecto quedan en /project. */
export function runtimePhp(CFG) {
  var M = CFG.msg || {}, P = CFG.php;
  function salida(v, t) { if (v) postMessage({ t: t, v: String(v).slice(0, 4000), arch: P.nombre }); }
  function ruta(n) { return '/project/' + String(n).replace(/^\/+/, '').split('/').filter(function (p) { return p && p !== '.' && p !== '..'; }).join('/'); }
  var etiqueta = M.phpCargando || 'Cargando PHP WebAssembly…', quitarObservador = function () {};
  reportarProgreso(etiqueta, 0, 0, false, true);
  self.postMessage({ t: 'info', v: etiqueta });
  Promise.all([import(P.universal), import(P.web)]).then(async function (mods) {
    quitarObservador = observarDescargas([P.universal, P.web], etiqueta);
    var runtime = await mods[1].loadWebRuntime(P.version);
    quitarObservador();
    reportarProgreso(etiqueta, 0, 0, true);
    var php = new mods[0].PHP(runtime);
    var archivos = { ...(CFG.archivos || {}), [P.nombre]: P.codigo }, rutas = Object.keys(archivos), directorios = new Set(['/project']);
    rutas.forEach(function (n) {
      var partes = ruta(n).split('/'); partes.pop(); var dir = '';
      partes.forEach(function (x) { if (x) { dir += '/' + x; directorios.add(dir); } });
    });
    Array.from(directorios).sort(function (a, b) { return a.split('/').length - b.split('/').length; }).forEach(function (d) { php.mkdir(d); });
    rutas.forEach(function (n) { php.writeFile(ruta(n), archivos[n]); });
    var p = ruta(P.nombre);
    var r = await php.runStream({ scriptPath: p }), out = await r.stdoutText, err = await r.stderrText;
    salida(out, 'log');
    if (err) {
      var m = /in (\/project\/[^:\s]+) on line (\d+)/i.exec(err), archivo = m ? m[1].slice('/project/'.length) : P.nombre;
      postMessage({ t: 'error', v: err.slice(-4000), l: m ? +m[2] : undefined, arch: archivo });
    } else self.postMessage({ t: 'info', v: M.phpFin || 'Programa PHP terminado' });
    if (typeof php.exit === 'function') php.exit();
  }).catch(function (e) { quitarObservador(); postMessage({ t: 'error', v: (M.phpFallo || 'No se pudo cargar o ejecutar PHP') + ': ' + String(e && e.message || e), arch: P.nombre }); });
}
/** Compila C/C++ en el navegador y ejecuta el WASM con una implementación WASI. */
export function runtimeCpp(CFG) {
  var M = CFG.msg || {}, C = CFG.cpp, stdout = '', stderr = '', decOut = new TextDecoder(), decErr = new TextDecoder(), etiqueta = M.cppCargando || 'Descargando el compilador C/C++ (aprox. 95 MB la primera vez)…', quitarObservador = function () {};
  reportarProgreso(etiqueta, 0, 0, false, true);
  self.postMessage({ t: 'info', v: etiqueta });
  Promise.all([import(C.compilador), import(C.wasi)]).then(async function (mods) {
    quitarObservador = observarDescargas([C.compilador, C.wasi], etiqueta);
    var compilado = await mods[0].compile({ source: C.codigo, fileName: C.nombre, flags: [C.tipo === 'c' ? '-std=c17' : '-std=c++20'], extraFiles: CFG.archivos || {} });
    quitarObservador();
    reportarProgreso(etiqueta, 0, 0, true);
    var diag = String(compilado.compileOutput || '').split('\n').filter(Boolean), errores = /\b(?:fatal )?error:/.test(compilado.compileOutput || ''), informoError = false;
    diag.slice(0, 20).forEach(function (linea) {
      var m = /^(.*?):(\d+):\d+:\s*(warning|error):/.exec(linea), archivo = m && (m[1] === C.nombre || CFG.archivos && CFG.archivos[m[1]] !== undefined) ? m[1] : C.nombre;
      var tipo = m && m[3] === 'warning' ? 'warn' : errores || !compilado.module ? 'error' : 'warn';
      if (tipo === 'error') informoError = true;
      self.postMessage({ t: tipo, v: linea.slice(0, 4000), l: m ? +m[2] : undefined, arch: archivo });
    });
    if (!compilado.module || errores) { if (!informoError) self.postMessage({ t: 'error', v: M.cppFallo || 'No se pudo compilar el programa', arch: C.nombre }); return; }
    var stdin = new TextEncoder().encode(C.stdin || ''), fds = [
      new mods[1].OpenFile(new mods[1].File(stdin)),
      new mods[1].ConsoleStdout(function (b) { stdout += decOut.decode(b, { stream: true }); }),
      new mods[1].ConsoleStdout(function (b) { stderr += decErr.decode(b, { stream: true }); })
    ], wasi = new mods[1].WASI([C.nombre], [], fds), inst = await WebAssembly.instantiate(compilado.module, { wasi_snapshot_preview1: wasi.wasiImport });
    try { wasi.start(inst); } catch (e) { if (!(e && typeof e.code === 'number')) throw e; if (e.code) stderr += '\n' + String(e.message || e); }
    stdout += decOut.decode(); stderr += decErr.decode();
    if (stdout) self.postMessage({ t: 'log', v: stdout.slice(0, 4000), arch: C.nombre });
    if (stderr) self.postMessage({ t: 'error', v: stderr.slice(-4000), arch: C.nombre });
    else self.postMessage({ t: 'info', v: M.cppFin || 'Programa C/C++ terminado' });
  }).catch(function (e) { quitarObservador(); self.postMessage({ t: 'error', v: String(e && e.message || e), arch: C.nombre }); });
}
/** Separa un script SQL en sentencias [{ sql, linea }] (línea = donde empieza). Respeta textos, identificadores, comentarios y los CREATE TRIGGER (BEGIN…END con CASE…END dentro). */
export function partirSql(txt) {
  var out = [], n = txt.length, i = 0, linea = 1, ini = -1, lineaIni = 1, prof = 0, ws = [], trig = false;
  function cierra() { if (ini >= 0) { var s = txt.slice(ini, i).trim(); if (s) out.push({ sql: s, linea: lineaIni }); } ini = -1; prof = 0; ws = []; trig = false; }
  function empieza() { if (ini < 0) { ini = i; lineaIni = linea; } }
  while (i < n) {
    var c = txt.charAt(i), d = txt.charAt(i + 1);
    if (c === '\n') { linea++; i++; continue; }
    if (c === '-' && d === '-') { while (i < n && txt.charAt(i) !== '\n') i++; continue; }
    if (c === '/' && d === '*') { var f = txt.indexOf('*/', i + 2); var fin = f < 0 ? n : f + 2; for (var k = i; k < fin; k++) if (txt.charAt(k) === '\n') linea++; i = fin; continue; }
    if (c === "'" || c === '"' || c === '`' || c === '[') {
      empieza(); var q = c === '[' ? ']' : c; i++;
      while (i < n) { var e = txt.charAt(i); if (e === '\n') linea++; if (e === q) { if (q !== ']' && txt.charAt(i + 1) === q) { i += 2; continue; } break; } i++; }
      i++; continue;
    }
    if (c === ';') { if (prof <= 0) { cierra(); i++; continue; } i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    empieza();
    if (/[A-Za-z_]/.test(c)) {
      var j = i; while (j < n && /[A-Za-z0-9_$]/.test(txt.charAt(j))) j++; var w = txt.slice(i, j).toUpperCase();
      if (ws.length < 4) ws.push(w);
      if (ws.length >= 2 && !trig && ws[0] === 'CREATE' && (ws[1] === 'TRIGGER' || ((ws[1] === 'TEMP' || ws[1] === 'TEMPORARY') && ws[2] === 'TRIGGER'))) trig = true;
      if (trig) { if (w === 'BEGIN' || w === 'CASE') prof++; else if (w === 'END') prof--; }
      i = j; continue;
    }
    i++;
  }
  cierra(); return out;
}
/** CSV (RFC 4180) -> filas de textos. Detecta , ; o tabulador, comillas con "", saltos de línea dentro de comillas, BOM y \r\n; ignora líneas vacías. */
export function csvAFilas(texto) {
  var t = String(texto).replace(/^\uFEFF/, ''), prim = t.split('\n', 1)[0], sep = ',', cuenta = { ',': 0, ';': 0, '\t': 0 }, k;
  for (k = 0; k < prim.length; k++) if (cuenta[prim.charAt(k)] !== undefined) cuenta[prim.charAt(k)]++;
  if (cuenta[';'] > cuenta[sep]) sep = ';'; if (cuenta['\t'] > cuenta[sep]) sep = '\t';
  var filas = [], fila = [], campo = '', enc = false, hay = false;
  for (var i = 0; i < t.length; i++) {
    var c = t.charAt(i);
    if (enc) { if (c === '"') { if (t.charAt(i + 1) === '"') { campo += '"'; i++; } else enc = false; } else campo += c; continue; }
    if (c === '"') { enc = true; hay = true; } else if (c === sep) { fila.push(campo); campo = ''; hay = true; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t.charAt(i + 1) === '\n') i++; if (hay || campo !== '') { fila.push(campo); filas.push(fila); } fila = []; campo = ''; hay = false; }
    else { campo += c; hay = true; }
  }
  if (hay || campo !== '') { fila.push(campo); filas.push(fila); } return filas;
}
/** Corre en el Web Worker: carga sql.js, abre la base (la pide a la pantalla principal), ejecuta el script y atiende los comandos de la consola SQL (REPL). */
export function runtimeSql(CFG) {
  var M = CFG.msg || {}, lim = limitador(function (o) { postMessage(o); }, 300), SQ = CFG.sql, DB = null, SQL = null, cola = [], modificada = false, tVolcar = 0;
  instalarConsola(self, lim, fmt);
  lim({ t: 'info', v: M.sqlCargando || 'Cargando SQLite…' });
  setInterval(function () { var om = lim.omitidos(); if (om) postMessage({ t: 'warn', v: '#omitidos:' + om }); }, 1000);
  function error(e) { postMessage({ t: 'error', v: String(e && e.message || e) }); }
  function conv(v) { if (v === null || v === undefined) return null; if (typeof v === 'number') return v; if (typeof v === 'object' && v.BYTES_PER_ELEMENT) return '[BLOB ' + v.length + ' bytes]'; var s = String(v); return s.length > 500 ? s.slice(0, 500) + '…' : s; }
  function q(id) { return '"' + String(id).replace(/"/g, '""') + '"'; }
  function consulta(sql) { var st = DB.prepare(sql), cols = st.getColumnNames(), filas = []; while (st.step()) filas.push(st.get()); st.free(); return { cols: cols, filas: filas }; }
  function mostrar(r, sql) { lim({ t: 'tabla', cols: r.cols, filas: r.filas.slice(0, 1000).map(function (f) { return f.map(conv); }), total: r.filas.length, tope: false, ms: 0, sql: sql }); }
  function limites() { try { DB.exec('PRAGMA max_page_count = 25000'); } catch (e) {} }
  function volcar() { clearTimeout(tVolcar); tVolcar = setTimeout(function () { try { var fk = 0; try { fk = consulta('PRAGMA foreign_keys').filas[0][0]; } catch (e) {} var b = DB.export(); limites(); if (fk) DB.exec('PRAGMA foreign_keys = ON'); postMessage({ t: 'dbvolcado', bytes: b }, [b.buffer]); } catch (e) { postMessage({ t: 'warn', v: M.sqlNoExporta || 'No se pudo exportar la base' }); } }, 250); }
  function sentencia(s, repl, arch) {
    var ini = Date.now();
    try {
      var st = DB.prepare(s.sql), cols = st.getColumnNames();
      if (cols.length) {
        var filas = [], total = 0; while (st.step()) { total++; if (filas.length < 1000) filas.push(st.get().map(conv)); if (total >= 100000) break; } st.free();
        lim({ t: 'tabla', cols: cols, filas: filas, total: total, tope: total >= 100000, ms: Date.now() - ini, sql: s.sql.slice(0, 200), l: repl ? undefined : s.linea });
        if (!/^\s*(select|with|values|explain|pragma\s+[\w.]+\s*(\([^)]*\))?\s*$)/i.test(s.sql)) modificada = true; return true;
      }
      st.step(); st.free(); var n = DB.getRowsModified(), dml = /^\s*(insert|update|delete|replace)/i.test(s.sql);
      lim({ t: 'info', v: dml ? (M.filasAfectadas || '{n} filas afectadas').replace('{n}', n) + ' · ' + (Date.now() - ini) + ' ms' : 'OK · ' + (Date.now() - ini) + ' ms' });
      if (dml || /^\s*(create|drop|alter|vacuum|attach|detach|reindex|analyze|pragma)/i.test(s.sql)) modificada = true; return true;
    } catch (e) { postMessage({ t: 'error', v: String(e && e.message || e), l: repl ? undefined : s.linea, arch: arch }); return false; }
  }
  /* Una línea «.read archivo.sql» (ruta desde la raíz del proyecto) ejecuta ese archivo en ese punto; los errores se atribuyen a SU archivo y línea. Máximo 5 niveles. */
  function correr(texto, repl, arch, prof, cnt) {
    var lineas = String(texto).split('\n'), seg = [], segIni = 1;
    function vaciar() { if (!seg.length) return true; var partes = partirSql(seg.join('\n')); seg = []; for (var i = 0; i < partes.length; i++) { partes[i].linea += segIni - 1; cnt.n++; if (!sentencia(partes[i], repl, arch)) return false; } return true; }
    for (var k = 0; k < lineas.length; k++) {
      var m = /^\s*\.read\s+(\S+)\s*$/.exec(lineas[k]);
      if (!m) { if (!seg.length) segIni = k + 1; seg.push(lineas[k]); continue; }
      if (!vaciar()) return false;
      var f = m[1], cont = (CFG.archivos || {})[f], l = repl ? undefined : k + 1;
      if (cont === undefined) { postMessage({ t: 'error', v: (M.noExiste || 'No existe el archivo') + ' «' + f + '»', l: l, arch: arch }); return false; }
      if (prof >= 5) { postMessage({ t: 'error', v: M.sqlAnidado || '.read demasiado anidado (máximo 5 niveles)', l: l, arch: arch }); return false; }
      if (!correr(cont, repl, f, prof + 1, cnt)) return false;
    }
    return vaciar();
  }
  function ejecutar(texto, repl) {
    var cnt = { n: 0 }, ini = Date.now(), bien = correr(texto, repl, undefined, 0, cnt);
    if (modificada) { volcar(); modificada = false; }
    if (!repl && bien) lim({ t: 'info', v: (M.sqlFin || 'Terminado') + ' · ' + cnt.n + ' · ' + (Date.now() - ini) + ' ms' });
  }
  function importar(f, tb) {
    var A = CFG.archivos || {}, txt = A[(SQ.base || '') + f]; if (txt === undefined) txt = A[f]; if (txt === undefined) { postMessage({ t: 'error', v: (M.noExiste || 'No existe el archivo') + ' «' + f + '»' }); return; }
    var filas = csvAFilas(txt); if (!filas.length) { postMessage({ t: 'error', v: M.csvVacio || 'El CSV está vacío' }); return; }
    var datos = filas.slice(1), nom = [], usados = {};
    filas[0].forEach(function (h, i) { var n = String(h).trim().replace(/[^\w]+/g, '_').replace(/^_+|_+$/g, '') || 'col' + (i + 1); while (usados[n.toLowerCase()]) n += '_'; usados[n.toLowerCase()] = 1; nom.push(n); });
    var tipos = nom.map(function (_, c) { var ent = true, num = true, vistos = 0; for (var r = 0; r < datos.length && (ent || num); r++) { var v = datos[r][c]; if (v === undefined || v === '') continue; vistos++; if (!/^-?\d{1,15}$/.test(v)) ent = false; if (!/^-?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(v)) num = false; } return !vistos ? 'TEXT' : ent ? 'INTEGER' : num ? 'REAL' : 'TEXT'; });
    try {
      DB.exec('BEGIN'); DB.exec('CREATE TABLE ' + q(tb) + ' (' + nom.map(function (n, i) { return q(n) + ' ' + tipos[i]; }).join(', ') + ')');
      var st = DB.prepare('INSERT INTO ' + q(tb) + ' VALUES (' + nom.map(function () { return '?'; }).join(',') + ')');
      datos.forEach(function (fila) { st.run(nom.map(function (_, c) { var v = fila[c]; return v === undefined || (v === '' && tipos[c] !== 'TEXT') ? null : tipos[c] === 'INTEGER' ? parseInt(v, 10) : tipos[c] === 'REAL' ? parseFloat(v) : v; })); });
      st.free(); DB.exec('COMMIT'); modificada = true; lim({ t: 'info', v: (M.csvListo || 'Tabla {t} importada: {n} filas').replace('{t}', tb).replace('{n}', datos.length) });
    } catch (e) { try { DB.exec('ROLLBACK'); } catch (x) {} error(e); }
  }
  function orden(texto) {
    var t = String(texto).trim();
    try {
      if (t.charAt(0) !== '.') { ejecutar(t, true); return; }
      var p = t.split(/\s+/), c = p[0].toLowerCase();
      if (c === '.tables') mostrar(consulta("SELECT name AS tabla, type AS tipo FROM sqlite_master WHERE type IN ('table','view') AND name NOT LIKE 'sqlite_%' ORDER BY name"), c);
      else if (c === '.schema') mostrar(consulta(p[1] ? "SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name = '" + p[1].replace(/'/g, "''") + "' ORDER BY name" : 'SELECT sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY name'), c);
      else if (c === '.columns' && p[1]) mostrar(consulta('PRAGMA table_info(' + q(p[1]) + ')'), c);
      else if (c === '.import' && p[1] && p[2]) importar(p[1], p[2]);
      else if (c === '.read' && p[1]) { var cc = (CFG.archivos || {})[p[1]]; if (cc === undefined) postMessage({ t: 'error', v: (M.noExiste || 'No existe el archivo') + ' «' + p[1] + '»' }); else correr(cc, true, p[1], 1, { n: 0 }); }
      else if (c === '.help') lim({ t: 'info', v: M.sqlAyuda || '.tables · .schema [tabla] · .columns tabla · .import archivo.csv tabla · .read archivo.sql · .help' });
      else lim({ t: 'warn', v: (M.sqlComando || 'Comando desconocido') + ': ' + p[0] });
    } catch (e) { error(e); }
    if (modificada) { volcar(); modificada = false; }
  }
  function abrir(bytes) {
    try { DB = bytes ? new SQL.Database(bytes) : new SQL.Database(); if (bytes) DB.exec('SELECT count(*) FROM sqlite_master'); }
    catch (e) { postMessage({ t: 'warn', v: M.sqlInvalida || 'El archivo no es una base SQLite válida: se usa una base nueva' }); DB = new SQL.Database(); }
    limites(); ejecutar(SQ.codigo, false); while (cola.length) orden(cola.shift());
  }
  self.onmessage = function (e) { var d = e.data; if (!d) return; if (d.t === 'db') abrir(d.bytes || null); else if (d.t === 'sql') { if (DB) orden(d.sql); else cola.push(d.sql); } };
  var etiqueta = M.sqlCargando || 'Cargando SQLite…', quitarObservador = function () {};
  descargarScriptProgreso(SQ.url + 'sql-wasm.js', etiqueta).then(function () {
    reportarProgreso(etiqueta, 0, 0, false, true);
    quitarObservador = observarDescargas([SQ.url], etiqueta);
    return self.initSqlJs({ locateFile: function (f) { return SQ.url + f; } });
  }).then(function (s) {
    SQL = s;
    quitarObservador();
    reportarProgreso(etiqueta, 0, 0, true);
    postMessage({ t: 'pide-db' });
  }).catch(function (e) { quitarObservador(); postMessage({ t: 'error', v: (M.sqlFallo || 'No se pudo cargar SQLite') + ': ' + String(e && e.message || e) }); });
}
const nl = s => (s.match(/\n/g) || []).length;
const fuente = [fmt, limitador, instalarConsola, instalarFetch].map(String).join('\n'), fuenteCarga = [reportarProgreso, descargarScriptProgreso, observarDescargas].map(String).join('\n'),
  fuentePy = [fmt, limitador, instalarConsola, reportarProgreso, descargarScriptProgreso, observarDescargas, trazaPython].map(String).join('\n'),
  fuenteSql = [fmt, limitador, instalarConsola, reportarProgreso, descargarScriptProgreso, observarDescargas, partirSql, csvAFilas].map(String).join('\n');
const runtimeFuente = cfg => fuente + ';\n(' + String(runtime) + ')(' + jsonSeguro(cfg) + ');';

/* ============ Construcción del documento ============ */
/** Convierte «línea del documento final» en «archivo y línea originales» (o null si cae en código nuestro). */
export function mapear(mapa, linea) { for (let i = mapa.length - 1; i >= 0; i--) { const e = mapa[i]; if (e.desde <= linea) return e.arch && linea <= e.hasta ? { arch: e.arch, linea: e.origen + (linea - e.desde) } : null; } return null; }
function ensamblar(piezas) {
  let linea = 1, html = '', finLinea = true; const mapa = [];
  for (const p of piezas) {
    const n = nl(p.cuerpo); let desde = linea, origen = p.origen || 1;
    if (!finLinea && n > 0 && p.cuerpo.split('\n', 1)[0].trim() === '') { desde = linea + 1; origen += 1; }   // la línea compartida con la pieza anterior es de la anterior si aquí solo hay blancos
    mapa.push({ desde, hasta: p.arch === '*' ? Infinity : linea + n, arch: p.arch === '*' ? p.nombre : p.arch, origen }); html += p.cuerpo; linea += n; if (p.cuerpo.length) finLinea = p.cuerpo.endsWith('\n');
  }
  return { html, mapa };
}
const md = s => esc(s).replace(/^### (.*)$/gm, '<h3>$1</h3>').replace(/^## (.*)$/gm, '<h2>$1</h2>').replace(/^# (.*)$/gm, '<h1>$1</h1>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>')
  .replace(/`(.+?)`/g, '<code>$1</code>').replace(/\[(.+?)\]\((https?:[^)\s]+)\)/g, '<a href="$2">$1</a>').replace(/^- (.*)$/gm, '• $1').replace(/\n/g, '<br>');
const sinCierre = (s, tag) => s.replace(new RegExp('</' + tag, 'gi'), '<\\/' + tag);
/** Devuelve { html, mapa, modo } o null si el archivo no se puede ejecutar. opciones: quirks, red, token, ls, msg */
export function construir(doc, todos = [], o = {}) {
  const x = ext(doc.name), s = doc.text || '', red = o.red === 'abierto' ? 'abierto' : 'seguro', archivos = {}; let tot = 0;
  const usaFetch = [doc, ...todos].some(d => /\.(html?|m?js|ts)$/i.test(d.name || '') && /\bfetch\s*\(/.test(d.text || ''));   // solo se incrustan los archivos del proyecto si algún código usa fetch(...)
  const proyecto = {}; for (const d of todos) { if (d.deleted || typeof d.text !== 'string') continue; proyecto[d.name] = d.text; if (usaFetch && tot + d.text.length <= MAX_ARCHIVOS_BYTES) { archivos[d.name] = d.text; tot += d.text.length; } }   // proyecto = para incrustar <link>/<script src>; archivos = lo que ve fetch()
  const base = doc.name.includes('/') ? doc.name.slice(0, doc.name.lastIndexOf('/') + 1) : '', cfg = { n: o.token || '', red, ls: o.ls || {}, archivos, base, limite: LIMITE_BUCLE_MS, msg: o.msg || {} };
  const pyUrl = x === 'py' ? urlPython(o.pyUrl) : '', sqlUrl = x === 'sql' ? urlSql(o.sqlUrl) : '', phpUrl = x === 'php' ? PHP_WEB_URL : '', cppUrl = ['c', 'cpp', 'cc', 'cxx'].includes(x) ? BROWSERCC_URL : '', cdn = pyUrl || sqlUrl || phpUrl || cppUrl, meta = `<meta http-equiv="Content-Security-Policy" content="${csp(red, cdn ? [new URL(cdn).origin] : [])}"><meta name="referrer" content="no-referrer">`, cabeza = c => meta + '<script>' + runtimeFuente(c) + '</script>';
  const guardado = js => guardarBucles(js).codigo, f = n => proyecto[resolverRuta(doc.name, n)];
  if (x === 'html' || x === 'htm') {
    const dt = /^\s*(?:<!--[\s\S]*?-->\s*)*<!doctype[^>]*>/i.exec(s); let resto = s, linea0 = 1, prefijo = '';
    if (dt) { prefijo = o.quirks ? dt[0].replace(/<!doctype[^>]*>/i, '') : dt[0]; resto = s.slice(dt[0].length); linea0 = 1 + nl(dt[0]); }
    const piezas = [{ cuerpo: prefijo, arch: doc.name, origen: 1 }, { cuerpo: cabeza(cfg), arch: null }], origen = ini => linea0 + nl(resto.slice(0, ini));
    const guardable = a => { const m = /\btype\s*=\s*["']?([^"'\s>]+)/i.exec(a || ''); return !m || /^(text\/javascript|application\/javascript|module)$/i.test(m[1]); };
    let acum = '', ini = 0, ult = 0;
    for (const m of resto.matchAll(/<link\b[^>]*>|<script\b[^>]*>[\s\S]*?<\/script\s*>/gi)) {
      const tag = m[0]; let externa = null, nuevo = null;
      if (/^<link/i.test(tag)) { const h = /\bhref\s*=\s*["']([^"']+)["']/i.exec(tag); if (h && /\brel\s*=\s*["']?stylesheet/i.test(tag) && f(h[1]) !== undefined) externa = { cuerpo: '<style>' + sinCierre(f(h[1]), 'style') + '</style>', arch: resolverRuta(doc.name, h[1]) }; }
      else { const a = /^<script\b([^>]*)>([\s\S]*?)<\/script\s*>$/i.exec(tag), src = /\bsrc\s*=\s*["']([^"']+)["']/i.exec(a[1]);
        if (src && f(src[1]) !== undefined) externa = { cuerpo: '<script' + a[1].replace(src[0], '') + '>' + sinCierre(guardable(a[1]) ? guardado(f(src[1])) : f(src[1]), 'script') + '</script>', arch: resolverRuta(doc.name, src[1]) };
        else if (!src && guardable(a[1]) && a[2].trim()) nuevo = '<script' + a[1] + '>' + guardado(a[2]) + '</script>'; }
      if (externa) { piezas.push({ cuerpo: acum + resto.slice(ult, m.index), arch: doc.name, origen: origen(ini) }, { cuerpo: externa.cuerpo, arch: externa.arch, origen: 1 }); ini = ult = m.index + tag.length; acum = ''; }
      else if (nuevo) { acum += resto.slice(ult, m.index) + nuevo; ult = m.index + tag.length; }
    }
    piezas.push({ cuerpo: acum + resto.slice(ult), arch: doc.name, origen: origen(ini) });
    return { ...ensamblar(piezas), modo: 'iframe', cfg };
  }
  if (x === 'css') return { ...ensamblar([{ cuerpo: DT + cabeza(cfg) + '<style>', arch: null }, { cuerpo: sinCierre(s, 'style'), arch: doc.name, origen: 1 }, { cuerpo: '</style><h1>Título</h1><p>Párrafo de ejemplo <a href="#">enlace</a></p><button>Botón</button>', arch: null }]), modo: 'iframe', cfg };
  if (x === 'js' || x === 'mjs') {
    if (!/\b(document|window|alert|confirm|prompt|location|localStorage|sessionStorage|navigator|requestAnimationFrame|addEventListener|getElementById|querySelector)\b/.test(s)) {   // sin interfaz: en un Web Worker (se puede matar de verdad)
      const arr = [fuente, ';\n(' + String(runtimeWorker) + ')(' + jsonSeguro({ archivos, msg: cfg.msg, base }) + ');\n'].join('\n'), desfase = nl(arr), src = arr + s;
      const c2 = { ...cfg, worker: { src, base: desfase } };
      return { ...ensamblar([{ cuerpo: DT + cabeza(c2) + '<body style="font:15px system-ui;padding:20px;color:#888">' + esc((o.msg || {}).hilo || 'Ejecutándose en un hilo aparte (se puede detener)') + '</body>', arch: null }]), mapa: [{ desde: 1, hasta: Infinity, arch: doc.name, origen: 1 }], modo: 'worker', cfg: c2 };
    }
    return { ...ensamblar([{ cuerpo: DT + cabeza(cfg) + '<script>', arch: null }, { cuerpo: sinCierre(guardado(s), 'script'), arch: doc.name, origen: 1 }, { cuerpo: '</script>', arch: null }]), modo: 'iframe', cfg };
  }
  if (x === 'ts') {
    const ts = { url: TYPESCRIPT_URL, codigo: s, nombre: doc.name }, arr = [fuenteCarga, fuente, ';\n(' + String(runtimeWorker) + ')(' + jsonSeguro({ archivos, msg: cfg.msg, base }) + ');\n(' + String(runtimeTypeScript) + ')(' + jsonSeguro({ ts, msg: cfg.msg }) + ');\n'].join('\n'), c2 = { ...cfg, ts, worker: { src: arr, base: 0 } };
    return { ...ensamblar([{ cuerpo: DT + cabeza(c2) + '<body style="font:15px system-ui;padding:20px;color:#888">' + esc((o.msg || {}).tsCargando || 'Cargando TypeScript…') + '</body>', arch: null }]), mapa: [{ desde: 1, hasta: Infinity, arch: doc.name, origen: 1 }], modo: 'worker', cfg: c2 };
  }
  if (x === 'php') {
    const arch = {}; let total = 0;
    for (const [n, tx] of Object.entries(proyecto)) if (total + tx.length <= MAX_ARCHIVOS_BYTES) { arch[n] = tx; total += tx.length; }
    const php = { universal: PHP_UNIVERSAL_URL, web: PHP_WEB_URL, version: PHP_VERSION, nombre: doc.name, codigo: s }, src = `${fuenteCarga};\nimport { PHP } from ${JSON.stringify(PHP_UNIVERSAL_URL)};\nimport { loadWebRuntime } from ${JSON.stringify(PHP_WEB_URL)};\n(${String(runtimePhp)})(${jsonSeguro({ archivos: arch, php, msg: cfg.msg })});\n`;
    const c2 = { ...cfg, php, worker: { src, base: 0, type: 'module' } };
    return { ...ensamblar([{ cuerpo: DT + cabeza(c2) + '<body style="font:15px system-ui;padding:20px;color:#888">' + esc((o.msg || {}).phpCargando || 'Cargando PHP WebAssembly…') + '</body>', arch: null }]), mapa: [{ desde: 1, hasta: Infinity, arch: doc.name, origen: 1 }], modo: 'worker', cfg: c2 };
  }
  if (['c', 'cpp', 'cc', 'cxx'].includes(x)) {
    const arch = {}; let total = 0;
    for (const [n, tx] of Object.entries(proyecto)) if (n !== doc.name && total + tx.length <= MAX_ARCHIVOS_BYTES) { arch[n] = tx; total += tx.length; }
    const cpp = { compilador: BROWSERCC_URL, wasi: WASI_SHIM_URL, tipo: x === 'c' ? 'c' : 'cpp', nombre: doc.name, codigo: s, stdin: String(o.stdin || '') }, src = `${fuenteCarga};\nimport { compile } from ${JSON.stringify(BROWSERCC_URL)};\nimport { WASI, File, OpenFile, ConsoleStdout } from ${JSON.stringify(WASI_SHIM_URL)};\n(${String(runtimeCpp)})(${jsonSeguro({ archivos: arch, cpp, msg: cfg.msg })});\n`;
    const c2 = { ...cfg, cpp, worker: { src, base: 0, type: 'module' } };
    return { ...ensamblar([{ cuerpo: DT + cabeza(c2) + '<body style="font:15px system-ui;padding:20px;color:#888">' + esc((o.msg || {}).cppCargando || 'Cargando el compilador C/C++…') + '</body>', arch: null }]), mapa: [{ desde: 1, hasta: Infinity, arch: doc.name, origen: 1 }], modo: 'worker', cfg: c2 };
  }
  if (x === 'py') {   // Python (Pyodide) en un Web Worker dentro del iframe; los archivos del proyecto se escriben en su sistema de archivos
    const arch = {}; let tp = 0; for (const [n, tx] of Object.entries(proyecto)) if (tp + tx.length <= MAX_ARCHIVOS_BYTES) { arch[base && n.startsWith(base) ? n.slice(base.length) : n] = tx; tp += tx.length; }   // dentro de la carpeta del proyecto, las rutas son relativas a ella (como en tu ordenador)
    const py = { url: pyUrl, base, nombre: doc.name, codigo: s, stdin: String(o.stdin || '') }, src = fuentePy + ';\n(' + String(runtimePython) + ')(' + jsonSeguro({ archivos: arch, msg: cfg.msg, py }) + ');\n', c2 = { ...cfg, py, worker: { src, base: 0 } };
    return { ...ensamblar([{ cuerpo: DT + cabeza(c2) + '<body style="font:15px system-ui;padding:20px;color:#888">' + esc((o.msg || {}).pyCargando || 'Cargando Python…') + '</body>', arch: null }]), mapa: [{ desde: 1, hasta: Infinity, arch: doc.name, origen: 1 }], modo: 'worker', cfg: c2 };
  }
  if (x === 'sql') {   // SQLite (sql.js) en un Web Worker; la base la aporta la pantalla principal (nueva o la del proyecto)
    const arch = {}; let ts = 0; for (const [n, tx] of Object.entries(proyecto)) if (ts + tx.length <= MAX_ARCHIVOS_BYTES) { arch[n] = tx; ts += tx.length; }
    const sql = { url: sqlUrl, base, nombre: doc.name, codigo: s }, src = fuenteSql + ';\n(' + String(runtimeSql) + ')(' + jsonSeguro({ archivos: arch, msg: cfg.msg, sql }) + ');\n', c2 = { ...cfg, sql, worker: { src, base: 0 } };
    return { ...ensamblar([{ cuerpo: DT + cabeza(c2) + '<body style="font:15px system-ui;padding:20px;color:#888">' + esc((o.msg || {}).sqlCargando || 'Cargando SQLite…') + '</body>', arch: null }]), mapa: [{ desde: 1, hasta: Infinity, arch: doc.name, origen: 1 }], modo: 'worker', cfg: c2 };
  }
  if (x === 'md') return { ...ensamblar([{ cuerpo: DT + cabeza(cfg) + '<body style="font:16px/1.6 system-ui;padding:16px">' + md(s), arch: null }]), modo: 'iframe', cfg };
  if (x === 'json' || x === 'txt' || x === 'xml') return { ...ensamblar([{ cuerpo: DT + cabeza(cfg) + '<pre style="font:13px monospace;white-space:pre-wrap">' + esc(s) + '</pre>', arch: null }]), modo: 'iframe', cfg };
  if (x === 'svg') return { ...ensamblar([{ cuerpo: DT + cabeza(cfg) + '<body style="margin:0;display:grid;place-items:center;min-height:100vh"><img alt="" style="max-width:100%;max-height:100vh" src="data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(s))) + '">', arch: null }]), modo: 'iframe', cfg };
  return null;
}
