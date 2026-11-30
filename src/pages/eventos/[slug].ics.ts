/** El evento como archivo de calendario, para «Agregar a mi calendario». */
import type { APIRoute, GetStaticPaths } from 'astro';
import { calendario, fichas, type Evento } from '../../lib/agenda';
import { site } from '../../data/site';

export const getStaticPaths: GetStaticPaths = () =>
  fichas.map((evento) => ({ params: { slug: evento.slug }, props: { evento } }));

export const GET: APIRoute = ({ props }) =>
  new Response(calendario([props.evento as Evento], site.url), { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
