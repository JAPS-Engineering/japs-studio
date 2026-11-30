/**
 * Tarjetas para compartir de la agenda: una del índice y una por tipo de
 * evento, porque los eventos cambian cada semana. Se corre a mano y los JPG se
 * versionan:
 *
 *   CHROMIUM=/ruta/a/chromium node scripts/og-eventos.mjs
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CHROMIUM = process.env.CHROMIUM ?? 'chromium';
const foto = `data:image/jpeg;base64,${readFileSync(resolve(ROOT, 'public/img/heros/taller.jpg')).toString('base64')}`;
const sprite = readFileSync(resolve(ROOT, 'src/components/site/IconSprite.astro'), 'utf8');
const logo = sprite.match(/<g id="logo-g">[\s\S]*?<\/defs>/)[0].replace('</defs>', '');

const TARJETAS = {
  eventos: 'Hackatones y eventos tech en Chile', 'eventos-hackaton': 'Hackatón en Chile', 'eventos-competencia': 'Competencia tech en Chile',
  'eventos-workshop': 'Taller tech en Chile', 'eventos-conferencia': 'Conferencia tech en Chile', 'eventos-charla': 'Charla tech en Chile',
  'eventos-meetup': 'Meetup tech en Chile', 'eventos-networking': 'Encuentro tech en Chile', 'eventos-lanzamiento': 'Lanzamiento tech en Chile', 'eventos-otro': 'Evento tech en Chile',
};

const pagina = (titulo) => `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Sora:wght@400;500&display=block">
<style>*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;background:#020304;color:#f2f5f4;font-family:Sora,sans-serif;position:relative;overflow:hidden}
.f{position:absolute;inset:32px;border-radius:40px;background:linear-gradient(90deg,#020304F0 0%,#020304C0 45%,#02030440 100%),url(${foto}) center/cover}
.c{position:absolute;inset:80px 96px;display:flex;flex-direction:column;justify-content:space-between}
svg{width:260px;overflow:visible;--logo-knock:#020304;--logo-studio:#6adcdc}h1{font-weight:400;font-size:76px;line-height:1.06;letter-spacing:-.04em;max-width:820px}p{font-size:24px;color:#6adcdc;margin-bottom:22px}</style>
<div class="f"></div><div class="c"><svg viewBox="138 110 724 200">${logo}</svg><div><p>studio.japs.ing/eventos</p><h1>${titulo}</h1></div></div>`;

mkdirSync(resolve(ROOT, 'public/img/og'), { recursive: true });
for (const [nombre, titulo] of Object.entries(TARJETAS)) {
  const tmp = resolve(ROOT, `.og-${nombre}.html`);
  const png = resolve(ROOT, `.og-${nombre}.png`);
  writeFileSync(tmp, pagina(titulo));
  try {
    execFileSync(CHROMIUM, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1200,630', `--screenshot=${png}`, '--virtual-time-budget=5000', `file://${tmp}`], { stdio: 'ignore' });
    /* La captura directa en JPG sale corrupta: PNG y luego JPG. */
    await sharp(png).resize(1200, 630, { fit: 'cover', position: 'top' }).jpeg({ quality: 82 }).toFile(resolve(ROOT, `public/img/og/${nombre}.jpg`));
  } finally {
    rmSync(tmp, { force: true });
    rmSync(png, { force: true });
  }
  console.log(`✓ public/img/og/${nombre}.jpg`);
}
