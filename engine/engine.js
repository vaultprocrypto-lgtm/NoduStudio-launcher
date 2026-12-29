import graphicsApi from './apis/graphics.js';

const APIS = new Map([
  ['graphics', graphicsApi]
]);

export default {
  name: 'engine',
  deps: ['archivos', 'creador'],
  init(app) {
    const instances = new Map([...APIS].map(([name, api]) => [name, api.init(app)]));
    return {
      list: () => [...instances.keys()],
      has: name => instances.has(name),
      api(name) {
        const api = instances.get(name);
        if (!api) throw new Error(`NoduStudio Engine: API desconocida «${name}»`);
        return api;
      }
    };
  }
};
