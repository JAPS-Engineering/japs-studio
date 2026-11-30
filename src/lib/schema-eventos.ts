/**
 * JSON-LD de la agenda: un solo `@graph` por página con la organización, el
 * sitio, la página, la miga de pan y, en la ficha, el evento.
 *
 * Google pide que `Event` viva en la página de cada evento, nunca en un
 * listado, y solo si ocurre en un lugar físico. Lo que no se sabe se omite: un
 * motor generativo cita lo que encuentra.
 */
import { engineering, site } from '../data/site';
import { EVENTOS_PATH, enBreve, enlaceOrganizador, logoSrc, precio, type Evento } from './agenda';

type Node = Record<string, unknown>;

export const abs = (path: string): string => new URL(path, site.url).href;

const ID = { organization: `${site.url}/#organization`, website: `${site.url}/#website` };
const ref = (id: string): Node => ({ '@id': id });

/** Poda de vacíos: un campo desconocido desaparece en vez de emitirse. */
function clean<T>(value: T): T {
  if (Array.isArray(value)) return value.map(clean).filter((item) => item !== undefined) as T;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value).map(([k, v]) => [k, clean(v)] as const).filter(([, v]) => v !== undefined);
    return (entries.length ? Object.fromEntries(entries) : undefined) as T;
  }
  return (value === '' || value === null ? undefined : value) as T;
}

const graph = (crumbs: [string, string][], nodes: Node[]): Node => ({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': ID.organization,
      name: site.name,
      url: `${site.url}/`,
      logo: abs('/img/apple-touch-icon.png'),
      description: site.description,
      email: site.email,
      parentOrganization: { '@type': 'Organization', name: engineering.name, url: `${engineering.url}/` },
      sameAs: [site.linkedin, site.instagram],
    },
    { '@type': 'WebSite', '@id': ID.website, url: `${site.url}/`, name: site.name, inLanguage: 'es-CL', publisher: ref(ID.organization) },
    {
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(path) })),
    },
    ...nodes,
  ],
});

/** El índice: una colección que enumera solo las fichas propias. */
export function indiceSchema(input: { title: string; description: string; modified: string; fichas: readonly Evento[] }): Node {
  const url = abs(EVENTOS_PATH);
  return graph(
    [['Inicio', '/'], ['Eventos', EVENTOS_PATH]],
    [
      clean({
        '@type': 'CollectionPage',
        '@id': `${url}#page`,
        url,
        name: input.title,
        description: input.description,
        dateModified: input.modified,
        inLanguage: 'es-CL',
        isPartOf: ref(ID.website),
        publisher: ref(ID.organization),
        about: 'Hackatones y eventos tech en Chile',
        mainEntity: input.fichas.length
          ? {
              '@type': 'ItemList',
              numberOfItems: input.fichas.length,
              itemListElement: input.fichas.map((evento, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(evento.href), name: evento.titulo })),
            }
          : undefined,
      }),
    ],
  );
}

/** La ficha. JAPS Studio no organiza: `organizer` nombra al organizador o no
 *  va. La disponibilidad nunca se afirma: cambia entre despliegues. */
export function fichaSchema(evento: Evento): Node {
  const url = abs(evento.href);
  const fisico = evento.modalidad !== 'en_linea' && Boolean(evento.lugar && evento.ciudad);
  const valor = precio(evento);
  const mismoDia = evento.inicio.slice(0, 10) === evento.fin.slice(0, 10);
  /* Con hora de inicio y sin hora de término, el mismo día no dice cuándo acaba. */
  const fin = mismoDia && evento.inicio.length > 10 && evento.fin.length === 10 ? undefined : evento.fin;
  const page = clean({
    '@type': 'WebPage',
    '@id': `${url}#page`,
    url,
    name: evento.titulo,
    description: evento.bajada,
    abstract: enBreve(evento),
    dateModified: evento.modificado,
    inLanguage: 'es-CL',
    isPartOf: ref(ID.website),
    publisher: ref(ID.organization),
    mainEntity: fisico ? ref(`${url}#event`) : undefined,
  });
  const crumbs: [string, string][] = [['Inicio', '/'], ['Eventos', EVENTOS_PATH], [evento.titulo, evento.href]];
  if (!fisico) return graph(crumbs, [page]);
  return graph(crumbs, [
    page,
    clean({
      '@type': 'Event',
      '@id': `${url}#event`,
      name: evento.titulo,
      description: evento.bajada,
      url,
      sameAs: evento.url,
      startDate: evento.inicio,
      endDate: fin,
      eventStatus: 'https://schema.org/EventScheduled',
      eventAttendanceMode: `https://schema.org/${evento.modalidad === 'hibrida' ? 'Mixed' : 'Offline'}EventAttendanceMode`,
      location: {
        '@type': 'Place',
        name: evento.lugar,
        address: { '@type': 'PostalAddress', addressLocality: evento.ciudad, addressRegion: evento.region, addressCountry: 'CL' },
      },
      organizer: evento.organizador
        ? { '@type': 'Organization', name: evento.organizador, logo: logoSrc(evento) && abs(logoSrc(evento)!) }
        : undefined,
      isAccessibleForFree: valor === 0 ? true : undefined,
      offers:
        valor !== undefined
          ? { '@type': 'Offer', price: String(valor), priceCurrency: 'CLP', url: enlaceOrganizador(evento) }
          : undefined,
    }),
  ]);
}
