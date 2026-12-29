const FLAGS = {
  es: 'flag-es', en: 'flag-en', fr: 'flag-fr', de: 'flag-de',
  zh: 'flag-zh', ja: 'flag-ja', it: 'flag-it', pt: 'flag-pt'
};

export function preferenciasHTML(idiomas, temas, t, esc) {
  const icon = id => `<svg aria-hidden="true"><use href="assets/iconos/preferencias.svg#${id}"></use></svg>`;
  const language = idiomas && `<details class="preference-picker" data-preference-picker>
    <summary aria-label="${esc(t('Idioma'))}">${icon(FLAGS[idiomas.idioma()] || FLAGS.en)}<span>${esc(t(idiomas.lista().find(([code]) => code === idiomas.idioma())?.[1] || 'English'))}</span><span aria-hidden="true">⌄</span></summary>
    <div class="preference-options" role="group" aria-label="${esc(t('Idioma'))}">${idiomas.lista().map(([code, name]) => `<button type="button" data-preference-language="${esc(code)}" aria-pressed="${code === idiomas.idioma()}">${icon(FLAGS[code] || FLAGS.en)}<span>${esc(t(name))}</span></button>`).join('')}</div>
  </details>`;
  const theme = temas && `<details class="preference-picker" data-preference-picker>
    <summary aria-label="${esc(t('Tema'))}">${icon('brush')}<span>${esc(t(temas.lista().find(([id]) => id === temas.actual().pref)?.[1] || 'Automático (sistema)'))}</span><span aria-hidden="true">⌄</span></summary>
    <div class="preference-options" role="group" aria-label="${esc(t('Tema'))}">${temas.lista().map(([id, name]) => `<button type="button" data-preference-theme="${esc(id)}" aria-pressed="${id === temas.actual().pref}">${icon('brush')}<span>${esc(t(name))}</span></button>`).join('')}</div>
  </details>`;
  return `<div class="preference-pickers">${language || ''}${theme || ''}</div>`;
}

export function conectarPreferencias(root, app) {
  const click = event => {
    const language = event.target.closest('[data-preference-language]');
    const theme = event.target.closest('[data-preference-theme]');
    if (language) app.use('idiomas').cambiar(language.dataset.preferenceLanguage);
    if (theme) app.use('temas').aplicar(theme.dataset.preferenceTheme);
  };
  root.addEventListener('click', click);
  return () => root.removeEventListener('click', click);
}
