# NoduStudio Suite Launcher

Centro de acceso y gestión del ecosistema NoduStudio Suite. Después del acceso, el Launcher muestra las tarjetas de sus productos y un panel de notificaciones global. **NoduStudio IDE abre dentro de esta misma aplicación** y conserva su entorno completo. **NoduStudio Graphics** ya ofrece edición de imágenes por capas con deshacer/rehacer, exportación de proyectos ZIP y un editor web con HTML, CSS, vista previa aislada y Tailwind opcional. Graphics se integra con proyectos del IDE a través de su API independiente en NoduStudio Engine, y reutiliza el foro y la biblioteca compartidos. Labs, AI, Sound y otras APIs de Engine siguen como próximos productos.

El acceso admite Google, correo y modo sin cuenta. Tras iniciar sesión, una breve carga propia de Suite lleva al catálogo. **Versiones y novedades** en la cabecera muestra la versión y el historial independiente del Launcher y de cada producto; las apps aún no publicadas no anuncian versiones.

Para probarlo localmente, sirve los archivos por HTTP:

```sh
python3 -m http.server 8000
```

Abre <http://localhost:8000>. Consulta [`LEEME.md`](LEEME.md) para la configuración de Firebase y la guía completa del IDE.
