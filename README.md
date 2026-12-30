# NoduStudio Suite Launcher

Centro de acceso y gestión del ecosistema NoduStudio Suite. Después del acceso, el Launcher muestra las tarjetas de sus productos y un panel de notificaciones global. **NoduStudio IDE abre dentro de esta misma aplicación** y conserva su entorno completo. **NoduStudio Graphics** incluye edición por capas, herramientas de selección y movimiento, filtros, ejemplos visuales importables, ajustes propios, editor web con vista previa aislada, un editor de objetos local con Fabric.js, historial de deshacer/rehacer y acceso opcional a Photopea (requiere conexión y transfiere a ese servicio la imagen elegida). Graphics se integra con proyectos del IDE mediante su API independiente en NoduStudio Engine y reutiliza el foro y la biblioteca compartidos. **NoduStudio AI** está disponible en Alpha con BYOK, generación de imágenes OpenAI, catálogos por módulo y global, e importación de PNG en Graphics. El Launcher ofrece un centro informativo de más de 30 conectores; las integraciones autenticadas requieren OAuth o un backend y no se simulan en la app estática. Labs, Sound y otras APIs de Engine siguen como próximos productos.

El acceso admite Google, correo y modo sin cuenta, y permite elegir idioma y tema. El Launcher también ofrece controles globales de idioma y tema, mientras que Ajustes mantiene preferencias generales y preferencias independientes del IDE y Graphics. Tras iniciar sesión, una breve carga propia de Suite lleva al catálogo. **Versiones y novedades** en la cabecera muestra la versión y el historial independiente del Launcher y de cada producto; las apps aún no publicadas no anuncian versiones. Graphics permite autorizar Google Drive a demanda para subir PNG, con token temporal en memoria y sin permisos añadidos durante el login normal.

Para probarlo localmente, sirve los archivos por HTTP:

```sh
python3 -m http.server 8000
```

Abre <http://localhost:8000>. Consulta [`LEEME.md`](LEEME.md) para la configuración de Firebase y la guía completa del IDE.
