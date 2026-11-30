/**
 * Avisa a los buscadores de IndexNow (Bing, que también alimenta a ChatGPT y
 * Copilot) qué páginas de eventos cambiaron. Se corre a mano, después de
 * desplegar, sobre el mismo dist/ que se publicó:
 *
 *   node scripts/indexnow.mjs            # muestra lo que enviaría
 *   node scripts/indexnow.mjs --enviar   # lo envía
 *
 * La clave es pública por diseño: prueba que quien avisa controla el dominio.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'dist');
const HOST = 'studio.japs.ing';

const key = existsSync(DIST) && readdirSync(DIST).find((file) => /^[0-9a-f]{32}\.txt$/.test(file))?.slice(0, 32);
if (!key) {
  console.error('Falta dist/ o su clave de IndexNow. Corre `npm run build` primero.');
  process.exit(1);
}

const urlList = readdirSync(DIST)
  .filter((file) => /^sitemap-\d+\.xml$/.test(file))
  .flatMap((file) => [...readFileSync(join(DIST, file), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url))
  .filter((url) => new URL(url).pathname.startsWith('/eventos'));

console.log(`${urlList.length} páginas de eventos:\n${urlList.join('\n')}`);
if (!process.argv.includes('--enviar')) {
  console.log('\nNo se envió nada. Agrega --enviar después de desplegar.');
} else if (urlList.length) {
  const response = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: HOST, key, keyLocation: `https://${HOST}/${key}.txt`, urlList }),
  });
  console.log(`IndexNow respondió ${response.status}.`);
  if (!response.ok) process.exit(1);
}
