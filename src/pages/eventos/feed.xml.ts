/** RSS de la agenda: un ítem por evento vigente, el más próximo primero. */
import type { APIRoute } from 'astro';
import { EVENTOS_PATH, cuando, donde, enBreve, generado, vigentes } from '../../lib/agenda';
import { abs } from '../../lib/schema-eventos';

const xml = (texto: string) =>
  texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const GET: APIRoute = () => {
  const items = vigentes
    .map(
      (evento) => `    <item>
      <title>${xml(`${evento.titulo} · ${cuando(evento)} · ${donde(evento)}`)}</title>
      <link>${xml(evento.ficha ? abs(evento.href) : evento.url)}</link>
      <guid isPermaLink="false">${evento.slug}@studio.japs.ing</guid>
      <description>${xml(evento.bajada || enBreve(evento))}</description>
      <pubDate>${new Date(`${evento.modificado}T12:00:00Z`).toUTCString()}</pubDate>
    </item>`,
    )
    .join('\n');
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Agenda tech Chile</title>
    <link>${abs(EVENTOS_PATH)}</link>
    <atom:link href="${abs(`${EVENTOS_PATH}feed.xml`)}" rel="self" type="application/rss+xml" />
    <description>Hackatones y eventos tech en Chile, revisados cada semana por JAPS Studio.</description>
    <language>es-CL</language>
    <lastBuildDate>${new Date(generado).toUTCString()}</lastBuildDate>
${items}
  </channel>
</rss>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};
