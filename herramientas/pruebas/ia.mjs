import { PROVEEDORES, CONECTORES, crearPeticion, crearPeticionImagen, consultarImagen, extraerTexto, consultarProveedor } from '../../ia/asistente.js';
import asistenteMod from '../../ia/asistente.js';

let ok = 0;
const T = (cond, msg) => { if (!cond) { console.error('FALLA:', msg); process.exitCode = 1; } else ok++; };
const clave = 'user-key-example';
T(CONECTORES.length >= 30 && new Set(CONECTORES.map(item => item.id)).size === CONECTORES.length, 'catálogo: contiene al menos 30 conectores con identificadores únicos');
const respuesta = {
  openai: { output: [{ content: [{ type: 'output_text', text: 'OpenAI OK' }] }] },
  anthropic: { content: [{ type: 'text', text: 'Claude OK' }] },
  gemini: { candidates: [{ content: { parts: [{ text: 'Gemini OK' }] } }] }
};

for (const [id, provider] of Object.entries(PROVEEDORES)) {
  const req = crearPeticion({ proveedor: id, clave, modelo: provider.modelo, mensaje: 'Ayúdame' });
  const body = JSON.parse(req.options.body);
  T(req.options.method === 'POST' && req.url.startsWith('https://'), `${id}: usa HTTPS y POST`);
  T(!req.url.includes(clave) && !req.options.body.includes(clave), `${id}: no filtra la clave en URL ni cuerpo`);
  T(extraerTexto(id, respuesta[id]).includes('OK'), `${id}: extrae el texto`);
}

const openai = crearPeticion({ proveedor: 'openai', clave, modelo: 'gpt-test', mensaje: 'Q', contexto: { nombre: 'app.js', texto: 'const x = 1;' } });
T(openai.options.headers.Authorization === `Bearer ${clave}` && JSON.parse(openai.options.body).input.includes('app.js'), 'OpenAI: autorización en header y contexto incluido como JSON');
const anthropic = crearPeticion({ proveedor: 'anthropic', clave, modelo: 'claude-test', mensaje: 'Q' });
T(anthropic.options.headers['x-api-key'] === clave && anthropic.options.headers['anthropic-dangerous-direct-browser-access'] === 'true', 'Anthropic: cabecera API y acceso directo explícito');
const gemini = crearPeticion({ proveedor: 'gemini', clave, modelo: 'gemini/test', mensaje: 'Q' });
T(gemini.options.headers['x-goog-api-key'] === clave && !gemini.url.includes(clave) && gemini.url.includes('gemini%2Ftest'), 'Gemini: clave en header y modelo codificado');
const historial = [{ role: 'user', texto: 'Primera pregunta' }, { role: 'assistant', texto: 'Primera respuesta' }];
const histOpenAI = JSON.parse(crearPeticion({ proveedor: 'openai', clave, modelo: 'gpt-test', mensaje: 'Seguimiento', historial }).options.body);
const histClaude = JSON.parse(crearPeticion({ proveedor: 'anthropic', clave, modelo: 'claude-test', mensaje: 'Seguimiento', historial }).options.body);
const histGemini = JSON.parse(crearPeticion({ proveedor: 'gemini', clave, modelo: 'gemini-test', mensaje: 'Seguimiento', historial }).options.body);
T(histOpenAI.input.includes('Primera pregunta') && histOpenAI.input.includes('Primera respuesta') && histOpenAI.input.includes('Seguimiento'), 'OpenAI: incluye el historial de chat');
T(histClaude.messages.map(x => x.role).join() === 'user,assistant,user', 'Anthropic: conserva roles e historial conversacional');
T(histGemini.contents.map(x => x.role).join() === 'user,model,user', 'Gemini: traduce el rol assistant a model en el historial');
const contextoLargo = crearPeticion({ proveedor: 'openai', clave, modelo: 'gpt-test', mensaje: 'Q', contexto: { nombre: 'large.js', texto: 'a'.repeat(40_000) + 'TRUNCATED' } });
T(JSON.parse(contextoLargo.options.body).input.includes('a'.repeat(40_000)) && !JSON.parse(contextoLargo.options.body).input.includes('TRUNCATED'), 'limita el archivo adjunto a 40 000 caracteres');
let bad = false;
try { crearPeticion({ proveedor: 'unknown', clave, modelo: 'x', mensaje: 'q' }); } catch { bad = true; }
T(bad, 'rechaza proveedor desconocido');
bad = false;
try { crearPeticion({ proveedor: 'openai', clave: '', modelo: 'x', mensaje: 'q' }); } catch { bad = true; }
T(bad, 'requiere clave');
bad = false;
try { extraerTexto('openai', { error: { message: 'invalid key' } }); } catch (e) { bad = e.message === 'invalid key'; }
T(bad, 'propaga errores del proveedor');

for (const id of Object.keys(PROVEEDORES)) {
  let llamada;
  const salida = await consultarProveedor({ proveedor: id, clave, modelo: PROVEEDORES[id].modelo, mensaje: 'Q' }, async (url, options) => {
    llamada = { url, options };
    return { ok: true, status: 200, json: async () => respuesta[id] };
  });
  T(salida.endsWith('OK') && llamada.options.method === 'POST', `${id}: completa la petición API`);
}
bad = false;
try {
  await consultarProveedor({ proveedor: 'openai', clave, modelo: 'x', mensaje: 'Q' }, async () => ({ ok: false, status: 401, json: async () => ({ error: { message: 'Clave no válida' } }) }));
} catch (e) { bad = e.message === 'Clave no válida'; }
T(bad, 'muestra el error HTTP comunicado por el proveedor');
bad = false;
try { await consultarProveedor({ proveedor: 'openai', clave, modelo: 'x', mensaje: 'Q' }, async () => { throw new TypeError('network'); }); }
catch (e) { bad = /bloqueó la conexión/.test(e.message); }
T(bad, 'explica posibles bloqueos de red o CORS');

const imageRequest = crearPeticionImagen({ clave, mensaje: 'Un paisaje', size: '1536x1024' });
T(imageRequest.url === 'https://api.openai.com/v1/images/generations' && imageRequest.options.headers.Authorization === `Bearer ${clave}` && JSON.parse(imageRequest.options.body).size === '1536x1024', 'imágenes: llama a OpenAI Images con la clave en header y formato elegido');
const cancelacionImagen = new AbortController(), peticionCancelada = crearPeticionImagen({ clave, mensaje: 'Un paisaje', signal: cancelacionImagen.signal });
T(peticionCancelada.options.signal === cancelacionImagen.signal, 'imágenes: respeta la señal para cancelar peticiones');
bad = false;
try { crearPeticionImagen({ clave: '', mensaje: 'Un paisaje' }); } catch { bad = true; }
T(bad, 'imágenes: exige clave API');
bad = false;
try { crearPeticionImagen({ clave, mensaje: 'Un paisaje', size: '4k' }); } catch { bad = true; }
T(bad, 'imágenes: valida formatos compatibles');
const generatedImage = await consultarImagen({ clave, mensaje: 'Un paisaje' }, async () => ({
  ok: true, status: 200, json: async () => ({ data: [{ b64_json: 'iVBORw0KGgo=' }] })
}));
T(generatedImage === 'data:image/png;base64,iVBORw0KGgo=', 'imágenes: valida y convierte la respuesta base64 a PNG local');
bad = false;
try {
  await consultarImagen({ clave, mensaje: 'Un paisaje' }, async () => ({ ok: true, status: 200, json: async () => ({ data: [{ b64_json: '<script>' }] }) }));
} catch (error) { bad = /PNG válida/.test(error.message); }
T(bad, 'imágenes: rechaza una respuesta que no sea base64');
const apiIA = await asistenteMod.init({ use: () => ({ localOnly: async () => {} }), has: () => false });
const connectorRoot = { innerHTML: '', querySelector() { return null; }, addEventListener(_type, handler) { this.handler = handler; }, removeEventListener() {} };
asistenteMod.routes.conectores(connectorRoot, {}, { use: () => apiIA });
T((connectorRoot.innerHTML.match(/class="connector-card"/g) || []).length === CONECTORES.length &&
  connectorRoot.innerHTML.includes('OAuth') && connectorRoot.innerHTML.includes('no conecta ni autentica cuentas') &&
  connectorRoot.innerHTML.includes('connector-categories') && connectorRoot.innerHTML.includes('data-connector-target') &&
  connectorRoot.innerHTML.includes('rel="noopener noreferrer"'), 'conectores: ruta muestra las fichas, categorías y límites de autenticación');

console.log(`ia.mjs: ${ok} comprobaciones OK`);
