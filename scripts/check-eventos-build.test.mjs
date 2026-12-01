/** Construye el sitio con instantáneas de prueba y revisa lo publicado.
 *  No usa dist/: cada caso sale a una carpeta temporal. */
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const AHORA = '2026-11-30T15:00:00-03:00';
const temporales = [];
after(() => temporales.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const BAJADA = 'Hack Sur reúne a equipos que construyen prototipos de software para la pesca artesanal, con mentorías y una demostración final.';
const DESCRIPCION = `${'Hack Sur es una hackatón para equipos que quieren resolver problemas de la pesca artesanal con software. '.repeat(4)}\n\nSegundo párrafo con «comillas» & signos.`;

const evento = (cambios = {}) => ({
  slug: 'hack-sur-2026', titulo: 'Hack Sur 2026', tipo: 'hackaton', modalidad: 'presencial',
  inicio: '2026-12-05T10:00:00-03:00', fin: '2026-12-06T18:00:00-03:00', cierre: '2026-12-01',
  url: 'https://luma.com/sur', ciudad: 'Temuco', region: 'La Araucanía', lugar: 'Universidad de La Frontera',
  organizador: 'Comunidad Sur', logo: '', costo: 'Gratis', participacion: 'equipo', equipo_min: 2, equipo_max: 5,
  bajada: BAJADA, descripcion: DESCRIPCION, modificado: '2026-11-28', ...cambios,
});

function construir(eventos, { valido = true, extra = {}, portada } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'eventos-'));
  temporales.push(dir);
  writeFileSync(join(dir, 'datos.json'), JSON.stringify({ version: 1, generado: '2026-11-30T10:00:00-03:00', eventos, ...extra }));
  if (portada) writeFileSync(join(dir, 'portada.json'), JSON.stringify({ version: 1, titulo: '', forma: 'dos', destacados: [], ...portada }));
  mkdirSync(join(dir, 'logos'));
  writeFileSync(join(dir, 'logos', 'abcdef0123456789.webp'), '');
  try {
    execFileSync(join(ROOT, 'node_modules/.bin/astro'), ['build', '--outDir', join(dir, 'dist')], {
      cwd: ROOT,
      stdio: 'pipe',
      env: { ...process.env, AGENDA_DATOS: join(dir, 'datos.json'), AGENDA_LOGOS: join(dir, 'logos'), AGENDA_PORTADA: join(dir, 'portada.json'), AGENDA_FOTOS: join(dir, 'logos'), AGENDA_AHORA: AHORA, ASTRO_TELEMETRY_DISABLED: '1' },
    });
  } catch (error) {
    if (!valido) return { fallo: `${error.stdout}${error.stderr}` };
    throw new Error(`${error.stdout}${error.stderr}`);
  }
  if (!valido) return { fallo: '' };
  const ruta = (archivo) => join(dir, 'dist', archivo);
  const leer = (archivo) => readFileSync(ruta(archivo), 'utf8');
  return {
    leer,
    existe: (archivo) => existsSync(ruta(archivo)),
    ficha: (slug) => leer(`eventos/${slug}.html`),
    nodos: (html) => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'],
    sitemap: () => readdirSync(join(dir, 'dist')).filter((f) => /^sitemap-\d/.test(f)).map(leer).join(''),
  };
}
const tipo = (nodos, nombre) => nodos.find((nodo) => nodo['@type'] === nombre);

describe('agenda con eventos', () => {
  const sitio = construir([
    evento(),
    evento({ slug: 'solo-lista-2026', titulo: 'Solo en la lista', tipo: 'meetup', bajada: '', descripcion: '', inicio: '2026-12-02T18:30:00-03:00', fin: '2026-12-02', costo: '' }),
    evento({ slug: 'ataque-2026', tipo: 'competencia', titulo: 'Hack </script><script>alert(1)</script> "x"', organizador: '<img src=x onerror=alert(1)>', costo: '$12.000' }),
    evento({ slug: 'sin-hora-2026', titulo: 'Conferencia de día completo con un nombre bastante largo que no cabe en la pestaña del navegador', tipo: 'conferencia', inicio: '2026-12-10', fin: '2026-12-12', costo: 'Desde 1 UF', organizador: '' }),
    evento({ slug: 'en-linea-2026', titulo: 'Taller en línea', tipo: 'workshop', modalidad: 'en_linea', lugar: '', ciudad: '', region: '' }),
    evento({ slug: 'pasado-hack-2026', titulo: 'Hack pasada', inicio: '2026-11-20', fin: '2026-11-21' }),
    evento({ slug: 'pasado-meetup-2026', titulo: 'Meetup pasado', tipo: 'meetup', inicio: '2026-11-20', fin: '2026-11-20' }),
  ]);
  const indice = sitio.leer('eventos/index.html');

  test('el índice trae todo lo vigente en el HTML y responde con fecha', () => {
    for (const texto of ['Hack Sur 2026', 'Solo en la lista', 'Taller en línea', 'Al 30 de noviembre de 2026 hay 5 eventos'])
      assert.ok(indice.includes(texto), texto);
    assert.ok(!indice.includes('Meetup pasado'));
    assert.match(indice, /La próxima hackatón es Hack Sur 2026: 5 y 6 de diciembre de 2026, en Temuco\./);
    assert.match(indice, /data-filtros hidden/); // sin JavaScript no hay filtros que no funcionen
  });

  test('el índice no marca eventos: enumera solo las fichas propias', () => {
    const nodos = sitio.nodos(indice);
    assert.equal(tipo(nodos, 'Event'), undefined);
    assert.equal(tipo(nodos, 'WebPage'), undefined);
    const urls = tipo(nodos, 'CollectionPage').mainEntity.itemListElement.map((item) => item.url);
    assert.ok(urls.includes('https://studio.japs.ing/eventos/hack-sur-2026'));
    assert.ok(!urls.some((url) => /solo-lista|pasado-meetup/.test(url)));
  });

  test('la ficha declara el evento con el desfase de Chile y sin afirmar disponibilidad', () => {
    const e = tipo(sitio.nodos(sitio.ficha('hack-sur-2026')), 'Event');
    assert.equal(e.startDate, '2026-12-05T10:00:00-03:00');
    assert.equal(e.endDate, '2026-12-06T18:00:00-03:00');
    assert.deepEqual(e.location.address, { '@type': 'PostalAddress', addressLocality: 'Temuco', addressRegion: 'La Araucanía', addressCountry: 'CL' });
    assert.deepEqual(e.organizer, { '@type': 'Organization', name: 'Comunidad Sur' });
    assert.deepEqual([e.offers.price, e.offers.priceCurrency, e.offers.availability], ['0', 'CLP', undefined]);
    assert.equal(e.isAccessibleForFree, true);
  });

  test('lo desconocido se omite', () => {
    const dia = tipo(sitio.nodos(sitio.ficha('sin-hora-2026')), 'Event');
    assert.deepEqual([dia.startDate, dia.endDate, dia.offers, dia.organizer], ['2026-12-10', '2026-12-12', undefined, undefined]);
    assert.equal(tipo(sitio.nodos(sitio.ficha('ataque-2026')), 'Event').offers.price, '12000');
    const enLinea = sitio.nodos(sitio.ficha('en-linea-2026'));
    assert.equal(tipo(enLinea, 'Event'), undefined);
    assert.ok(tipo(enLinea, 'WebPage'));
  });

  test('un título con HTML no ejecuta nada', () => {
    for (const html of [indice, sitio.ficha('ataque-2026')]) {
      /* Dentro de un atributo entre comillas, `<` es texto: se mira lo que queda fuera. */
      const fuera = html.replace(/"[^"]*"/g, '""');
      for (const peligro of ['<script>alert(1)', '<img src=x']) {
        const i = fuera.indexOf(peligro);
        assert.equal(i, -1, fuera.slice(Math.max(0, i - 150), i + 60));
      }
    }
    assert.equal(tipo(sitio.nodos(sitio.ficha('ataque-2026')), 'Event').name, 'Hack </script><script>alert(1)</script> "x"');
    assert.ok(!sitio.leer('eventos/feed.xml').includes('<script>'));
  });

  test('sin descripción propia no hay página: la fila lleva al organizador', () => {
    assert.ok(!sitio.existe('eventos/solo-lista-2026.html'));
    assert.match(indice, /href="https:\/\/luma\.com\/sur\?utm_source=studio\.japs\.ing"[^>]*rel="noopener"/);
  });

  test('lo terminado sigue en línea, lo dice y solo perdura lo que se vuelve a buscar', () => {
    const hack = sitio.ficha('pasado-hack-2026');
    const meetup = sitio.ficha('pasado-meetup-2026');
    assert.match(hack, /data-terminado>\s*Este evento ya terminó/);
    assert.match(hack, /content="index, follow/);
    assert.match(meetup, /content="noindex/);
    assert.match(indice, /Ediciones anteriores[\s\S]*Hack pasada/);
    const mapa = sitio.sitemap();
    assert.ok(mapa.includes('/eventos/pasado-hack-2026<'));
    assert.ok(!mapa.includes('pasado-meetup'));
    assert.match(mapa, /eventos\/hack-sur-2026<\/loc><lastmod>2026-11-28/);
  });

  test('lo que no perdura expira solo en los buscadores', () => {
    assert.match(sitio.ficha('en-linea-2026'), /unavailable_after: 2026-12-06T18:00:00-03:00/);
    assert.ok(!sitio.ficha('hack-sur-2026').includes('unavailable_after'));
  });

  test('el título cabe, lleva la fecha y no se repite', () => {
    const titulos = ['hack-sur-2026', 'sin-hora-2026', 'ataque-2026'].map((slug) => sitio.ficha(slug).match(/<title>([^<]*)/)[1]);
    assert.equal(titulos[0], 'Hack Sur 2026 · 5 dic 2026');
    assert.ok(titulos[1].length <= 65 && titulos[1].endsWith('… · 10 dic 2026'), titulos[1]);
    assert.equal(new Set(titulos).size, 3);
  });

  test('el calendario es válido: líneas cortas, horas en UTC y UID estable', () => {
    const ics = sitio.leer('eventos/hack-sur-2026.ics');
    assert.match(ics, /UID:hack-sur-2026@studio\.japs\.ing\r\n/);
    assert.match(ics, /DTSTART:20261205T130000Z\r\nDTEND:20261206T210000Z\r\n/);
    assert.match(sitio.leer('eventos/sin-hora-2026.ics'), /DTSTART;VALUE=DATE:20261210\r\nDTEND;VALUE=DATE:20261213\r\n/);
    for (const linea of sitio.leer('eventos/eventos.ics').split('\r\n')) assert.ok(Buffer.byteLength(linea) <= 75, linea);
    assert.ok(!sitio.leer('eventos/eventos.ics').includes('pasado'));
  });

  test('el menú abre el evento ya lleno en Google y Outlook, y siempre deja el .ics', () => {
    const enlaces = (slug) => {
      const menu = sitio.ficha(slug).match(/<details class="mcal"[\s\S]*?<\/details>/)[0];
      const a = (k) => menu.match(new RegExp(`data-k="${k}"[^>]*><a ([^>]*)>`))[1];
      const url = (attrs, nombre = 'href') => new URL(attrs.match(new RegExp(`(?:^| )${nombre}="([^"]*)"`))[1].replace(/&#38;|&amp;/g, '&').replace(/&#34;|&quot;/g, '"'), 'https://studio.japs.ing');
      return { menu, google: url(a('google')), outlook: url(a('outlook')), movil: url(a('outlook'), 'data-movil'), empresa: url(a('empresa')), apple: a('apple'), ics: a('ics') };
    };
    const sur = enlaces('hack-sur-2026');
    assert.equal(sur.google.origin + sur.google.pathname, 'https://calendar.google.com/calendar/render');
    const g = Object.fromEntries(sur.google.searchParams);
    assert.deepEqual([g.action, g.text, g.dates, g.ctz, g.location], ['TEMPLATE', 'Hack Sur 2026', '20261205T130000Z/20261206T210000Z', 'America/Santiago', 'Universidad de La Frontera, Temuco']);
    assert.match(g.details, /https:\/\/studio\.japs\.ing\/eventos\/hack-sur-2026$/);
    const o = Object.fromEntries(sur.outlook.searchParams);
    assert.deepEqual([sur.outlook.host, sur.outlook.pathname, o.rru, o.startdt, o.enddt, o.allday], ['outlook.live.com', '/calendar/action/compose', 'addevent', '2026-12-05T13:00:00Z', '2026-12-06T21:00:00Z', undefined]);
    assert.deepEqual([sur.movil.pathname, sur.movil.searchParams.get('path'), sur.movil.searchParams.get('rru')], ['/calendar/0/deeplink/compose', '/calendar/action/compose', 'addevent']);
    assert.equal(sur.empresa.host, 'outlook.office.com');
    assert.ok(!/\+/.test(sur.outlook.search), 'Outlook muestra los + tal cual');
    assert.match(sur.apple, /href="\/eventos\/hack-sur-2026\.ics"/);
    assert.match(sur.ics, /download="hack-sur-2026\.ics"/);
    /* Días completos: término exclusivo y sin zona, para que nadie lo vea corrido un día. */
    const dia = enlaces('sin-hora-2026');
    assert.deepEqual([dia.google.searchParams.get('dates'), dia.google.searchParams.get('ctz')], ['20261210/20261213', null]);
    assert.deepEqual(['startdt', 'enddt', 'allday'].map((k) => dia.outlook.searchParams.get(k)), ['2026-12-10', '2026-12-13', 'true']);
    /* Un título con HTML y signos llega entero y no rompe el enlace. */
    assert.equal(enlaces('ataque-2026').google.searchParams.get('text'), 'Hack </script><script>alert(1)</script> "x"');
  });

  test('la entrada dice la fecha completa a quien no la ve, y las cuentas no quedan escritas', () => {
    const html = sitio.ficha('hack-sur-2026');
    assert.match(html, /<time datetime="2026-12-05T10:00:00-03:00"><span class="vh">5 y 6 de diciembre de 2026<\/span><span aria-hidden="true">/);
    assert.match(html, /class="ent__dias">5–6<\/b>/);
    assert.ok(!/Faltan \d|Quedan \d/.test(html.replace(/<script[\s\S]*?<\/script>/g, '')));
  });

  test('JSON y llms.txt llevan lo vigente; llms.txt, solo fichas propias', () => {
    const datos = JSON.parse(sitio.leer('eventos/eventos.json'));
    assert.equal(datos.eventos.length, 5);
    assert.match(datos.eventos.find((e) => e.titulo === 'Hack Sur 2026').en_breve, /^Hack Sur 2026 es una hackatón presencial en Temuco, el 5 y 6 de diciembre de 2026, desde las 10:00 h\. La entrada es gratis\.$/);
    const llms = sitio.leer('llms.txt');
    assert.match(llms, /## Eventos tech en Chile/);
    assert.ok(llms.includes('/eventos/hack-sur-2026') && !llms.includes('Solo en la lista') && !llms.includes('Meetup pasado'));
  });

  test('se llega desde el menú y el pie de todas las páginas', () => {
    for (const pagina of ['index.html', 'portafolio.html', 'contacto.html'])
      assert.equal((sitio.leer(pagina).match(/href="\/eventos\/"/g) ?? []).length, 3, pagina); // menú, menú móvil y pie
  });

  test('cada página tiene su título, su descripción y un solo JSON-LD', () => {
    const titulos = new Set();
    for (const pagina of ['eventos/index.html', 'eventos/hack-sur-2026.html', 'eventos/ataque-2026.html', 'eventos/sin-hora-2026.html', 'eventos/en-linea-2026.html']) {
      const html = sitio.leer(pagina);
      const titulo = html.match(/<title>([^<]*)/)[1].replace(/&[a-z#0-9]+;/g, 'x');
      const descripcion = html.match(/<meta name="description" content="([^"]*)"/)[1].replace(/&[a-z#0-9]+;/g, 'x');
      assert.ok(titulo.length <= 65 && !titulos.has(titulo), titulo);
      assert.ok(descripcion.length >= 110 && descripcion.length <= 165, `${pagina}: ${descripcion.length}`);
      assert.equal((html.match(/application\/ld\+json/g) ?? []).length, 1);
      const nodos = sitio.nodos(html);
      assert.equal(nodos.filter((n) => ['WebPage', 'CollectionPage'].includes(n['@type'])).length, 1, pagina);
      const ids = new Set(nodos.map((n) => n['@id']));
      for (const [, id] of JSON.stringify(nodos).matchAll(/\{"@id":"([^"]+)"\}/g)) assert.ok(ids.has(id), `${pagina}: ${id}`);
      const imagen = html.match(/property="og:image" content="https:\/\/studio\.japs\.ing\/([^"]+)/)[1];
      assert.ok(sitio.existe(imagen), imagen);
      assert.equal((html.match(/<h1/g) ?? []).length, 1, pagina);
      titulos.add(titulo);
    }
  });

  test('las direcciones son las que sirve GitHub Pages y las demás páginas no se mueven', () => {
    assert.ok(sitio.existe('eventos/index.html') && !sitio.existe('eventos.html'));
    assert.ok(sitio.existe('portafolio.html') && sitio.existe('contacto.html'));
    assert.match(indice, /rel="canonical" href="https:\/\/studio\.japs\.ing\/eventos\/"/);
    assert.match(sitio.ficha('hack-sur-2026'), /rel="canonical" href="https:\/\/studio\.japs\.ing\/eventos\/hack-sur-2026"/);
  });
});

test('sin eventos el sitio se construye y la agenda no se indexa ni se enlaza', () => {
  const sitio = construir([]);
  assert.match(sitio.leer('eventos/index.html'), /noindex/);
  assert.match(sitio.leer('eventos/index.html'), /No hay eventos publicados/);
  assert.ok(!sitio.sitemap().includes('/eventos/'));
  assert.ok(!sitio.leer('index.html').includes('/eventos/'));
  assert.ok(!sitio.leer('llms.txt').includes('Eventos tech'));
});

test('con logo se muestra; sin logo, el ícono del tipo; y el logo es del organizador, no del evento', () => {
  const sitio = construir([evento({ logo: 'abcdef0123456789' }), evento({ slug: 'sin-logo-2026', tipo: 'workshop', titulo: 'Sin logo' })]);
  const indice = sitio.leer('eventos/index.html');
  assert.match(indice, /<img src="\/img\/eventos\/abcdef0123456789\.webp" alt="Logo de Comunidad Sur"/);
  assert.match(indice, /ev-logo--icono" data-color="workshop"[^>]*>\s*<svg[^>]*>\s*<use href="#i-ev-workshop"/);
  const e = tipo(sitio.nodos(sitio.ficha('hack-sur-2026')), 'Event');
  assert.equal(e.organizer.logo, 'https://studio.japs.ing/img/eventos/abcdef0123456789.webp');
  assert.equal(e.image, undefined);
  assert.equal(tipo(sitio.nodos(sitio.ficha('sin-logo-2026')), 'Event').organizer.logo, undefined);
});

test('los logos se recodifican: sin metadatos, cuadrados, y uno malo no deja nada a medias', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'logos-'));
  temporales.push(dir);
  const { default: sharp } = await import('sharp');
  const raiz = join(dir, 'sitio');
  mkdirSync(join(raiz, 'scripts'), { recursive: true });
  writeFileSync(join(raiz, 'scripts/logos-eventos.mjs'), readFileSync(join(ROOT, 'scripts/logos-eventos.mjs'), 'utf8'));
  symlinkSync(join(ROOT, 'node_modules'), join(raiz, 'node_modules'));
  const correr = (archivos) => {
    const origen = mkdtempSync(join(dir, 'crudos-'));
    for (const [nombre, datos] of Object.entries(archivos)) writeFileSync(join(origen, nombre), datos);
    return spawnSync('node', ['scripts/logos-eventos.mjs', origen], { cwd: raiz, encoding: 'utf8' });
  };
  const foto = await sharp({ create: { width: 400, height: 200, channels: 3, background: '#c33' } })
    .withExif({ IFD0: { Copyright: 'SECRETO' }, IFD3: { GPSLatitude: '33/1 26/1 0/1' } }).jpeg().toBuffer();
  assert.ok(foto.includes('SECRETO'));
  assert.notEqual(correr({ ['a'.repeat(16)]: foto, ['b'.repeat(16)]: Buffer.from('<svg/>') }).status, 0);
  assert.ok(!existsSync(join(raiz, 'public/img/eventos')));
  assert.notEqual(correr({ '..%2fx': foto }).status, 0);
  assert.equal(correr({ ['a'.repeat(16)]: foto }).status, 0);
  const salida = readFileSync(join(raiz, 'public/img/eventos', `${'a'.repeat(16)}.webp`));
  const meta = await sharp(salida).metadata();
  assert.deepEqual([meta.format, meta.width, meta.height, meta.exif], ['webp', 192, 192, undefined]);
  assert.ok(!salida.includes('SECRETO'));
});

describe('una instantánea inválida rompe el build', () => {
  for (const [caso, eventos] of [
    ['un campo de más', [{ ...evento(), registrado_por: 'alguien' }]],
    ['un enlace javascript:', [evento({ url: 'javascript:alert(1)' })]],
    ['un enlace con credenciales', [evento({ url: 'https://a:b@ejemplo.cl/' })]],
    ['un logo que no está', [evento({ logo: '0000000000000000' })]],
    ['un logo con ruta', [evento({ logo: '../../secreto' })]],
    ['un slug con barras', [evento({ slug: '../fuera' })]],
    ['dos slugs iguales', [evento(), evento()]],
    ['caracteres que invierten el texto', [evento({ titulo: 'Hack ‮ Sur' })]],
  ])
    test(caso, () => assert.match(construir(eventos, { valido: false }).fallo, /instantánea de eventos no es válida/));
});

describe('destacados', () => {
  const meetup = evento({ slug: 'meetup-2026', titulo: 'Meetup Sur', tipo: 'meetup', inicio: '2026-12-03', fin: '2026-12-03' });
  const charla = evento({ slug: 'charla-2026', titulo: 'Charla Sur', tipo: 'charla', bajada: '', descripcion: '', inicio: '2026-12-04', fin: '2026-12-04' });
  const todos = [meetup, charla, evento()];
  const ver = (portada, eventos = todos) => {
    const html = construir(eventos, { portada }).leer('eventos/index.html');
    const bloque = html.match(/<section class="ev-hacks"[\s\S]*?<\/section>/)?.[0] ?? '';
    const paneles = [...bloque.matchAll(/<article[^>]*>[\s\S]*?<\/article>/g)].map(([p]) => ({
      titulo: p.match(/<h3[^>]*>([^<]*)/)[1],
      oculto: / hidden/.test(p.slice(0, p.indexOf('>'))),
      foto: p.match(/\/img\/heros\/(\w+)\.jpg/)?.[1] ?? 'color',
    }));
    return { titulo: bloque.match(/<h2[^>]*>([^<]*)/)?.[1], disposicion: bloque.match(/data-disposicion="(\w+)"/)?.[1], paneles, visibles: paneles.filter((p) => !p.oculto).map((p) => p.titulo) };
  };

  test('sin elegir nada: las hackatones primero y después lo que tiene ficha', () => {
    const r = ver(undefined);
    assert.deepEqual([r.titulo, r.disposicion, r.visibles], ['Eventos destacados', 'dos', ['Hack Sur 2026', 'Meetup Sur']]);
    assert.equal(ver(undefined, [evento()]).titulo, 'Próxima hackatón');
  });
  test('se respeta lo elegido: orden, título, forma y foto', () => {
    const r = ver({ titulo: 'No te los pierdas', forma: 'uno_dos', destacados: [{ slug: 'charla-2026', foto: 'mar' }, { slug: 'hack-sur-2026', foto: 'color' }, { slug: 'meetup-2026', foto: '' }] });
    assert.deepEqual([r.titulo, r.disposicion], ['No te los pierdas', 'uno_dos']);
    assert.deepEqual(r.paneles.map((p) => [p.titulo, p.foto, p.oculto]), [['Charla Sur', 'sonicali', false], ['Hack Sur 2026', 'color', false], ['Meetup Sur', 'cocreacion', false]]);
  });
  test('lo que no cabe queda en reserva, y lo que ya no está se completa solo', () => {
    const r = ver({ forma: 'uno', destacados: [{ slug: 'ya-no-esta', foto: '' }, { slug: 'meetup-2026', foto: '' }] });
    assert.deepEqual([r.visibles, r.paneles.map((p) => p.titulo)], [['Meetup Sur'], ['Meetup Sur', 'Hack Sur 2026']]);
  });
  test('si quedan menos eventos que lugares, la forma se ajusta', () => {
    assert.equal(ver({ forma: 'tres' }, [evento(), meetup]).disposicion, 'mitades');
    assert.equal(ver({ forma: 'uno_dos' }, [evento(), meetup]).disposicion, 'dos');
    assert.equal(ver({ forma: 'tres' }, [evento()]).disposicion, 'uno');
  });
  test('toda la tarjeta lleva al mismo lugar que su botón, y solo el botón recibe el foco', () => {
    const html = construir(todos, { portada: { forma: 'tres' } }).leer('eventos/index.html');
    const tarjetas = html.match(/<article class="stage ev-panel[\s\S]*?<\/article>/g);
    assert.equal(tarjetas.length, 2);
    const sinFicha = construir([charla], { portada: { destacados: [{ slug: 'charla-2026', foto: '' }] } }).leer('eventos/index.html').match(/<article class="stage ev-panel[\s\S]*?<\/article>/g);
    for (const t of [...tarjetas, ...sinFicha]) {
      const [capa] = t.match(/<a class="ev-panel__a"[^>]*>/);
      const [boton] = t.match(/<a[^>]*class="cta[^>]*>/);
      const href = (a) => a.match(/href="([^"]*)"/)[1];
      assert.equal(href(capa), href(boton));
      assert.equal(/target="_blank"/.test(capa), /target="_blank"/.test(boton));
      assert.ok(/tabindex="-1"/.test(capa) && /aria-hidden="true"/.test(capa) && !/tabindex/.test(boton));
    }
  });
  test('sin destacados no hay bloque', () => assert.equal(ver({ forma: 'ninguno' }).titulo, undefined));
  test('una foto subida se muestra, y si falta se usa la que toca', () => {
    const html = construir(todos, { portada: { destacados: [{ slug: 'meetup-2026', foto: 'abcdef0123456789' }, { slug: 'hack-sur-2026', foto: '0000000000000000' }] } }).leer('eventos/index.html');
    assert.ok(html.includes('/img/portada/abcdef0123456789.webp') && !html.includes('/img/portada/0000000000000000.webp'));
  });
  test('una foto desconocida no rompe la página', () => assert.equal(ver({ destacados: [{ slug: 'meetup-2026', foto: 'inventada' }] }).paneles[0].foto, 'taller'));
  test('el título no puede traer HTML activo', () => {
    const html = construir(todos, { portada: { titulo: '<script>alert(1)</script>' } }).leer('eventos/index.html');
    assert.ok(!html.includes('<script>alert(1)'));
  });
  test('una portada con otra forma se rechaza', () => {
    for (const portada of [{ forma: 'cuatro' }, { titulo: 'x'.repeat(61) }, { sobra: 1 }, { destacados: Array(5).fill({ slug: 'a', foto: '' }) }, { destacados: [{ slug: 'a', foto: '../../x' }] }])
      assert.match(construir(todos, { portada, valido: false }).fallo, /Los destacados no son válidos/);
  });
});
