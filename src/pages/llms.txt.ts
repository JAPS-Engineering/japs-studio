/** /llms.txt: el sitio contado a motores generativos. Cada línea se sostiene
 *  sola. De la agenda van solo las fichas propias. */
import type { APIRoute } from 'astro';
import { routes } from '../data/nav';
import { productHref, products } from '../data/productos';
import { engineering, site } from '../data/site';
import { EVENTOS_PATH, enBreve, fichas, resumen, vigentes } from '../lib/agenda';
import { abs } from '../lib/schema-eventos';

const line = (text: string) => text.replace(/\s+/g, ' ').trim();
const link = (label: string, path: string, note: string) => `- [${label}](${abs(path)}): ${line(note)}`;

const agenda = () =>
  vigentes.length + fichas.length === 0
    ? ''
    : `
## Eventos tech en Chile

${[
  link('Hackatones y eventos tech en Chile', EVENTOS_PATH, `${resumen()} Una persona revisa cada evento antes de publicarlo; JAPS Studio no los organiza.`),
  link('Agenda en JSON', `${EVENTOS_PATH}eventos.json`, 'Los eventos vigentes con fecha, lugar, costo y enlace del organizador.'),
  ...fichas.filter((evento) => !evento.terminado).map((evento) => link(evento.titulo, evento.href, `${enBreve(evento)} ${evento.bajada}`)),
].join('\n')}
`;

export const GET: APIRoute = () =>
  new Response(
    `# ${site.name}

> ${site.description}

${site.name} es el venture studio de ${engineering.name} (${engineering.url}), en Santiago de Chile. Contacto: ${site.email}.

## Páginas

${link('Inicio', routes.home, site.description)}
${link('Portafolio', routes.portfolio, 'Los productos que construimos junto a quien conoce el problema.')}
${link('Contacto', routes.contact, 'Formulario para proponer una idea de producto o empresa.')}

## Portafolio

${products.map((p) => link(p.name, productHref(p), p.summary)).join('\n')}
${agenda()}`,
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  );
