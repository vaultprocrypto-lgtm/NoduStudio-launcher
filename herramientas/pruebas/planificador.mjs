import assert from 'node:assert/strict';
import { crearAlmacen, ordenarPorFecha, COLORES, SECCIONES_PLANIFICADOR } from '../../proyectos/planificador.js';

const limpio = crearAlmacen({
  hitos: [
    { id: 'paso-1', titulo: '  Diseñar  ', fecha: '2026-02-31', color: '#ffffff', hecho: 1 },
    { id: '<svg>', titulo: 'No válido' },
    { id: 'vacio', titulo: '   ' }
  ],
  pitches: [{
    id: 'pitch-1',
    titulo: 'Presentación',
    color: '#ffffff',
    diapositivas: [
      { id: '<img>', titulo: 'ID inválido' },
      { id: 'slide-1', titulo: 'Inicio', cuerpo: 'Línea 1\nLínea 2' },
      { id: 'slide-2', titulo: '  ' }
    ]
  }]
});
assert.equal(limpio.hitos.length, 1);
assert.equal(limpio.hitos[0].titulo, 'Diseñar');
assert.match(limpio.hitos[0].fecha, /^\d{4}-\d{2}-\d{2}$/);
assert.equal(limpio.hitos[0].color, COLORES[0]);
assert.equal(limpio.hitos[0].hecho, true);
assert.equal(limpio.pitches[0].diapositivas.length, 1);
assert.equal(limpio.pitches[0].diapositivas[0].id, 'slide-1');
assert.deepEqual(ordenarPorFecha([
  { titulo: 'B', fecha: '2026-06-01' },
  { titulo: 'A', fecha: '2026-06-01' },
  { titulo: 'C', fecha: '2026-05-01' }
]).map(x => x.titulo), ['C', 'A', 'B']);
assert.deepEqual(SECCIONES_PLANIFICADOR.map(x => x[0]), [
  'hoja-de-ruta', 'changelog', 'timeline', 'documentacion', 'pitch'
]);

for (const idioma of ['en', 'fr', 'de', 'it', 'ja', 'zh', 'pt']) {
  const { default: dic } = await import(`../../interfaz/i18n/${idioma}.js`);
  for (const key of ['Planificador', 'Hoja de ruta', 'Changelog', 'Timeline', 'Documentación', 'Pitch',
    'Hito de hoja de ruta', 'Entrada de changelog', 'Idea, decisión o nota', 'Añadir diapositiva',
    'Exportar a PDF', 'Guardado en este dispositivo', 'Marcar como hecho', 'Descargar .md', 'Contenido',
    'Editar presentación']) {
    assert.ok(dic[key], `${idioma}: falta la traducción ${key}`);
  }
  for (const key of ['Planificador', 'Hoja de ruta', 'Hito de hoja de ruta', 'Marcar como hecho',
    'Contenido', 'Exportar a PDF']) assert.notEqual(dic[key], key, `${idioma}: ${key} no está traducido`);
}

console.log('✓ planificador: normalización, saneamiento, orden, secciones y traducciones');
