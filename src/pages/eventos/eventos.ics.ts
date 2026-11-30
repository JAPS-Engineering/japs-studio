/** Todos los eventos vigentes, para suscribirse con webcal. */
import type { APIRoute } from 'astro';
import { calendario, vigentes } from '../../lib/agenda';
import { site } from '../../data/site';

export const GET: APIRoute = () =>
  new Response(calendario(vigentes, site.url), { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
