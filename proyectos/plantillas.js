/**
 * proyectos/plantillas.js — PLANTILLAS DE PROYECTO Y RECOMENDACIÓN (librería de funciones puras; no es un módulo de la app)
 * Un PROYECTO es una carpeta de primer nivel (mi-web/…) con un archivo de datos «.nodustudio.json» (nombre, modo, tipo, principal…): como es un archivo más,
 * viaja con la sincronización, con el ZIP y con la importación. Tres modos y cuatro tipos:
 *   simple       un solo archivo, sin base de datos
 *   estandar     archivos mínimos separados y una base (datos.json / datos.csv / esquema.sql) inicial
 *   profesional  carpetas, módulos, varios formatos y una base de datos completa (esquema, índices, datos, vistas, consultas) + README
 *   web (HTML+CSS+JS) · python · sql · js (consola)
 * plan(tipo, modo, nombre) -> { archivos:[{ruta,texto}], principal }      recomendar(descripcion) -> { modo, tipo, señales:[…], puntos }   (por reglas, sin IA ni servidor)
 * Las plantillas están en español (son material de aprendizaje). Cada web enlaza solo archivos que existen en el plan (una prueba lo comprueba).
 */
export const MODOS = ['simple', 'estandar', 'profesional'], TIPOS = ['web', 'python', 'sql', 'js'], META = '.nodustudio.json';
export const slug = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '') || 'proyecto';
const h = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), lit = s => JSON.stringify(String(s).replace(/[\r\n]+/g, ' ')), una = s => String(s).replace(/[\r\n]+/g, ' ');
const head = (n, css, js) => `<!DOCTYPE html>\n<html lang="es">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>${h(n)}</title>\n${css}</head>\n<body>\n`;
const ESTILO = 'body { font-family: system-ui, sans-serif; max-width: 640px; margin: 40px auto; padding: 0 16px; line-height: 1.5; }\nbutton { padding: 10px 16px; font-size: 16px; }\nnav a { margin-right: 12px; }\n';
const readme = (n, extra) => `# ${una(n)}\n\nProyecto creado con NoduStudio en modo profesional.\n\n## Estructura\n\n${extra}\n\n## Cómo ejecutarlo\n\nAbre el archivo principal y pulsa ejecutar (▶).\n`;
const SQL_ESQ = 'CREATE TABLE IF NOT EXISTS productos (\n  id INTEGER PRIMARY KEY,\n  nombre TEXT NOT NULL,\n  categoria TEXT,\n  precio REAL NOT NULL CHECK (precio >= 0)\n);\n\nCREATE TABLE IF NOT EXISTS ventas (\n  id INTEGER PRIMARY KEY,\n  producto_id INTEGER NOT NULL REFERENCES productos(id),\n  cantidad INTEGER NOT NULL CHECK (cantidad > 0),\n  fecha TEXT NOT NULL\n);\n';
const SQL_DAT = "INSERT OR IGNORE INTO productos (id, nombre, categoria, precio) VALUES\n  (1, 'Cuaderno', 'Papelería', 3.5), (2, 'Bolígrafo', 'Papelería', 1.2), (3, 'Mochila', 'Accesorios', 24.9);\nINSERT OR IGNORE INTO ventas (id, producto_id, cantidad, fecha) VALUES\n  (1, 1, 4, '2026-01-10'), (2, 2, 10, '2026-01-11'), (3, 3, 1, '2026-01-12'), (4, 1, 2, '2026-01-15');\n";
const SQL_CON = "SELECT p.nombre, sum(v.cantidad) AS unidades, round(sum(v.cantidad * p.precio), 2) AS importe\nFROM ventas v JOIN productos p ON p.id = v.producto_id\nGROUP BY p.id ORDER BY importe DESC;\n";
const SQL_PASOS = '-- Con «Base: del proyecto» activada, ejecuta en este orden: esquema.sql, datos.sql y este archivo.\n-- (Los dos primeros se pueden repetir sin problema: no duplican nada.)\n';
function web(n, modo) {
  if (modo === 'simple') return [{ ruta: 'index.html', texto: head(n, `  <style>\n${ESTILO.replace(/^/gm, '    ').replace(/ +$/gm, '')}  </style>\n`) + `  <h1>${h(n)}</h1>\n  <p>Has pulsado el botón <b id="veces">0</b> veces.</p>\n  <button id="boton">Pulsa aquí</button>\n  <script>\n    let veces = 0;\n    document.getElementById('boton').addEventListener('click', () => {\n      veces++;\n      document.getElementById('veces').textContent = veces;\n    });\n  </script>\n</body>\n</html>\n` }];
  const lista = r => `fetch('${r}')\n  .then(r => r.json())\n  .then(d => {\n    document.getElementById('titulo').textContent = d.titulo;\n    d.elementos.forEach(e => {\n      const li = document.createElement('li');\n      li.textContent = e;\n      document.getElementById('lista').appendChild(li);\n    });\n  });\n`;
  if (modo === 'estandar') return [
    { ruta: 'index.html', texto: head(n, '  <link rel="stylesheet" href="estilos.css">\n') + `  <h1 id="titulo">${h(n)}</h1>\n  <ul id="lista"></ul>\n  <script src="script.js"></script>\n</body>\n</html>\n` },
    { ruta: 'estilos.css', texto: ESTILO }, { ruta: 'script.js', texto: '// Carga los datos de datos.json y los muestra en la lista.\n' + lista('datos.json') },
    { ruta: 'datos.json', texto: JSON.stringify({ titulo: una(n), elementos: ['Uno', 'Dos', 'Tres'] }, null, 2) + '\n' }];
  return [
    { ruta: 'index.html', texto: head(n, '  <link rel="stylesheet" href="css/estilos.css">\n') + `  <nav><a href="index.html">Inicio</a><a href="paginas/acerca.html">Acerca de</a></nav>\n  <h1 id="titulo">${h(n)}</h1>\n  <ul id="lista"></ul>\n  <script src="js/utilidades.js"></script>\n  <script src="js/app.js"></script>\n</body>\n</html>\n` },
    { ruta: 'paginas/acerca.html', texto: head('Acerca de · ' + n, '  <link rel="stylesheet" href="../css/estilos.css">\n') + `  <nav><a href="../index.html">Inicio</a><a href="acerca.html">Acerca de</a></nav>\n  <h1>Acerca de ${h(n)}</h1>\n  <p>Describe aquí de qué trata el proyecto.</p>\n</body>\n</html>\n` },
    { ruta: 'css/estilos.css', texto: ESTILO }, { ruta: 'js/utilidades.js', texto: '// Funciones de ayuda compartidas por el resto de scripts.\nfunction porId(id) {\n  return document.getElementById(id);\n}\n\nfunction crear(etiqueta, texto) {\n  const el = document.createElement(etiqueta);\n  el.textContent = texto;\n  return el;\n}\n' },
    { ruta: 'js/app.js', texto: '// Lógica principal: carga los datos y pinta la lista (usa js/utilidades.js).\nfetch(\'datos/datos.json\')\n  .then(r => r.json())\n  .then(d => {\n    porId(\'titulo\').textContent = d.titulo;\n    d.elementos.forEach(e => porId(\'lista\').appendChild(crear(\'li\', e)));\n  });\n' },
    { ruta: 'datos/datos.json', texto: JSON.stringify({ titulo: una(n), elementos: ['Uno', 'Dos', 'Tres'] }, null, 2) + '\n' },
    { ruta: 'db/esquema.sql', texto: SQL_ESQ }, { ruta: 'db/datos.sql', texto: SQL_DAT }, { ruta: 'db/consultas.sql', texto: SQL_PASOS + SQL_CON },
    { ruta: 'docs/estructura.md', texto: '# Estructura\n\n- `index.html`: página de inicio\n- `paginas/`: resto de páginas\n- `css/`: estilos\n- `js/`: scripts (`utilidades.js` se carga antes que `app.js`)\n- `datos/`: datos en JSON\n- `db/`: base de datos (esquema, datos y consultas en SQL)\n' },
    { ruta: 'README.md', texto: readme(n, '- `index.html` y `paginas/`: las páginas\n- `css/`, `js/`: estilos y scripts\n- `datos/`: datos en JSON\n- `db/`: base de datos SQL\n- `docs/`: documentación') }];
}
function python(n, modo) {
  const doc = d => `"""${una(n).replace(/["\\]/g, ' ')}: ${d}"""\n`;
  if (modo === 'simple') return [{ ruta: 'main.py', texto: doc('tu primer programa en Python.') + `\nnombre = ${lit('mundo')}\nfor i in range(1, 4):\n    print(f"Hola, {nombre} ({i})")\n` }];
  const CSV = 'producto,importe\nlápiz,1.5\nlibro,12.5\ngoma,0.5\n';
  if (modo === 'estandar') return [
    { ruta: 'main.py', texto: doc('lee datos.csv y muestra un resumen.') + '\nimport csv\nfrom utilidades import resumen\n\nwith open("datos.csv", newline="", encoding="utf-8") as f:\n    filas = list(csv.DictReader(f))\n\nprint(f"{len(filas)} filas leídas")\nprint(resumen(filas, "importe"))\n' },
    { ruta: 'utilidades.py', texto: 'def resumen(filas, campo):\n    valores = [float(f[campo]) for f in filas]\n    return {"total": sum(valores), "media": round(sum(valores) / len(valores), 2)}\n' }, { ruta: 'datos.csv', texto: CSV }];
  return [
    { ruta: 'main.py', texto: doc('paquete, datos y una base de datos SQLite (módulo sqlite3 de Python).') + '\nimport sqlite3\nfrom app.modelos import Producto\nfrom app.utilidades import formatear_euros\n\n\ndef crear_base():\n    con = sqlite3.connect(":memory:")\n    for ruta in ("db/esquema.sql", "db/datos.sql"):\n        with open(ruta, encoding="utf-8") as f:\n            con.executescript(f.read())\n    return con\n\n\ncon = crear_base()\nfor fila in con.execute("SELECT id, nombre, precio FROM productos ORDER BY precio DESC"):\n    p = Producto(*fila)\n    print(p.nombre, formatear_euros(p.precio))\n' },
    { ruta: 'app/__init__.py', texto: '"""Paquete de la aplicación."""\n' }, { ruta: 'app/modelos.py', texto: 'from dataclasses import dataclass\n\n\n@dataclass\nclass Producto:\n    id: int\n    nombre: str\n    precio: float\n' },
    { ruta: 'app/utilidades.py', texto: 'def formatear_euros(valor):\n    return f"{valor:.2f} €"\n' }, { ruta: 'datos/ejemplo.csv', texto: CSV },
    { ruta: 'db/esquema.sql', texto: SQL_ESQ }, { ruta: 'db/datos.sql', texto: SQL_DAT },
    { ruta: 'README.md', texto: readme(n, '- `main.py`: programa principal\n- `app/`: paquete (modelos y utilidades)\n- `datos/`: archivos de datos\n- `db/`: esquema y datos SQL (los carga `main.py`)') }];
}
function sql(n, modo) {
  if (modo === 'simple') return [{ ruta: 'consulta.sql', texto: `-- ${una(n)}\n` + SQL_ESQ + '\n' + SQL_DAT + '\n' + SQL_CON }];
  if (modo === 'estandar') return [{ ruta: 'esquema.sql', texto: SQL_ESQ }, { ruta: 'datos.sql', texto: SQL_DAT }, { ruta: 'consultas.sql', texto: SQL_PASOS + SQL_CON }];
  return [{ ruta: 'db/esquema.sql', texto: SQL_ESQ }, { ruta: 'db/indices.sql', texto: 'CREATE INDEX IF NOT EXISTS idx_ventas_producto ON ventas (producto_id);\nCREATE INDEX IF NOT EXISTS idx_ventas_fecha ON ventas (fecha);\n' },
    { ruta: 'db/datos.sql', texto: SQL_DAT }, { ruta: 'db/vistas.sql', texto: 'CREATE VIEW IF NOT EXISTS resumen_ventas AS\n  SELECT p.nombre, sum(v.cantidad) AS unidades, round(sum(v.cantidad * p.precio), 2) AS importe\n  FROM ventas v JOIN productos p ON p.id = v.producto_id GROUP BY p.id;\n' },
    { ruta: 'db/consultas.sql', texto: '-- Orden: esquema.sql, indices.sql, datos.sql, vistas.sql y este archivo (con «Base: del proyecto»).\nSELECT * FROM resumen_ventas ORDER BY importe DESC;\n' + '\n' + SQL_CON },
    { ruta: 'README.md', texto: readme(n, '- `db/esquema.sql`: tablas\n- `db/indices.sql`: índices\n- `db/datos.sql`: datos de ejemplo\n- `db/vistas.sql`: vistas\n- `db/consultas.sql`: consultas (archivo principal)\n\nUsa «Base: del proyecto» y ejecuta los archivos en ese orden.') }];
}
function js(n, modo) {
  const c = `// ${una(n)}\n`;
  if (modo === 'simple') return [{ ruta: 'main.js', texto: c + 'const nombre = "mundo";\nfor (let i = 1; i <= 3; i++) {\n  console.log(`Hola, ${nombre} (${i})`);\n}\n' }];
  if (modo === 'estandar') return [{ ruta: 'main.js', texto: c + "fetch('datos.json')\n  .then(r => r.json())\n  .then(d => d.elementos.forEach(e => console.log(`${d.titulo}: ${e}`)));\n" }, { ruta: 'datos.json', texto: JSON.stringify({ titulo: una(n), elementos: ['Uno', 'Dos', 'Tres'] }, null, 2) + '\n' }];
  return [{ ruta: 'main.js', texto: c + "fetch('datos/datos.json')\n  .then(r => r.json())\n  .then(d => {\n    console.log(d.titulo);\n    console.table(d.elementos);\n  });\n" }, { ruta: 'datos/datos.json', texto: JSON.stringify({ titulo: una(n), elementos: ['Uno', 'Dos', 'Tres'] }, null, 2) + '\n' },
    { ruta: 'README.md', texto: readme(n, '- `main.js`: programa principal (se ejecuta en un hilo aparte)\n- `datos/`: datos en JSON') }];
}
const PRINCIPAL = { web: () => 'index.html', python: () => 'main.py', js: () => 'main.js', sql: m => (m === 'simple' ? 'consulta.sql' : m === 'estandar' ? 'consultas.sql' : 'db/consultas.sql') };
export function plan(tipo, modo, nombre) {
  if (!TIPOS.includes(tipo) || !MODOS.includes(modo)) throw new Error('tipo o modo desconocido'); const n = una(String(nombre || 'Mi proyecto').trim()) || 'Mi proyecto';
  return { archivos: { web, python, sql, js }[tipo](n, modo), principal: PRINCIPAL[tipo](modo) };
}
const COMPLEJO = [[/base de datos|\bbd\b|sql|tablas?/, 'base de datos'], [/usuarios?|login|registr|cuentas?|perfil/, 'usuarios'], [/varias p[aá]ginas|multip[aá]gina|navegaci[oó]n|men[uú]\b/, 'varias páginas'], [/\bapi\b|servidor|backend/, 'servidor o API'],
  [/panel|admin|dashboard/, 'panel de administración'], [/pagos?|carrito|tienda|inventario|reservas?|pedidos?/, 'tienda o gestión'], [/m[oó]dulos?|arquitectura|escalable|equipo|paquetes?/, 'módulos']];
const SIMPLE = /calculadora|contador|cron[oó]metro|sencill|prueba|ejemplo|practicar|tarea de clase|ejercicio|peque[ñn]o|simple|r[aá]pid/;
/** Recomienda modo y tipo a partir de la descripción (por reglas). puntos <= 0 simple · 1–2 estándar · >= 3 profesional. */
export function recomendar(descripcion) {
  const d = String(descripcion || '').toLowerCase(), señales = []; let puntos = 0;
  for (const [re, nombre] of COMPLEJO) if (re.test(d)) { señales.push(nombre); puntos++; }
  if (d.length > 140) { señales.push('descripción detallada'); puntos++; }
  if (SIMPLE.test(d)) { señales.push('idea pequeña o sencilla'); puntos--; }
  const web = /web|p[aá]gina|sitio|landing|portafolio|portfolio|html|tienda|blog/.test(d), bd = /consultas?|sql|tablas?|base de datos/.test(d), py = /python|script|analizar|automatiz|csv|estad[ií]stic|\bbot\b|an[aá]lisis/.test(d);
  const tipo = web ? 'web' : py ? 'python' : bd ? 'sql' : /javascript|algoritmo|consola/.test(d) ? 'js' : 'web';
  return { modo: puntos <= 0 ? 'simple' : puntos <= 2 ? 'estandar' : 'profesional', tipo, señales, puntos };
}
/** Lee el archivo «.nodustudio.json»; null si no es válido. */
export function leerMeta(texto) { try { const m = JSON.parse(texto); return m && typeof m.nombre === 'string' && MODOS.includes(m.modo) && TIPOS.includes(m.tipo) ? m : null; } catch (e) { return null; } }
