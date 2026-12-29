# Pruebas del proyecto
Todas viven aquí para que no se pierdan. Se ejecutan desde la carpeta raíz del proyecto.
| Qué | Cómo | Qué comprueba |
|---|---|---|
| `node herramientas/auditar.mjs` | solo Node | imports, módulos, dependencias, CSS, sw.js y traducciones |
| `node herramientas/pruebas/base.mjs` | solo Node | módulos base: arranque, datos y sincronización, cuenta, idiomas, temas, lenguajes, archivos, papelera, versiones, móvil y ejecutar; estructura del Inicio, activación/cancelación de la preparación tras autenticar, transiciones y movimiento reducido, y traducciones de novedades y acceso en los siete idiomas |
| `node herramientas/pruebas/social.mjs` | solo Node | muro, foro, likes, comentarios, notificaciones y las reglas de Firestore (con `herramientas/firestore-falso.js`) |
| `node herramientas/pruebas/biblioteca.mjs` | solo Node | los 16 ejemplos de código (JS compila, JSON válido, límites de las reglas), los 3 ejemplos visuales importables, filtros, guardar en fragmentos/archivos y compartir en la comunidad |
| `node herramientas/pruebas/moderacion.mjs` | solo Node | denuncias, borrar contenido, suspensiones y que las reglas los protegen |
| `python3 herramientas/pruebas/moderacion.py` | Chromium + servidor | el panel de moderación de principio a fin (denunciar, suspender, eliminar, levantar) |
| `node herramientas/pruebas/ejecucion.mjs` | solo Node | ejecución segura: política CSP, guardián de bucles, documento y mapa de líneas, y el código que corre dentro del iframe y del worker |
| `python3 herramientas/pruebas/ejecucion.py` | Chromium + servidor | ejecución segura con código hostil: aislamiento, red bloqueada, bucles, enlaces, formularios, inundación de consola, vigilante (tarda ~1 min; incluye Python con un Pyodide simulado en `fake-pyodide/` y SQL con un sql.js simulado en `fake-sqljs/`) |
| `node --no-warnings herramientas/pruebas/creador.mjs` | solo Node (Python y node:sqlite opcionales) | plantillas de proyecto (se EJECUTAN de verdad: Python, SQLite), recomendación, creador, ZIP de ida y vuelta, eliminar |
| `node --no-warnings herramientas/pruebas/sql.mjs` | solo Node 22.5+ | SQL: separador de sentencias, CSV, ejemplos y el worker contra un SQLite REAL (`node:sqlite`) |
| `node herramientas/pruebas/plazos.mjs` | solo Node | plazos de proyecto: fechas, estados, orden, calendario (.ics) y guardado |
| `node herramientas/pruebas/planificador.mjs` | solo Node | normalización y límites del planificador, IDs de diapositivas, orden de hitos, cinco secciones y traducciones |
| `node herramientas/pruebas/sincronizacion.mjs` | solo Node | que la sincronización nunca pierda cambios (conflictos, borrados, documentos antiguos) |
| `node herramientas/pruebas/iconos.mjs` | solo Node | iconos y manifiesto: tamaños, adaptables, iOS sin transparencia, caché |
| `node herramientas/pruebas/resaltado.mjs` | solo Node | minimapa y colores del código: tokens, trazado, contraste |
| `node herramientas/pruebas/ide.mjs` | solo Node | búsqueda en todos los archivos |
| `node herramientas/pruebas/ia.mjs` | solo Node | endpoints, cabeceras, respuestas y errores de OpenAI, Anthropic y Gemini; confirma que la clave no aparece en URL ni cuerpo |
| `node herramientas/pruebas/comentarios.mjs` | solo Node | comentarios y reportes: validar, enviar, límite diario, reglas y gestión desde el panel |
| `node herramientas/pruebas/zip.mjs` | solo Node (Python opcional) | el ZIP: crear, leer, ataques (zip slip y bombas ZIP), importar y exportar proyectos |
| `node herramientas/pruebas/legal.mjs` | solo Node | textos legales: coherencia es/en, datos del responsable, y que lo que prometen existe en la app |
| `python3 herramientas/pruebas/humo.py` | Chromium + servidor (ver cabecera del archivo) | recorrido completo: acceso, IDE, vista previa, insertar, buscar, versiones, proyectos, temas, perfil, login simulado, social, campanita, idiomas |
`firestore-falso.js` copia a mano las reglas de `servidor/firestore.rules`: si cambias las reglas, cambia también la función `puede()` de ese archivo.
| `python3 herramientas/pruebas/capturas.py CARPETA` | Chromium + servidor | capturas de las pantallas principales en móvil, tablet y PC para revisarlas a ojo |
