# NoduStudio Suite Launcher — cómo ejecutar y cómo está organizado

NoduStudio Suite Launcher integra el IDE completo dentro de una aplicación: acceso → tarjetas de productos → NoduStudio IDE, NoduStudio Graphics y NoduStudio AI. El IDE mantiene sus propias funciones y rutas; Graphics ofrece edición visual por capas y diseño web; AI conecta modelos con BYOK. Graphics y AI conservan ajustes por producto y se conectan con otras áreas solo cuando corresponde. El Launcher centraliza notificaciones, idioma y tema; el foro y la biblioteca se comparten entre productos. Labs y Sound siguen como próximos productos. El inicio de sesión Firebase existente se usa desde el acceso central.

La versión pública anterior del IDE permanece en [NoduStudio Web](https://srshadowmaw.github.io/NoduStudio-web/); esta fuente integra el IDE y el Launcher.

**Versión del Launcher: 1.0.6 Beta.** El Launcher tiene versionado independiente del IDE y reúne las notificaciones del servicio Social y de los módulos que publiquen avisos. Incluye un centro de más de 30 conectores con portales oficiales y requisitos documentados; el catálogo no autentica ni conecta cuentas por sí mismo. Google Drive es la primera conexión con OAuth real y se autoriza solo tras una acción explícita; el acceso normal con Google no pide permisos de Drive. Abre **Versiones y novedades** desde su cabecera para consultar los cambios, correcciones, incidencias conocidas y trabajo en curso de cada producto. Los productos que aún están en preparación no muestran una versión ni notas inventadas. Los selectores de idioma y tema usan iconos SVG compartidos desde el acceso y el Launcher.

### Novedades del Launcher 1.0.6
- El editor Fabric.js de Graphics permite deshacer y rehacer hasta 30 cambios, mediante botones o `Ctrl/Cmd+Z`, `Ctrl/Cmd+Y` y `Ctrl/Cmd+Shift+Z`.

### Novedades del Launcher 1.0.5
- Graphics incorpora un modo de edición avanzada local con Fabric.js 7.4.0 (paquete de navegador MIT): texto, formas, dibujo libre, imágenes, selección, transformación, guardado independiente y exportación/importación como capa.
- Photopea se integra como editor web opcional. Solo se carga al abrir su modo; al elegir una imagen se transfiere al servicio externo y se puede devolver el resultado como capa PNG. Requiere conexión a Internet.

### Novedades del Launcher 1.0.4
- Google Drive se autoriza a demanda mediante el proveedor Google de Firebase Auth y el permiso mínimo `drive.file`; Graphics permite subir una exportación PNG. El token vive solo en memoria y caduca en esta pestaña; no se implementan sincronización ni lectura/listado de Drive.
- Graphics añade degradados lineales con color final persistente y exportación JPEG/WebP además de PNG/SVG/ZIP. JPEG usa fondo blanco; SVG conserva las capas rasterizadas.
- Para habilitar Drive, activa Google Drive API en el proyecto Google Cloud vinculado a Firebase y autoriza el dominio de la app en Firebase Authentication y OAuth. La autorización puede requerir que la cuenta reconsienta; en la PWA instalada de iOS debe abrirse la app en el navegador.

**Versión del IDE: 1.1.6 Beta.** Incorpora un planificador con hoja de ruta, changelog, timeline que también muestra los plazos existentes, documentación/notas locales y creador de presentaciones tipo pitch. Las notas exportan a Markdown y las presentaciones se imprimen desde el navegador para guardarlas como PDF. Los datos del planificador permanecen en el dispositivo y no se sincronizan con Firestore.

**Versión de Graphics: 0.7.0 Alpha.** Incluye edición por capas, selección y movimiento de píxeles, opacidad, tipografías, formas rellenas, modos de fusión, filtros, zoom y ajustes propios. Las imágenes PNG generadas en NoduStudio AI se pueden abrir como capas editables. La biblioteca contiene ejemplos visuales importables; el editor web incluye HTML/CSS, vista previa aislada y Tailwind CSS opcional. Se puede importar/exportar PNG, JPEG, WebP, SVG y proyectos ZIP; también guardar exportaciones PNG nuevas en Google Drive después de autorizarlo expresamente. Los degradados lineales tienen color final configurable. El modo Fabric.js ofrece edición de objetos local y conserva su documento separado del lienzo por capas; puede añadir su imagen final como una capa. El modo Photopea envía la imagen elegida al editor externo y vuelve a Graphics como capa PNG. Las creaciones se guardan en proyectos del IDE mediante `engine/apis/graphics.js`. La exportación SVG conserva las capas como imágenes rasterizadas; no se importan archivos PSD en el editor integrado. `Ctrl/Cmd+Z` deshace y `Ctrl/Cmd+Y` rehace las acciones recientes.

**Versión de NoduStudio AI: 0.2.0 Alpha.** BYOK conecta directamente con OpenAI, Anthropic (Claude) o Google (Gemini); el proveedor y el modelo se configuran por producto. La clave se mantiene en memoria de la pestaña. La generación de imágenes usa OpenAI Images y la clave de OpenAI; las imágenes se guardan como PNG en el catálogo local por módulo y el catálogo global, y se pueden abrir en Graphics como una nueva capa. Los catálogos reúnen las creaciones del IDE, Graphics y AI de este dispositivo. Las consultas completadas se guardan localmente en el historial y el catálogo; cada petición puede incluir contexto del IDE o Graphics solo tras elegir ese módulo. Una respuesta del catálogo solo se convierte en archivo del IDE mediante una acción explícita.

**Conectores y capacidades:** el Launcher enlaza a más de 30 servicios de código, diseño, comunicación, productividad, nube, datos, pagos, publicación, audio e IA. Las fichas dirigen a documentación y portales oficiales e indican si requieren OAuth, tokens o backend. Esta versión estática no autentica servicios ni guarda credenciales externas; no se deben introducir tokens en la app.

### Novedades de 1.1.3 Beta
- **Inicio renovado como panel de trabajo:** continuar con el archivo abierto más reciente, crear o importar proyectos y acceder a Mis proyectos. Se excluye `.nodustudio.json` de la lista de archivos recientes.
- **Acceso rediseñado y adaptable** para móvil y escritorio. Se mantienen los flujos existentes de Google, correo, registro, recuperación de contraseña y modo sin cuenta.
- **Preferencias respetadas:** temas, modo Simple, Zen y movimiento reducido.
- **Novedades de versión:** el IDE mantiene su panel en Inicio y el Launcher muestra las fichas de cada producto en `#/novedades`. La versión del IDE está en `main.js` (`VERSION`) y sus notas en `interfaz/ui.js` (`TABLERO_VERSION`); la versión y notas del Launcher están en `lanzador.js` (`LAUNCHER_VERSION` y `LAUNCHER_CHANGES`).
- **Verificación de esta entrega:** pruebas de base, IDE, ejecución, SQL y creador (294 comprobaciones); auditoría de 7 idiomas y 20 módulos activos, sin errores ni avisos.

### Novedades de 1.1.4 Beta
La app incorpora transiciones breves al cambiar de sección y entre las vistas del acceso, y mantiene el correo al alternar entrar/crear cuenta. La preparación tras el login ahora es propia de Suite, dura **1,4 segundos** y no carga ni simula la preparación del IDE; el modo sin cuenta entra directamente. Se respeta el ajuste de movimiento reducido y `prefers-reduced-motion`.

### Novedades de 1.1.5 Beta
El asistente de IA permite conectar las API de OpenAI, Anthropic (Claude) y Google (Gemini) con una clave elegida por el usuario. La clave y la conversación reciente viven en memoria de la pestaña; el historial de consultas y el catálogo se guardan localmente en este dispositivo. Las peticiones se envían directamente al proveedor y nunca a Firebase/Firestore. El código del IDE o Graphics solo se comparte cuando se selecciona explícitamente el módulo para una consulta. El código de la app puede acceder a la clave mientras esté activa, así que se recomienda restringirla y revocarla si se expone. La API se factura por separado de las suscripciones web y a la cuenta del usuario; el acceso directo desde navegador también depende de las políticas CORS del proveedor.

## 1. Ejecutar la app (IMPORTANTE)
La app usa módulos de JavaScript (`import`). **Los navegadores no los cargan con doble clic (`file://`)**: la pantalla se queda en
"Cargando…" o muestra "La app no ha arrancado". Hay que servirla por HTTP:
- **Versión publicada anterior del IDE:** https://srshadowmaw.github.io/NoduStudio-web/ (no incluye el Launcher).
- **En local:** dentro de la carpeta ejecuta `python3 -m http.server 8000` (o `npx serve`) y abre http://localhost:8000
- **Alojamiento alternativo:** Netlify también puede servir la app; despliega los archivos estáticos y configura Firebase para autorizar el dominio correspondiente.
- **Dentro de otro editor con vista previa (srcdoc/iframe):** tampoco funciona: los archivos relativos no se encuentran.

## 2. Si algo falla
1. Abre la consola del navegador (F12). El arranque explica el problema en pantalla y en la consola.
2. Desde la consola puedes inspeccionar la app: `__app.use('datos').status()`, `__app.use('idiomas').faltan()` (textos sin traducir), `__app.routes`.
3. Antes de subir cambios: `node herramientas/auditar.mjs` revisa imports, módulos, dependencias, variables CSS, sw.js y traducciones.

## 3. Estructura (25 módulos activos y la librería ZIP)
- Raíz: `index.html` · `styles.css` · `main.js` (arranque, rutas, bus) · `lanzador.js` (Launcher y tarjetas) · `sw.js` (sin conexión) · `manifest.json` · `_redirects` · `_headers`
- `plataforma/` datos (local + nube) · notificaciones (panel global y avisos de módulos) · zip (crear y leer ZIP, sin dependencias)
- `cuenta/` cuenta (acceso y perfil) · legal (privacidad, términos, cookies, FAQ)
- `ia/` asistente BYOK para APIs de OpenAI, Claude y Gemini; claves solo en memoria
- `interfaz/` ui (navegación, menús, diálogos) · temas · idiomas (+ `i18n/` 7 idiomas) · movil
- `editor/` ide · lenguajes · insertar · minimapa (librería)     `graphics/` editor visual, Fabric.js local, Photopea web y editor web     `engine/` registro de APIs separadas por producto (`apis/graphics.js`)
- `ejecucion/` ejecutar     `proyectos/` archivos · versiones · plazos · planificador local
- `comunidad/` muro-foro     `biblioteca/` recursos (+ `datos/ejemplos.js`)     `negocio/` admin-moderacion (panel de administradores)     `ayuda/` comentarios (comentarios y reportes de problemas)
- `servidor/` reglas e índices de Firestore (se publican en Firebase, no en Netlify)
- `herramientas/` auditar.mjs · firestore-falso.js · pruebas/ (ver su LEEME)
- `MODULES` en `main.js` = lo que se carga. `PROXIMOS` = planificado (fase 2: equipo, publicar, chat, marketplace, IA, pagos…).

### Graphics, Engine y notificaciones
- En Graphics, la vista **Diseño gráfico** edita imágenes en capas; **Diseño web** ofrece HTML/CSS en vivo. Tailwind se carga desde CDN solo si se activa y requiere conexión. La vista previa usa un `iframe sandbox` sin acceso al origen de la app.
- **Exportar proyecto ZIP** empaqueta las capas PNG y el espacio web; **Importar archivo ZIP** restaura ese formato con límites de tamaño y validación de rutas e imágenes. PNG/SVG siguen disponibles como exportaciones planas.
- Los recursos SVG y las páginas web se guardan en el proyecto activo. `engine/engine.js` registra `graphics` de forma independiente; los futuros productos pueden añadir APIs sin mezclar su lógica con Graphics.
- Un módulo puede publicar una notificación local compartida mediante `app.bus.emit('notif:publish', { modulo, texto, ruta })`; el Launcher agrega esos avisos y las notificaciones existentes de Social.
- El foro y la biblioteca de ejemplos son los módulos compartidos `muroforo` y `recursos`, enlazados desde Graphics; no se duplican ni crean comunidades separadas por producto.

## 4. Añadir un módulo
1. Crear el archivo con `export default { name, deps, init(app){ return api }, routes:{ ruta(el,ctx,app){} } }`.
2. Mover su línea de `PROXIMOS` a `MODULES` en `main.js` y añadir su ruta a `ARCHIVOS` en `sw.js` (y subir `V`).
3. Textos nuevos: escribirlos en español dentro de `t('...')` y añadirlos a `interfaz/i18n/*.js`.
4. Ejecutar `node herramientas/auditar.mjs`.

## 5. Pasos pendientes en Firebase / alojamiento
- Firebase > Authentication: activar Google y Correo/contraseña; para el alojamiento oficial, añadir `srshadowmaw.github.io` en "Dominios autorizados". Si se usa otro alojamiento, añadir también su dominio.
- Firestore: reglas de `servidor/firestore.rules` (cuando exista esa carpeta).
- **Login con Google en iPhone con la app instalada:** requiere `authDomain` propio. Pasos: (1) en `plataforma/datos.js` cambiar `authDomain` por tu dominio de Netlify;
  (2) añadir esa URL como URI de redirección autorizada en Google Cloud (credenciales OAuth del proyecto); (3) mantener `_redirects`. Hasta entonces, no tocar.

## 6. Antes de publicar (lista)
1. `cuenta/legal.js`: rellena el objeto `LEGAL` (responsable, correo, país, edad mínima) y pide que un abogado revise los textos.
2. Firebase: activa Google y Correo/contraseña, añade tu dominio de Netlify, pega `servidor/firestore.rules` y crea los 2 índices (ver `servidor/LEEME.md`). Para ver el panel de Moderación, hazte administrador con `servidor/set-admin.js`.
3. Iconos: `assets/iconos/` son provisionales; cámbialos por los tuyos (mismos nombres y tamaños).
4. Ejecuta las pruebas: `node herramientas/auditar.mjs` y el resto de `herramientas/pruebas/LEEME.md`.
5. Para publicar el Launcher, despliega este repositorio con el workflow de GitHub Pages. Si Pages aún no está activado, selecciónalo en **Settings → Pages → GitHub Actions**. Configura el dominio de publicación en Firebase Authentication. Después prueba el sitio en móvil y escritorio; en iPhone, también instalado con Compartir → Añadir a pantalla de inicio.

## 7. Importar, exportar y carpetas
- Los nombres de archivo pueden llevar carpetas (`css/estilos.css`); la vista previa respeta los enlaces relativos.
- **Mis proyectos:** botones Importar (archivos de texto o un ZIP; también se pueden soltar encima) y Exportar todo (ZIP). En el editor: menú ⋯ → Importar archivos… / Exportar este archivo. En el Perfil: Copia de seguridad (ZIP).
- Al importar un ZIP se quita la carpeta raíz si todo viene dentro de una, no se pisa nada (se añade «(2)») y se informa de lo que se omite: binarios (imágenes…), archivos de más de 2 MB y rutas peligrosas.
- En iPhone el ZIP se entrega con la hoja de compartir del sistema (Guardar en Archivos); en el resto, descarga normal.

## 8. Minimapa y colores del código
- **Minimapa:** el código en pequeño a la derecha del editor, con los mismos colores del resaltado; tocar o arrastrar sobre él desplaza el editor. Se activa en Ajustes > Editor o en el menú ⋯ del editor. Por defecto solo está activo en pantallas anchas (≥ 900 px).
- **Colores del código:** en Ajustes > Editor eliges el color de palabras clave, textos, números, comentarios y signos (se aplican por encima del tema), con vista previa. Avisa si algún color tiene poco contraste con el fondo (< 3:1). Con los temas de daltonismo y alto contraste, cambiarlos hace perder esa ayuda y la pantalla lo recuerda.

## 9. Temas, nombre y personalización
- **Nombre de la app:** `APP` en `main.js` (NoduStudio Suite Launcher). `index.html` y `manifest.json` no pueden leer ese archivo, así que hay que cambiarlos a mano también; la prueba `iconos.mjs` avisa si dejan de coincidir. Para cambiar el nombre bajo el icono hay que volver a añadir la app a la pantalla de inicio.
- **Temas de serie:** Automático, Oscuro, Claro, **Consola** (verde fosforito sobre negro y letra de terminal en toda la interfaz), **Dracula** (paleta oficial), Lectura, dos de daltonismo, Alto contraste y **Personalizado** (fondo, texto y acento a tu gusto).
- **Personalización** (Ajustes, sobre cualquier tema): fuente del código (5) y de la interfaz (3), todas del sistema (no se descargan); **tamaño del texto del código** (12–24 px, para todos por accesibilidad); **imagen de fondo** propia con velo y editor translúcido para que se lea (se reduce a 1600 px y se guarda solo en el dispositivo; no se sube a ningún sitio); y los colores del resaltado.
- **Premium más adelante:** fuentes, imagen, colores y tema Personalizado ya pasan por `puedePers()` en `interfaz/temas.js`; mientras no exista el módulo de planes, son para todos.

## 10. Lenguajes, ventana al abrir el IDE y plazos
- **22 lenguajes con resaltado** (+ texto plano): HTML, CSS, JavaScript, TypeScript, JSON, Markdown, Python, SQL, PHP, Java, C, C++, C#, Go, Rust, Ruby, Kotlin, Swift, Shell, YAML, XML y Lua. Se pueden **ejecutar** HTML/CSS/JavaScript, TypeScript (`.ts`), Python, SQL, PHP y C/C++; el resto se colorea y edita. «Formatear» solo toca los que usan llaves o etiquetas (en Python, YAML… la sangría ya es parte del código). Para añadir uno: una entrada en `LENGUAJES` de `editor/lenguajes.js` y su prueba en `resaltado.mjs`.
- **Ventana «¿Qué vas a programar?»:** al tocar IDE (menú inferior o tarjeta de Inicio) sale la lista de lenguajes; al elegir uno se crea un archivo nuevo con su plantilla («Hola mundo») y se abre. También ofrece «Continuar donde lo dejaste». Se desactiva con «No volver a preguntar» y se reactiva en Ajustes > Editor.
- **Plazos de proyecto:** menú del avatar > Plazos de proyectos. Nombre, fecha límite y nota; cuenta atrás («Faltan N días», «Vence hoy», «Vencido hace N días»); marcar como terminado; «Añadir al calendario» descarga un .ics con aviso un día antes (así el calendario del móvil te avisa); el próximo plazo sale en Inicio. **Se guardan solo en este dispositivo** (aún no se sincronizan).
- **17 temas de serie:** Automático, Oscuro, Claro, Consola, Dracula, Monokai, Nord, Solarized oscuro y claro, Gruvbox, Tokyo Night, Ámbar, Lectura, 2 de daltonismo, Alto contraste y Personalizado. Una prueba comprueba el contraste de todos.

## Planificador (1.1.6 Beta)
- La hoja de ruta admite hitos con fecha, etiqueta, color y estado completado/reabierto.
- El changelog registra altas, mejoras y correcciones; el timeline ordena hitos junto a los plazos guardados en la sección clásica de Plazos.
- Documentación y notas se guardan en IndexedDB local y se pueden exportar como archivos Markdown.
- El creador organiza pitches en presentaciones y diapositivas; «Exportar a PDF» abre la impresión del navegador para usar «Guardar como PDF».
- Los registros se validan y limitan en el almacenamiento local. No se envían a Firestore ni se incluyen automáticamente en las copias de seguridad existentes.
- Validación específica: `node herramientas/pruebas/planificador.mjs`; auditoría general: `node herramientas/auditar.mjs`.

## 10. Más temas, más lenguajes, ventana de lenguaje y plazos
- **Temas (17):** además de los anteriores, Monokai, Nord, Solarized oscuro y claro, Gruvbox, Tokyo Night y Ámbar (terminal de fósforo ámbar).
- **Lenguajes (22 + texto):** se colorean HTML, CSS, JavaScript, TypeScript, JSON, Markdown, Python, SQL, PHP, Java, C, C++, C#, Go, Rust, Ruby, Kotlin, Swift, Shell, YAML, XML y Lua, cada uno con su plantilla de «Hola mundo». Se ejecutan HTML/CSS/JavaScript, TypeScript (`.ts`), Python, SQL, PHP y C/C++. «Formatear» no toca Python, YAML, Ruby, Shell, Lua, SQL ni Markdown (la sangría ya es significativa).
- **Ventana «¿Qué vas a programar?»:** al tocar IDE aparece un selector de lenguaje que crea un archivo nuevo con su plantilla, o continúa donde lo dejaste. Se desactiva con «No volver a preguntar» y se reactiva en Ajustes > Editor.
- **Plazos de proyecto:** menú del avatar > Plazos de proyectos. Nombre, fecha límite y nota; cuenta atrás («Faltan N días», «Vence hoy», «Vencido hace N días»); marcar como terminado; y «Añadir al calendario» (archivo .ics con aviso un día antes). El próximo plazo sale en Inicio. Se guardan solo en este dispositivo (aún no se sincronizan con la nube).

## 11. Ejecución segura de proyectos (vista previa)
Detalle técnico en la cabecera de `ejecucion/sandbox.js`. Resumen:
- **Aislamiento:** iframe `sandbox="allow-scripts allow-modals allow-forms"` (sin `allow-same-origin`, sin popups ni descargas), sin permisos y sin referrer; se **recrea** en cada ejecución. El código no puede leer tus archivos, tu sesión, IndexedDB ni la ventana principal.
- **Política de seguridad (CSP) en el documento:** modo **seguro** (por defecto): sin `fetch`/XHR/WebSocket/beacon, sin formularios, sin marcos ni `<base>`; carga imágenes (https), estilos, fuentes y scripts de cdnjs, jsDelivr, unpkg, jQuery y Google Fonts. Modo **abierto** (botón «Red» de la barra, con confirmación; o Ajustes > Editor): además https y wss.
- **JavaScript sin interfaz** (sin `document`, `window`, `alert`…): corre en un **Web Worker** dentro del iframe; «Detener» lo mata de verdad.
- **TypeScript `.ts`:** el compilador oficial transpila el archivo en un Worker; ejecuta el resultado aislado y se puede detener. Es transpile-only (no comprueba tipos) y todavía no empaqueta imports entre archivos. `.tsx` no se ejecuta.
- **PHP `.php`:** PHP 8.4 WebAssembly en un Worker; los archivos del proyecto se escriben en `/project` para `require`/`include`. Es ejecución CLI (no levanta un servidor web) y el runtime se carga de CDN bajo demanda.
- **C/C++ `.c`, `.cpp`, `.cc`, `.cxx`:** Clang/LLVM WebAssembly compila localmente en el navegador y WASI ejecuta el resultado en un Worker. La entrada estándar se lee del cuadro «Entrada»; los archivos del proyecto pueden usarse como includes. El toolchain se descarga solo al ejecutar C/C++ (aprox. 95 MB la primera vez); no se envía el código a un servicio de compilación remoto.
- **Runtimes versionados y licencias:** TypeScript 5.8.3 (Apache-2.0), PHP.wasm de WordPress Playground 3.1.73 (GPL-2.0-or-later), browsercc 0.1.1 (MIT) y browser_wasi_shim 0.4.2 (MIT o Apache-2.0). Se cargan desde CDN bajo demanda; revisa estas licencias antes de redistribuir la app.
- **Progreso de carga:** las descargas de runtimes muestran bytes y porcentaje cuando el navegador expone el tamaño; las fases de módulos ESM muestran un indicador indeterminado hasta que se puede medir una descarga.
- **Guardián de bucles** para el JavaScript con interfaz: un `while`/`for`/`do-while` sin fin se corta con un error claro a los 4 s. **Vigilante:** si el iframe deja de latir se avisa a los 5 s y se elimina a los 12 s. **Consola:** máximo 300 mensajes por segundo, 1.000 en pantalla, con «archivo:línea» en los errores (un clic abre el archivo en esa línea).
- **Para que los proyectos reales funcionen:** `localStorage` (se conserva entre ejecuciones), cookies simuladas, `fetch('datos.json')` lee los archivos de tu proyecto, varias páginas HTML enlazadas con botón «volver», enlaces externos con confirmación.
- **Límites conocidos:** (1) un bloqueo sin bucles (una expresión regular catastrófica, `'x'.repeat(1e9)`) no lo corta el guardián, solo el vigilante, y solo si la página principal no se congela con él (no está garantizado en todos los navegadores, en especial Safari); (2) en modo seguro las imágenes de cualquier https sí se cargan (hace falta para fotos de ejemplo), así que un código malicioso podría «avisar» a un servidor pidiendo una imagen; (3) las CDN permitidas (jsDelivr, unpkg) pueden servir código de terceros: no son una garantía de confianza; (4) no hay módulos ES entre archivos, XHR a archivos del proyecto ni IndexedDB.

## 12. Python en el navegador (Pyodide)
- Un archivo `.py` se ejecuta con **Pyodide** (CPython compilado a WebAssembly) en un Web Worker dentro del mismo iframe aislado: un bucle infinito no congela la app y **Detener** lo mata. `print()` va a la consola; los errores indican **archivo y línea** (también los de módulos importados) y un clic abre esa línea.
- **Los archivos de tu proyecto están disponibles** para Python (con sus carpetas): `open('datos.csv')`, `import utilidades`. Los paquetes que Pyodide trae (numpy, pandas…) se instalan solos al detectar el `import`.
- **`input()`** lee del cuadro «Entrada» de la barra de la vista previa: una línea por cada `input()`. Si faltan líneas, el error lo explica (no hay entrada interactiva en medio de la ejecución).
- **Conexión:** la primera vez descarga Pyodide (unos 10 MB) de jsDelivr y queda en la caché del navegador. La política de seguridad abre las conexiones **solo** hacia esa dirección (y, en «Red: abierta», https para `micropip`).
- **Versión:** `PYODIDE_VERSION` en `ejecucion/sandbox.js` (hoy 0.26.4; compruébala y súbela si hace falta). **Alojarlo tú** (sin depender de jsDelivr, y con posibilidad de uso sin conexión): copia la carpeta `full` de Pyodide a tu sitio y pon el ajuste `py_url` (por ejemplo `__app.use('datos').setSetting('py_url','https://tu-dominio/pyodide/')`); debe terminar en «/» y contener `pyodide.js`. Solo se aceptan https (o http en localhost).
- **No incluido todavía:** gráficos de matplotlib, entrada interactiva de `input()`, instalación de paquetes de PyPI en modo seguro (en «Red: abierta» funciona `micropip`).
- **Qué está probado y qué no:** la tubería (worker, política, mensajes, entrada, errores con línea, Detener, carga fallida) se probó en Chromium con un Pyodide **simulado** (`herramientas/pruebas/fake-pyodide`), y el cliente en Node con otro. **No se ha probado con el Pyodide real** (mi entorno no tiene internet): probar en tu móvil un `print("hola")`, un `input()` con entrada, un error y un `import numpy`.

## 13. SQL y SQLite en el navegador
- Un archivo `.sql` se ejecuta con **sql.js** (SQLite compilado a WebAssembly, unos 600 KB) en un Web Worker dentro del iframe aislado, igual que Python. Cada sentencia del script se ejecuta en orden y **los resultados salen como tablas** (hasta 1.000 filas visibles; el recuento sigue hasta 100.000). El primer error se muestra con **archivo y línea** y detiene el script.
- **Base nueva o base del proyecto** (botón de la barra): «Base: nueva» empieza vacía en cada ejecución (ideal para aprender: el script siempre da lo mismo). «Base: del proyecto» **se guarda en este dispositivo** (hasta 50 MB) y cada ejecución continúa sobre ella (ideal para datos reales). «Reiniciar base» la borra.
- **Consola SQL** bajo la vista previa: SQL libre y comandos `.tables`, `.schema [tabla]`, `.columns tabla`, `.import archivo.csv tabla` (crea la tabla, detecta INTEGER/REAL/TEXT y sanea los nombres de columna; el CSV debe estar en tu proyecto y pesar menos de 1 MB entre todos los archivos), `.help`. Flecha arriba recupera el comando anterior.
- **Importar y exportar `.sqlite`:** botones de la barra. Se rechaza lo que no sea una base SQLite.
- **Seguridad:** igual que Python: la política abre las conexiones solo hacia la CDN de sql.js (jsDelivr, versión fijada en `SQLJS_VERSION` de `ejecucion/sandbox.js`; ajuste `sql_url` para alojarla tú). El contenido de las celdas se escribe como texto (nunca como HTML). El tamaño de la base está limitado (`max_page_count`).
- **Límites:** la base se carga entera en memoria; las bases grandes (cientos de MB) no son viables; las bases del proyecto **no se sincronizan con la nube** (solo viven en el dispositivo: exporta `.sqlite` para copias de seguridad); `PRAGMA foreign_keys` se conserva entre ejecuciones pero otros PRAGMA no; no hay extensiones; un CSV de más de 1 MB no se puede importar todavía.
- **Qué está probado y qué no:** el separador de sentencias, el importador de CSV, las tablas, la consola, los ejemplos de la biblioteca y el worker se probaron en Node contra un **SQLite real** (`node:sqlite`, necesita Node 22.5 o más); la tubería del navegador (worker, política, tablas, consola, base guardada, importar, exportar, fallo de carga) con un sql.js **simulado** en Chromium (`herramientas/pruebas/fake-sqljs`). **No se ha probado con el sql.js real** (mi entorno no tiene internet): probar en tu móvil la plantilla de SQL, una consulta, `.tables`, «Base: del proyecto» entre dos ejecuciones, y exportar/importar.

## 14. Proyectos: asistente de creación (modos simple, estándar y profesional)
- **Un proyecto es una carpeta** de primer nivel (`mi-tienda/…`) con un archivo de datos **`.nodustudio.json`** (nombre, descripción, modo, tipo, archivo principal). Como es un archivo más, **se sincroniza, viaja en el ZIP y se recupera al importarlo** (probado: exportar todo e importarlo en otra instalación recupera los proyectos). No se muestra en la lista de archivos.
- **Asistente «Nuevo proyecto»** (Mis proyectos, o la ventana «¿Qué vas a programar?» del IDE): nombre, descripción (opcional), **modo** y **tipo** (web, Python, SQL, JavaScript de consola), con la lista de los archivos que se van a crear.
  - **Simple:** un solo archivo, sin base de datos.
  - **Estándar:** archivos mínimos separados y una base inicial (`datos.json`, `datos.csv` o `esquema.sql` + `datos.sql`).
  - **Profesional:** carpetas, módulos, varios formatos y base de datos completa (esquema, índices, datos, vistas, consultas SQL; en Python, un paquete `app/` y la base cargada con `sqlite3`), más `README.md` y `docs/`.
  - **«Recomendar»** (modo inteligente): lee la descripción y propone modo y tipo **por reglas** (palabras como «usuarios», «base de datos», «varias páginas», «panel», «tienda»… suman; «sencillo», «ejemplo», «calculadora» restan) y explica qué ha detectado. No usa IA ni servidor.
- **Las plantillas se ejecutan de verdad en las pruebas:** los Python se ejecutan con CPython, los SQL con un SQLite real en su orden, los enlaces de las webs se comprueban uno a uno, y un nombre de proyecto con comillas triples no puede inyectar código. Las plantillas están en español.
- **Rutas relativas dentro de carpetas** (necesario para los proyectos): `<link>`, `<script src>`, `fetch('datos/datos.json')`, `open('datos.csv')` en Python y `.import archivo.csv` en SQL se resuelven desde la carpeta del archivo que se ejecuta; `../css/estilos.css` funciona desde subcarpetas.
- **Eliminar proyecto:** sus archivos van a la papelera (recuperables uno a uno).
- **Aún no:** mover archivos entre carpetas y los proyectos en la nube con propietario (privado/público). El IDE ya cuenta con un explorador en árbol para gestionar rutas y carpetas.

## Explorador y tablero de versión
- En el IDE, **Archivos** abre el árbol del proyecto: panel lateral en tablet/PC y hoja inferior en móvil. Desde cada archivo o carpeta se puede abrir, crear, renombrar, duplicar o enviar a la papelera; renombrar y borrar carpetas afecta sus rutas descendientes y la papelera permite restaurarlas agrupadas.
- Las carpetas vacías se guardan en el dispositivo; al añadir archivos, las rutas de esos archivos también representan la carpeta. Una carpeta con más de 1,5 millones de caracteres no se elimina en bloque para evitar perder datos: hay que borrar archivos por separado.
- **Arquitectura** resume las carpetas, archivos y extensiones del proyecto a partir del contenido actual.
- El tablero del IDE toma su versión de `main.js` (`VERSION`) y sus textos de `TABLERO_VERSION` en `interfaz/ui.js`. Las fichas del Launcher usan `LAUNCHER_VERSION` y `LAUNCHER_CHANGES` de `lanzador.js`; actualiza cada producto de forma independiente. No asignes versiones a productos no publicados ni presentes una prueba pendiente como una incidencia confirmada.

## Versionado, pruebas y publicación
- **Números visibles:** cambia `LAUNCHER_VERSION` en `lanzador.js` solo para el Launcher, y `VERSION` en `main.js` para el IDE. Cada pantalla de novedades muestra el dato de su producto sin mezclar ciclos de publicación.
- **Notas de versión:** actualiza `TABLERO_VERSION` en `interfaz/ui.js` con cambios verificables, correcciones, limitaciones conocidas y trabajo en curso. No presentes una prueba pendiente como una incidencia confirmada.
- **Documentación:** actualiza este archivo y el README del repositorio de publicación en cada entrega, incluyendo versión, cambios para usuarios, cómo probar y cómo desplegar. Mantén las notas técnicas históricas separadas de las instrucciones vigentes.
- **Comprobaciones mínimas:** `node herramientas/auditar.mjs` y las pruebas relacionadas de `herramientas/pruebas/`; consulta `herramientas/pruebas/LEEME.md` para el inventario completo.
- **Despliegue del Launcher:** publica el contenido completo de este repositorio desde `main` mediante el workflow `Deploy NoduStudio to GitHub Pages`. El código del IDE y el Launcher se sirven desde la misma aplicación.
- **ZIP completo:** incluye el contenido del proyecto con una carpeta raíz que indique la versión y excluye `.git/`. Antes de compartirlo, valida la integridad del ZIP y confirma que contiene todos los archivos del proyecto.
