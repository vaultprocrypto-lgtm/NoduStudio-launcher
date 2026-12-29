export const GRAPHICS_VERSION = '0.2.0 Alpha';
export const GRAPHICS_CHANGES = {
  added: [
    'Editor de imágenes por capas con pincel, borrador, texto, recorte, cuentagotas, filtros y transformaciones.',
    'Deshacer y rehacer acciones recientes, incluidos los atajos Ctrl/Cmd+Z y Ctrl/Cmd+Y.',
    'Importación de PNG, JPEG, WebP y proyectos gráficos ZIP; exportación de imágenes y espacios de trabajo ZIP.',
    'Editor web con HTML, CSS, vista previa aislada, Tailwind CSS opcional y ejemplos integrados.',
    'Guardado de recursos gráficos y páginas web dentro de proyectos del IDE mediante la API Graphics de NoduStudio Engine.',
    'Acceso al foro y a la biblioteca compartidos de NoduStudio Suite.'
  ],
  fixed: [],
  issues: [
    'La exportación SVG conserva cada capa como una imagen rasterizada; no se importan archivos PSD.'
  ],
  progress: [
    'Ampliar herramientas, formatos y recursos de la biblioteca visual.'
  ]
};
