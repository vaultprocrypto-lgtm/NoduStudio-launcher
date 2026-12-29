const MAX_SVG_SIZE = 800_000;

export function nombreRecurso(nombre) {
  const base = String(nombre || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\.svg$/i, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${base || 'creacion'}.svg`;
}

export function rutaRelativa(principal, recurso) {
  const from = String(principal || '').split('/').slice(0, -1).filter(Boolean);
  const to = String(recurso || '').split('/').filter(Boolean);
  let common = 0;
  while (common < from.length && common < to.length && from[common] === to[common]) common++;
  const path = [...Array(from.length - common).fill('..'), ...to.slice(common)].join('/');
  return path.startsWith('.') ? path : `./${path}`;
}

function svgValido(svg) {
  const text = String(svg || '').trim();
  return text.startsWith('<svg ') && text.endsWith('</svg>') &&
    !/<(?:script|foreignObject|iframe)\b|\bon[a-z]+\s*=|javascript:/i.test(text);
}

function htmlDocumento({ title, html, tailwind }) {
  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${String(title || 'Vista de Graphics').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]))}</title>
  ${tailwind ? '<script src="https://cdn.tailwindcss.com"></script>' : ''}
  <link rel="stylesheet" href="styles.css">
</head>
<body>
${String(html || '')}
</body>
</html>
`;
}

export default {
  init(app) {
    const archivos = app.use('archivos');
    const creador = app.use('creador');

    async function projects() {
      return (await creador.proyectos()).map(({ carpeta, nombre, principal, principalId }) => ({
        id: carpeta,
        name: nombre,
        principal,
        principalId
      }));
    }

    async function saveSvgToProject({ project, name, svg } = {}) {
      if (!svgValido(svg)) return { ok: false, error: 'El SVG generado no es válido.' };
      if (svg.length > MAX_SVG_SIZE) return { ok: false, error: 'El recurso supera el tamaño máximo de sincronización.' };
      const target = (await creador.proyectos()).find(item => item.carpeta === project);
      if (!target) return { ok: false, error: 'El proyecto seleccionado ya no existe.' };

      const path = `${target.carpeta}/assets/${nombreRecurso(name)}`;
      const file = await archivos.nuevo({ nombre: path, texto: svg });
      if (!file) return { ok: false, error: 'No se pudo añadir el recurso al proyecto.' };
      const principal = `${target.carpeta}/${target.principal || 'index.html'}`;
      const relativePath = rutaRelativa(principal, file.name);
      return {
        ok: true,
        file,
        project: target.carpeta,
        principalId: target.principalId,
        relativePath,
        html: `<img src="${relativePath}" alt="${String(name || 'creación').replace(/[&<>"']/g, '')}">`
      };
    }

    async function saveWebToProject({ project, name, html, css, tailwind = false } = {}) {
      if (typeof html !== 'string' || typeof css !== 'string' || html.length > 180_000 || css.length > 180_000 || typeof tailwind !== 'boolean') {
        return { ok: false, error: 'El código supera el tamaño permitido para guardar en el proyecto.' };
      }
      const target = (await creador.proyectos()).find(item => item.carpeta === project);
      if (!target) return { ok: false, error: 'El proyecto seleccionado ya no existe.' };
      const baseName = nombreRecurso(name).replace(/\.svg$/, '');
      const docs = await archivos.lista();
      let folder = `${target.carpeta}/graphics/${baseName}`, suffix = 2;
      while (docs.some(file => file.name.toLocaleLowerCase().startsWith(`${folder}/`.toLocaleLowerCase()))) folder = `${target.carpeta}/graphics/${baseName}-${suffix++}`;
      const page = await archivos.nuevo({ nombre: `${folder}/index.html`, texto: htmlDocumento({ title: name, html, tailwind }) });
      if (!page) return { ok: false, error: 'No se pudo añadir la página al proyecto.' };
      const style = await archivos.nuevo({ nombre: `${folder}/styles.css`, texto: css });
      if (!style) return { ok: false, error: 'La página se creó, pero no se pudo añadir su hoja CSS.' };
      return { ok: true, folder, htmlFile: page, cssFile: style, principalId: page.id };
    }

    return { projects, saveSvgToProject, saveWebToProject };
  }
};
