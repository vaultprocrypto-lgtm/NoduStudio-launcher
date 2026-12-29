export const AI_VERSION = '0.2.0 Alpha';
export const AI_CHANGES = {
  added: [
    'Primera versión Alpha de NoduStudio AI, accesible desde el Launcher.',
    'Consultas directas a OpenAI, Anthropic (Claude) y Google (Gemini) con BYOK.',
    'Configuración de proveedor y modelo independiente por producto; las claves solo viven en la pestaña.',
    'Historial de consultas y catálogo local para guardar respuestas y convertirlas en archivos del IDE.',
    'Selector por consulta para compartir contexto del IDE o Graphics, solo cuando se elige expresamente.',
    'Generación BYOK de imágenes con OpenAI Images y envío de resultados a Graphics.',
    'Catálogo global de creaciones y centro con más de 30 conectores documentados.'
  ],
  fixed: [],
  issues: [
    'El acceso a cada proveedor desde el navegador depende de su política CORS y la clave API puede generar costes.'
  ],
  progress: [
    'Ampliar el catálogo de herramientas especializadas para IDE, Graphics y AI.'
  ]
};
