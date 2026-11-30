/** Datos abiertos: los eventos vigentes, con las mismas reglas que la página. */
import type { APIRoute } from 'astro';
import { EVENTOS_PATH, enBreve, generado, vigentes } from '../../lib/agenda';
import { abs } from '../../lib/schema-eventos';

export const GET: APIRoute = () =>
  new Response(
    JSON.stringify(
      {
        nombre: 'Agenda tech Chile',
        fuente: abs(EVENTOS_PATH),
        actualizado: generado,
        eventos: vigentes.map((evento) => ({
          titulo: evento.titulo,
          en_breve: enBreve(evento),
          tipo: evento.tipo,
          modalidad: evento.modalidad,
          inicio: evento.inicio,
          fin: evento.fin,
          cierre_inscripcion: evento.cierre || null,
          ciudad: evento.ciudad || null,
          region: evento.region || null,
          lugar: evento.lugar || null,
          organizador: evento.organizador || null,
          costo: evento.costo || null,
          resumen: evento.bajada || null,
          pagina: evento.ficha ? abs(evento.href) : null,
          sitio_del_organizador: evento.url,
        })),
      },
      null,
      1,
    ),
    { headers: { 'Content-Type': 'application/json; charset=utf-8' } },
  );
