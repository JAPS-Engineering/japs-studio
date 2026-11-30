/** El sitio tiene una sola lista desplegable: ningún otro archivo escribe un <select>. */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const archivos = (dir) => readdirSync(join(ROOT, dir), { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name));

test('solo Dropdown.astro escribe un <select>', () => {
  const con = [...archivos('src'), ...archivos('design-system/components')].filter((f) => /\.(astro|html)$/.test(f) && /<select[\s>]/.test(readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')));
  assert.deepEqual(con.map((f) => f.slice(ROOT.length + 1)), ['src/components/form/Dropdown.astro']);
});
