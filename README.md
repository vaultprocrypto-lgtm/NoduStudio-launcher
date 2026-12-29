# NoduStudio

**Versión en preparación: 1.1.6 Beta** · La última versión pública sigue siendo la [1.1.5 Beta](https://srshadowmaw.github.io/NoduStudio-web/).

NoduStudio es una app web instalable para crear, ejecutar y organizar proyectos de programación, con un IDE, vista previa aislada, comunidad y biblioteca. La interfaz se adapta a móvil y escritorio; ofrece temas y ajustes de accesibilidad. La app puede usarse sin cuenta y conserva los proyectos localmente en ese modo.

Esta es la **fuente completa** del proyecto, incluidas pruebas y documentación. El repositorio público [NoduStudio-web](https://github.com/SrShadowmaw/NoduStudio-web) contiene solo los archivos estáticos necesarios para publicar la app; el código que recibe el navegador es público e inspeccionable.

## Ejecutar en local

La app usa módulos de JavaScript y no funciona al abrir `index.html` con `file://`. Desde esta carpeta, inicia un servidor estático:

```sh
python3 -m http.server 8000
```

Abre <http://localhost:8000>. También se puede usar `npx serve`.

## Novedades de 1.1.3 Beta

- Inicio renovado: continuar desde el archivo reciente, crear o importar proyectos y abrir la lista de proyectos.
- Los manifiestos internos `.nodustudio.json` no se presentan como documentos recientes.
- Acceso renovado y adaptable, manteniendo Google, correo, registro, recuperación de contraseña y modo sin cuenta.
- Temas y preferencias existentes, incluidos Simple, Zen y movimiento reducido, se respetan.

El panel plegable de novedades del Inicio contiene las notas de esta versión. El número se define en `main.js` (`VERSION`) y las notas en `interfaz/ui.js` (`TABLERO_VERSION`).

## Novedades de 1.1.4 Beta

La app incorpora transiciones breves al cambiar de sección y entre las vistas del acceso; conserva el panel de marca y el correo al alternar entrar/crear cuenta. Tras un acceso correcto, muestra durante 5,5 segundos una preparación animada del espacio, con barra de progreso y pasos visuales; no retrasa los intentos fallidos ni el modo sin cuenta. El login muestra la versión y un apartado plegable con los cambios de la entrega. Las traducciones de los nuevos textos están completas en los siete idiomas.

## Novedades de 1.1.5 Beta

Asistente opcional para APIs de OpenAI, Anthropic (Claude) y Google (Gemini) con claves propias. La clave y la conversación permanecen solo en memoria de la pestaña; las llamadas van directamente al proveedor, nunca a los servidores de Firebase/NoduStudio. El código de la app puede acceder a la clave mientras esté activa: conviene restringirla y revocarla si se expone. El modelo puede editarse, el código activo solo se adjunta si el usuario lo marca y el historial reciente se reenvía al proveedor al continuar el chat. La API se factura aparte de las suscripciones web y a la cuenta del usuario; las llamadas desde navegador pueden depender de políticas CORS.

## Novedades de 1.1.6 Beta (en preparación)

El planificador agrupa hoja de ruta con hitos de colores y estados, changelog, timeline (incluidos los plazos existentes), documentación/notas y un creador de pitches con diapositivas. Los datos se guardan localmente en este dispositivo, sin sincronización con Firestore. Las notas se pueden exportar como Markdown; las presentaciones se imprimen desde el navegador y permiten elegir «Guardar como PDF». Todas las secciones y formularios nuevos están traducidos en los siete idiomas.

## Verificación

Consulta [`herramientas/pruebas/LEEME.md`](herramientas/pruebas/LEEME.md) para el inventario completo. Las comprobaciones principales son:

```sh
node herramientas/auditar.mjs
node herramientas/pruebas/base.mjs
node herramientas/pruebas/ide.mjs
node herramientas/pruebas/ia.mjs
node herramientas/pruebas/planificador.mjs
node herramientas/pruebas/ejecucion.mjs
node herramientas/pruebas/sql.mjs
node herramientas/pruebas/creador.mjs
```

La auditoría también comprueba imports, módulos, dependencias, CSS, el service worker y la consistencia de las traducciones. Algunas pruebas adicionales requieren Chromium, Python o Node.js 22.5+; sus requisitos están indicados en el inventario.

## Documentación y nuevas entregas

- [`LEEME.md`](LEEME.md): guía de uso, arquitectura, configuración, límites conocidos y despliegue.
- [`herramientas/pruebas/LEEME.md`](herramientas/pruebas/LEEME.md): pruebas y requisitos.
- Los documentos de `docs/` describen planes o estructuras históricas; la guía vigente es este README y `LEEME.md`.
- Para una nueva versión, actualiza `VERSION`, `TABLERO_VERSION`, este README y `LEEME.md`; ejecuta las pruebas pertinentes y la auditoría; sincroniza los archivos estáticos con `NoduStudio-web` y ejecuta el workflow **Deploy NoduStudio**.
- El ZIP completo se genera desde esta fuente, con todos los archivos del proyecto dentro de una carpeta con el nombre de la versión y sin `.git/`. Valida su integridad y contenido antes de compartirlo.
