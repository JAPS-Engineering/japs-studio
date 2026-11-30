/**
 * Eventos tech (/eventos): lectura, reglas y textos, sin nada de Astro.
 *
 * Los datos llegan como una instantánea (src/data/agenda/eventos.json) que
 * exporta la agenda interna de JAPS; el sitio nunca consulta a otro servidor.
 * Este repositorio es público: el esquema es estricto, y un campo de más o un
 * enlace que no sea http(s) rompe el build en vez de publicarse.
 *
 * HOJA SIN DEPENDENCIAS de data/ ni de astro:*: la importa astro.config.mjs
 * para dejar fuera del sitemap lo que no se indexa.
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'astro/zod';

export const EVENTOS_PATH = '/eventos/';
const ZONA = 'America/Santiago';

const dia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const instante = z.string().regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2})?$/);
/** Texto de una línea: sin HTML posible de cerrar ni caracteres de control. */
const linea = (max: number) => z.string().max(max).regex(/^[^\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]*$/);
const enlace = z
  .string()
  .max(1000)
  .refine((valor) => {
    try {
      const url = new URL(valor);
      return /^https?:$/.test(url.protocol) && !url.username && !url.password && url.hostname.includes('.');
    } catch {
      return false;
    }
  }, 'debe ser un enlace http(s) público');

const eventoSchema = z
  .object({
    slug: z.string().max(140).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
    titulo: linea(300).min(1),
    tipo: z.enum(['hackaton', 'competencia', 'workshop', 'conferencia', 'charla', 'meetup', 'networking', 'lanzamiento', 'otro']),
    modalidad: z.enum(['presencial', 'en_linea', 'hibrida']),
    inicio: instante,
    fin: instante,
    cierre: z.union([dia, z.literal('')]),
    url: enlace,
    ciudad: linea(120),
    region: linea(120),
    lugar: linea(300),
    organizador: linea(200),
    /** Huella del logo: public/img/eventos/<huella>.webp. */
    logo: z.union([z.string().regex(/^[0-9a-f]{16}$/), z.literal('')]),
    costo: linea(120),
    participacion: z.enum(['individual', 'equipo', '']),
    equipo_min: z.number().int().positive().nullable(),
    equipo_max: z.number().int().positive().nullable(),
    bajada: z.union([linea(160).min(110), z.literal('')]),
    descripcion: z.union([z.string().min(400).max(4000), z.literal('')]),
    modificado: dia,
  })
  .strict();

const instantaneaSchema = z
  .object({ version: z.literal(1), generado: instante, eventos: z.array(eventoSchema) })
  .strict()
  .superRefine(({ eventos }, ctx) => {
    const vistos = new Set<string>();
    for (const { slug } of eventos) {
      if (vistos.has(slug)) ctx.addIssue({ code: 'custom', message: `slug repetido: ${slug}` });
      vistos.add(slug);
    }
  });

type Dato = z.infer<typeof eventoSchema>;

export interface Evento extends Dato {
  /** Tiene textos propios, y por eso página propia. */
  ficha: boolean;
  href: string;
  terminado: boolean;
  /** La página se ofrece a los buscadores. */
  indexable: boolean;
  /** Instante en que termina, para ocultarlo entre un despliegue y otro. */
  termina: string;
}

/* Lo que se sigue buscando después: la próxima edición de una hackatón o un
   congreso. Un meetup pasado no responde ninguna búsqueda. */
const PERDURAN = new Set<Dato['tipo']>(['hackaton', 'competencia', 'conferencia']);

export const TIPOS: Record<Dato['tipo'], { uno: string; varios: string; articulo: string }> = {
  hackaton: { uno: 'Hackatón', varios: 'Hackatones', articulo: 'una hackatón' },
  competencia: { uno: 'Competencia', varios: 'Competencias', articulo: 'una competencia' },
  workshop: { uno: 'Taller', varios: 'Talleres', articulo: 'un taller' },
  conferencia: { uno: 'Conferencia', varios: 'Conferencias', articulo: 'una conferencia' },
  charla: { uno: 'Charla', varios: 'Charlas', articulo: 'una charla' },
  meetup: { uno: 'Meetup', varios: 'Meetups', articulo: 'un meetup' },
  networking: { uno: 'Networking', varios: 'Networking', articulo: 'un encuentro de networking' },
  lanzamiento: { uno: 'Lanzamiento', varios: 'Lanzamientos', articulo: 'un lanzamiento' },
  otro: { uno: 'Evento', varios: 'Otros eventos', articulo: 'un evento' },
};

/** Desfase de Chile en un día dado («-03:00» en verano, «-04:00» en invierno). */
function desfase(fecha: string): string {
  const partes = new Intl.DateTimeFormat('en-US', { timeZone: ZONA, timeZoneName: 'longOffset' }).formatToParts(
    new Date(`${fecha}T15:00:00Z`),
  );
  return partes.find((parte) => parte.type === 'timeZoneName')?.value.replace('GMT', '') || '+00:00';
}

const suma = (fecha: string, dias: number) =>
  new Date(Date.parse(`${fecha}T00:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);

/** Término conocido, o el final del último día en Chile. */
function terminaEn(fin: string): string {
  if (fin.length > 10) return fin;
  const siguiente = suma(fin, 1);
  return `${siguiente}T00:00:00${desfase(siguiente)}`;
}

/** Para las pruebas: otra instantánea y otro momento. El despliegue no las define. */
const ARCHIVO = resolve(process.cwd(), process.env.AGENDA_DATOS ?? 'src/data/agenda/eventos.json');
export const ahora = process.env.AGENDA_AHORA ? new Date(process.env.AGENDA_AHORA) : new Date();

const leida = instantaneaSchema.safeParse(JSON.parse(readFileSync(ARCHIVO, 'utf8')));
if (!leida.success) {
  throw new Error(
    `La instantánea de eventos no es válida (${ARCHIVO}):\n` +
      leida.error.issues.map((issue) => `- ${issue.path.join('.')}: ${issue.message}`).join('\n'),
  );
}

/* Un logo que falta dejaría una imagen rota: se corta aquí. */
const LOGOS = resolve(process.cwd(), process.env.AGENDA_LOGOS ?? 'public/img/eventos');
for (const { slug, logo } of leida.data.eventos)
  if (logo && !existsSync(resolve(LOGOS, `${logo}.webp`))) throw new Error(`La instantánea de eventos no es válida: falta el logo ${logo} de ${slug}`);

export const logoSrc = (evento: { logo: string }) => (evento.logo ? `/img/eventos/${evento.logo}.webp` : undefined);

export const generado = leida.data.generado;

export const eventos: Evento[] = leida.data.eventos
  .map((dato) => {
    const termina = terminaEn(dato.fin);
    const terminado = Date.parse(termina) <= ahora.getTime();
    const ficha = Boolean(dato.bajada && dato.descripcion);
    return {
      ...dato,
      ficha,
      termina,
      terminado,
      href: `${EVENTOS_PATH}${dato.slug}`,
      indexable: ficha && (!terminado || PERDURAN.has(dato.tipo)),
    };
  })
  .sort((a, b) => a.inicio.localeCompare(b.inicio) || a.titulo.localeCompare(b.titulo, 'es'));

export const vigentes = eventos.filter((evento) => !evento.terminado);
export const fichas = eventos.filter((evento) => evento.ficha);
export const anteriores = fichas.filter((evento) => evento.terminado && evento.indexable).reverse();
/** Una ficha que expira sola: los buscadores la sueltan sin esperar otro despliegue. */
export const expira = (evento: Evento) => (PERDURAN.has(evento.tipo) ? undefined : evento.termina);

/* ------------------------------------------------------------------ *
 * Fechas. Las horas ya vienen con el desfase de Chile, así que se leen
 * del texto y nunca pasan por la zona horaria de quien construye.
 * ------------------------------------------------------------------ */

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

const partes = (valor: string) => {
  const [anio, mes, numero] = valor.slice(0, 10).split('-').map(Number) as [number, number, number];
  return { anio, mes: MESES[mes - 1]!, numero, semana: DIAS[new Date(Date.UTC(anio, mes - 1, numero)).getUTCDay()]! };
};
const mayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

export const diaNumero = (evento: Evento) => partes(evento.inicio).numero;
export const diaSemana = (evento: Evento) => partes(evento.inicio).semana;
export const mesDe = (evento: Evento) => {
  const { anio, mes } = partes(evento.inicio);
  return { clave: evento.inicio.slice(0, 7), nombre: mayuscula(mes), anio };
};

/** «30 de noviembre de 2026». */
export const fechaLarga = (valor: string) => {
  const { anio, mes, numero } = partes(valor);
  return `${numero} de ${mes} de ${anio}`;
};

const unDia = (evento: Evento) => evento.inicio.slice(0, 10) === evento.fin.slice(0, 10);

/** «sábado 5 de diciembre de 2026» o «5 y 6 de diciembre de 2026». */
export function cuando(evento: Evento): string {
  const a = partes(evento.inicio);
  const b = partes(evento.fin);
  if (unDia(evento)) return `${a.semana} ${fechaLarga(evento.inicio)}`;
  if (a.anio !== b.anio) return `del ${fechaLarga(evento.inicio)} al ${fechaLarga(evento.fin)}`;
  if (a.mes !== b.mes) return `del ${a.numero} de ${a.mes} al ${fechaLarga(evento.fin)}`;
  if (b.numero - a.numero === 1) return `${a.numero} y ${b.numero} de ${a.mes} de ${a.anio}`;
  return `del ${a.numero} al ${b.numero} de ${a.mes} de ${a.anio}`;
}

const hora = (valor: string) => (valor.length > 10 ? valor.slice(11, 16) : '');

/** «18:30 a 21:00 h», «18:30 h» o vacío. */
export function horario(evento: Evento): string {
  const desde = hora(evento.inicio);
  const hasta = hora(evento.fin);
  if (!desde) return '';
  return hasta && unDia(evento) ? `${desde} a ${hasta} h` : `${desde} h`;
}

/** «5 dic 2026», para títulos. */
export const fechaCorta = (valor: string) => {
  const { anio, mes, numero } = partes(valor);
  return `${numero} ${mes.slice(0, 3)} ${anio}`;
};

/* ------------------------------------------------------------------ *
 * Textos que se sostienen solos: es lo que un motor generativo cita.
 * ------------------------------------------------------------------ */

const sinPunto = (texto: string) => texto.replace(/[.\s]+$/, '');
export const gratis = (evento: Evento) => evento.costo.trim().toLowerCase() === 'gratis';

export function donde(evento: Evento): string {
  if (evento.modalidad === 'en_linea') return 'En línea';
  /* Las direcciones de algunas plataformas traen código postal, región y país. */
  const lugar = evento.lugar
    .replace(/\b\d{7}\b\s*/g, '')
    .replace(/(,\s*(Región( Metropolitana)?[^,]*|Chile))+$/i, '')
    .trim();
  const sitio = [lugar, evento.ciudad].filter(Boolean);
  /* Hay sedes que ya terminan en la ciudad: no se repite. */
  if (sitio.length === 2 && sitio[0]!.toLowerCase().includes(sitio[1]!.toLowerCase())) sitio.pop();
  return sitio.join(', ') || 'Chile';
}

export function equipo(evento: Evento): string {
  const { participacion, equipo_min: min, equipo_max: max } = evento;
  if (participacion === 'individual') return 'Individual';
  if (participacion !== 'equipo') return '';
  if (min && max) return min === max ? `En equipos de ${min}` : `En equipos de ${min} a ${max} personas`;
  if (max) return `En equipos de hasta ${max} personas`;
  return min ? `En equipos desde ${min} personas` : 'En equipo';
}

/** «Hack X es una hackatón presencial en Santiago, el 5 y 6 de diciembre de 2026. Es gratis.» */
export function enBreve(evento: Evento): string {
  const modo = { presencial: ' presencial', hibrida: ' híbrido', en_linea: ' en línea' }[evento.modalidad];
  const genero = /^una /.test(TIPOS[evento.tipo].articulo) ? modo.replace('híbrido', 'híbrida') : modo;
  const sitio = evento.modalidad === 'en_linea' ? '' : ` en ${evento.ciudad || 'Chile'}`;
  const fecha = cuando(evento);
  const preposicion = fecha.startsWith('del ') ? '' : 'el ';
  const inicio = horario(evento) ? `, desde las ${hora(evento.inicio)} h` : '';
  const verbo = evento.terminado ? 'fue' : 'es';
  const costo = evento.terminado ? '' : gratis(evento) ? ' La entrada es gratis.' : evento.costo ? ` Costo: ${sinPunto(evento.costo).toLowerCase()}.` : '';
  return `${sinPunto(evento.titulo)} ${verbo} ${TIPOS[evento.tipo].articulo}${genero}${sitio}, ${preposicion}${fecha}${inicio}.${costo}`;
}

const lista = (items: string[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} y ${items.at(-1)}`;

/** Respuesta directa y fechada a «qué eventos tech hay en Chile». */
export function resumen(): string {
  const fecha = fechaLarga(generado);
  if (vigentes.length === 0) return `Al ${fecha} no hay eventos publicados. La agenda se revisa cada semana.`;
  const ciudades = [...new Set(vigentes.map((evento) => evento.ciudad).filter(Boolean))];
  const sitios = ciudades.length === 0 ? 'Chile' : ciudades.length <= 3 ? lista(ciudades) : `${ciudades.length} ciudades de Chile`;
  const cuantos = vigentes.length === 1 ? 'hay 1 evento tech publicado' : `hay ${vigentes.length} eventos tech publicados`;
  const proxima = vigentes.find((evento) => evento.tipo === 'hackaton');
  const frase = proxima ? ` La próxima hackatón es ${sinPunto(proxima.titulo)}: ${cuando(proxima)}${proxima.ciudad ? `, en ${proxima.ciudad}` : ''}.` : '';
  return `Al ${fecha} ${cuantos} en ${sitios}.${frase}`;
}

/** Corta en una palabra y marca el corte. */
export function cortar(texto: string, max: number): string {
  if (texto.length <= max) return texto;
  const corte = texto.slice(0, max - 1);
  return `${corte.slice(0, Math.max(corte.lastIndexOf(' '), max - 20)).replace(/[\s,.:;–-]+$/, '')}…`;
}

/** Título de la pestaña: 65 caracteres con la fecha, que lo hace único entre ediciones. */
export function tituloSeo(evento: Evento): string {
  const fecha = ` · ${fechaCorta(evento.inicio)}`;
  return `${cortar(sinPunto(evento.titulo), 65 - fecha.length)}${fecha}`;
}

/** Precio inequívoco en pesos; undefined si el texto no lo es. */
export function precio(evento: Evento): number | undefined {
  if (gratis(evento)) return 0;
  const cifra = evento.costo.trim().match(/^\$\s?(\d{1,3}(?:\.\d{3})+|\d{3,7})(?:\s?CLP)?$/)?.[1];
  return cifra ? Number(cifra.replace(/\./g, '')) : undefined;
}

/** Enlace al organizador, con la procedencia. */
export function enlaceOrganizador(evento: Evento): string {
  const url = new URL(evento.url);
  url.searchParams.set('utm_source', 'studio.japs.ing');
  return url.href;
}

/** Qué mostrar junto a una ficha: primero lo del mismo tipo, siempre vigente. */
export const relacionados = (evento: Evento): Evento[] =>
  vigentes
    .filter((otro) => otro.ficha && otro.slug !== evento.slug)
    .sort((a, b) => Number(b.tipo === evento.tipo) - Number(a.tipo === evento.tipo) || a.inicio.localeCompare(b.inicio))
    .slice(0, 3)
    .sort((a, b) => a.inicio.localeCompare(b.inicio));

/* ------------------------------------------------------------------ *
 * Calendario (RFC 5545).
 * ------------------------------------------------------------------ */

const textoIcs = (valor: string) =>
  valor.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n|\r/g, '\\n');
const utcIcs = (valor: string | number) => `${new Date(valor).toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`;
const diaIcs = (valor: string) => valor.slice(0, 10).replace(/-/g, '');

/** Ninguna línea pasa de 75 octetos; la continuación empieza con un espacio. */
function plegar(texto: string): string {
  const lineas: string[] = [];
  let actual = '';
  for (const caracter of texto) {
    if (Buffer.byteLength(actual + caracter) > (lineas.length ? 74 : 75)) {
      lineas.push(actual);
      actual = '';
    }
    actual += caracter;
  }
  return [...lineas, actual].join('\r\n ');
}

/** Cuándo ocupa el calendario. Sin hora de término en un evento de varios días, va como días completos, con el
 *  término exclusivo; sin hora de término el mismo día, dura dos horas. */
function tramo(evento: Evento): { todoElDia: boolean; desde: string; hasta: string } {
  const conHora = evento.inicio.length > 10 && (evento.fin.length > 10 || unDia(evento));
  if (!conHora) return { todoElDia: true, desde: evento.inicio.slice(0, 10), hasta: suma(evento.fin.slice(0, 10), 1) };
  const fin = evento.fin.length > 10 ? evento.fin : Date.parse(evento.inicio) + 2 * 3_600_000;
  const iso = (valor: string | number) => `${new Date(valor).toISOString().slice(0, 19)}Z`;
  return { todoElDia: false, desde: iso(evento.inicio), hasta: iso(fin) };
}

export function calendario(lista: readonly Evento[], origen: string): string {
  const lineas = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//JAPS Studio//Agenda tech//ES', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Agenda tech Chile'];
  for (const evento of lista) {
    const { todoElDia, desde, hasta } = tramo(evento);
    const pagina = evento.ficha ? new URL(evento.href, origen).href : evento.url;
    lineas.push(
      'BEGIN:VEVENT',
      `UID:${evento.slug}@studio.japs.ing`,
      `DTSTAMP:${utcIcs(generado)}`,
      ...(todoElDia
        ? [`DTSTART;VALUE=DATE:${diaIcs(desde)}`, `DTEND;VALUE=DATE:${diaIcs(hasta)}`]
        : [`DTSTART:${utcIcs(desde)}`, `DTEND:${utcIcs(hasta)}`]),
      `SUMMARY:${textoIcs(evento.titulo)}`,
      `LOCATION:${textoIcs(donde(evento))}`,
      `DESCRIPTION:${textoIcs([evento.bajada, pagina].filter(Boolean).join('\n'))}`,
      `URL:${pagina}`,
      'END:VEVENT',
    );
  }
  return `${[...lineas, 'END:VCALENDAR'].map(plegar).join('\r\n')}\r\n`;
}

/**
 * Enlaces que abren el evento ya lleno en cada calendario web. Son direcciones
 * comunes: nadie recibe datos si la persona no elige esa opción. Las de Outlook
 * no están documentadas por Microsoft (su vía oficial es el .ics, que siempre
 * queda como respaldo) y cambian en el celular: por eso la variante móvil.
 */
export function enlacesCalendario(evento: Evento, origen: string) {
  const { todoElDia, desde, hasta } = tramo(evento);
  const pagina = new URL(evento.href, origen).href;
  const detalle = [evento.bajada, pagina].filter(Boolean).join('\n\n');
  /* encodeURIComponent y no URLSearchParams: Outlook muestra los «+» tal cual. */
  const armar = (base: string, datos: Record<string, string>) =>
    `${base}&${Object.entries(datos).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`;
  const google = (valor: string) => valor.replace(/[-:]/g, '');
  const outlook = (host: string, movil: boolean) =>
    armar(`https://${host}/calendar/${movil ? '0/deeplink/compose?path=%2Fcalendar%2Faction%2Fcompose&' : 'action/compose?'}rru=addevent`, {
      startdt: desde,
      enddt: hasta,
      ...(todoElDia ? { allday: 'true' } : {}),
      /* Outlook corta el título en un «&» aunque vaya codificado. */
      subject: evento.titulo.replace(/&/g, '＆'),
      location: donde(evento),
      body: detalle,
    });
  return {
    google: armar('https://calendar.google.com/calendar/render?action=TEMPLATE', {
      text: evento.titulo,
      dates: `${google(desde)}/${google(hasta)}`,
      ...(todoElDia ? {} : { ctz: ZONA }),
      location: donde(evento),
      details: detalle,
    }),
    outlook: outlook('outlook.live.com', false),
    outlookMovil: outlook('outlook.live.com', true),
    empresa: outlook('outlook.office.com', false),
    empresaMovil: outlook('outlook.office.com', true),
  };
}

/** La fecha para leerla de lejos: «18–20», «diciembre 2026», «viernes a domingo». */
export function fechaGrande(evento: Evento): { dias: string; mes: string; detalle: string; largo: boolean } {
  const a = partes(evento.inicio);
  const b = partes(evento.fin);
  if (unDia(evento)) return { dias: String(a.numero), mes: `${a.mes} ${a.anio}`, detalle: a.semana, largo: false };
  const detalle = `${a.semana} a ${b.semana}`;
  if (a.mes === b.mes && a.anio === b.anio) return { dias: `${a.numero}–${b.numero}`, mes: `${a.mes} ${a.anio}`, detalle, largo: false };
  const corto = (x: typeof a) => `${x.numero} ${x.mes.slice(0, 3)}`;
  return { dias: `${corto(a)} – ${corto(b)}`, mes: a.anio === b.anio ? String(a.anio) : `${a.anio} – ${b.anio}`, detalle, largo: true };
}
