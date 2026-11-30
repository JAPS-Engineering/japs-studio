// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { EVENTOS_PATH, eventos, fichas, generado, vigentes } from './src/lib/agenda.ts';

/** Fichas por ruta, y fecha del último cambio real de cada una. */
const fichaDe = new Map(eventos.map((evento) => [evento.href, evento]));
const indice = EVENTOS_PATH.replace(/\/$/, '');

/**
 * Sitio estático para GitHub Pages. `build.format: 'preserve'` genera
 * portafolio.html y contacto.html: GitHub Pages los sirve en /portafolio y
 * /contacto, y los enlaces antiguos con .html siguen funcionando. La agenda
 * es una carpeta (eventos/index.html y eventos/<slug>.html): con `file` habría
 * un eventos.html junto a la carpeta eventos/, y /eventos/ no existiría.
 */
export default defineConfig({
  site: 'https://studio.japs.ing',
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'preserve' },
  integrations: [
    sitemap({
      /* Un evento que ya no se indexa tampoco se anuncia; el índice vacío, tampoco. */
      filter(page) {
        const path = new URL(page).pathname.replace(/\/$/, '');
        if (path === indice) return vigentes.length + fichas.length > 0;
        return path.startsWith(EVENTOS_PATH) ? Boolean(fichaDe.get(path)?.indexable) : true;
      },
      serialize(item) {
        const url = new URL(item.url);
        const path = url.pathname.replace(/\/$/, '');
        if (path === indice) return { ...item, url: new URL(EVENTOS_PATH, url).href, lastmod: generado };
        return fichaDe.has(path) ? { ...item, lastmod: fichaDe.get(path)?.modificado } : item;
      },
    }),
  ],
});
