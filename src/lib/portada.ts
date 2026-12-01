/**
 * Destacados de /eventos: qué eventos, en qué orden, con qué forma, título y
 * foto. Se definen en la agenda interna y llegan en src/data/agenda/portada.json,
 * aparte de los eventos. Un destacado que ya no está o que terminó deja su lugar
 * a la próxima hackatón y, si no hay, al próximo evento con ficha.
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';
import { vigentes, type Evento } from './agenda';
import { CABEN, disposicion, tituloAutomatico, type Forma } from './portada-forma';

/** Fotos del sitio que se pueden elegir; «color» usa el color del tipo. */
const FOTOS: Record<string, string> = {
  infraestructura: 'hackaton-infraestructura', hack_construccion: 'hackaton-construccion',
  taller: 'taller', laboratorio: 'laboratorio', cocreacion: 'cocreacion', conversacion: 'conversacion', hardware: 'hardware', retrato: 'retrato',
  datos: 'relatio', seguridad: 'consenty', construccion: 'brixor', mineria: 'melian', campo: 'projectcheck', mar: 'sonicali',
};
const POR_DEFECTO = ['taller', 'laboratorio', 'cocreacion', 'hardware', 'conversacion', 'datos'];
const RESERVA = 4;
/** Fotos subidas desde la agenda: public/img/portada/<huella>.webp. */
const SUBIDAS = resolve(process.cwd(), process.env.AGENDA_FOTOS ?? 'public/img/portada');
const subida = (foto: string) => /^[0-9a-f]{16}$/.test(foto) && existsSync(resolve(SUBIDAS, `${foto}.webp`));

const portadaSchema = z
  .object({
    version: z.literal(1),
    titulo: z.string().max(60).regex(/^[^\u0000-\u001f\u007f‪-‮⁦-⁩]*$/),
    forma: z.enum(Object.keys(CABEN) as [Forma, ...Forma[]]),
    destacados: z.array(z.object({ slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/), foto: z.string().regex(/^([a-z_]{0,20}|[0-9a-f]{16})$/) }).strict()).max(4),
  })
  .strict();

const ARCHIVO = resolve(process.cwd(), process.env.AGENDA_PORTADA ?? 'src/data/agenda/portada.json');
const leida = portadaSchema.safeParse(existsSync(ARCHIVO) ? JSON.parse(readFileSync(ARCHIVO, 'utf8')) : { version: 1, titulo: '', forma: 'dos', destacados: [] });
if (!leida.success)
  throw new Error(`Los destacados no son válidos (${ARCHIVO}):\n${leida.error.issues.map((i) => `- ${i.path.join('.')}: ${i.message}`).join('\n')}`);

const { forma, titulo, destacados } = leida.data;
const elegidos = destacados.flatMap(({ slug, foto }) => {
  const evento = vigentes.find((e) => e.slug === slug);
  return evento ? [{ evento, foto }] : [];
});
const usados = new Set(elegidos.map(({ evento }) => evento.slug));
const suplentes = [...vigentes.filter((e) => e.tipo === 'hackaton'), ...vigentes.filter((e) => e.ficha && e.tipo !== 'hackaton')].filter((e) => !usados.has(e.slug));

const todos: { evento: Evento; foto: string }[] = [...elegidos, ...suplentes.map((evento) => ({ evento, foto: '' }))];
const caben = CABEN[forma];

export const paneles = (caben === 0 ? [] : todos.slice(0, caben + RESERVA)).map(({ evento, foto }, i) => {
  if (subida(foto)) return { evento, reserva: i >= caben, color: false, src: `/img/portada/${foto}.webp` };
  // Sin foto elegida, o con una que ya no existe, la que toca por el orden
  // Fondos editoriales ilustrativos para hackatones, no fotos oficiales.
  const fondo = evento.tipo === 'hackaton' && i < 2 ? ['infraestructura', 'hack_construccion'][i]! : POR_DEFECTO[i % POR_DEFECTO.length]!;
  const clave = foto === 'color' || foto in FOTOS ? foto : fondo;
  return { evento, reserva: i >= caben, color: clave === 'color', src: clave === 'color' ? '' : `/img/heros/${FOTOS[clave]}.jpg` };
});

const visibles = paneles.filter((p) => !p.reserva);
export const portada = {
  forma,
  caben,
  disposicion: disposicion(forma, visibles.length),
  titulo: titulo || tituloAutomatico(visibles.map((p) => p.evento.tipo)),
  automatico: !titulo,
};
