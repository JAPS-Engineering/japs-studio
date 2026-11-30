/**
 * Prepara los logos de la agenda: lee los originales de una carpeta (un archivo
 * por huella, sin extensión) y deja public/img/eventos/<huella>.webp.
 *
 * Recodificar no es solo por peso: el repositorio es público y un original
 * puede traer metadatos (la ubicación de una foto) o no ser una imagen. Si uno
 * falla, no se escribe ninguno.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const LADO = 192; // se muestra a 64–96, con margen para pantallas densas
const [origen] = process.argv.slice(2);
const destino = resolve(dirname(fileURLToPath(import.meta.url)), '../public/img/eventos');
const listos = [];

for (const huella of readdirSync(origen)) {
  if (!/^[0-9a-f]{16}$/.test(huella)) throw new Error(`Nombre inesperado: ${huella}`);
  const datos = readFileSync(join(origen, huella));
  const { width, height, format } = await sharp(datos, { limitInputPixels: 50_000_000 }).metadata();
  if (!['png', 'jpeg', 'webp', 'gif', 'heif'].includes(format)) throw new Error(`${huella}: formato ${format}`);
  // Los apaisados (afiches de Meetup) vienen con bandas negras arriba y abajo: se recortan antes de encuadrar
  let imagen = sharp(datos, { limitInputPixels: 50_000_000 }).rotate();
  const recorte = await sharp(datos).rotate().trim({ threshold: 12 }).toBuffer({ resolveWithObject: true }).catch(() => null);
  if (recorte && recorte.info.height < height * 0.8 && recorte.info.width > width * 0.9) imagen = sharp(recorte.data);
  listos.push([huella, await imagen.resize(LADO, LADO, { fit: 'cover', position: sharp.strategy.attention }).webp({ quality: 84 }).toBuffer()]);
}

mkdirSync(destino, { recursive: true });
for (const [huella, datos] of listos) writeFileSync(join(destino, `${huella}.webp`), datos);
console.log(`${listos.length} logos en public/img/eventos/`);
