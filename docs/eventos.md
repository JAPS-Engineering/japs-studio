# Agenda tech (/eventos)

Los eventos llegan como una instantánea en `src/data/agenda/eventos.json`. El sitio no consulta a ningún servidor: se publica lo que está en el repositorio.

- **Este repositorio es público.** La instantánea solo lleva los campos de `src/lib/agenda.ts`; un campo de más o un enlace que no sea http(s) rompe el build. No se edita a mano.
- **Actualizarla**: la exporta la agenda interna de JAPS, con el botón «Actualizar la página» o a mano con un PR. El botón deja un commit que solo toca los eventos y sus logos, y lanza el despliegue sin correr antes las pruebas (decisión 016 de japs-core): si la instantánea no es válida, el build falla y el sitio queda como estaba.
- **Logos**: `public/img/eventos/<huella>.webp`, recodificados por `scripts/logos-eventos.mjs` (sin metadatos). Los agrega y los retira la misma actualización; un logo que falta rompe el build. Sin logo se muestra el ícono del tipo.
- **Destacados**: `src/data/agenda/portada.json` dice qué eventos van arriba, en qué orden, con qué título, forma y foto (`src/lib/portada.ts`). Las fotos que se suben llegan a `public/img/portada/<huella>.webp`, ya recodificadas. Se definen en la agenda interna. Si uno termina o ya no está, entra el siguiente de la reserva, la próxima hackatón o el próximo evento con ficha; ocurre también en el navegador, entre un despliegue y otro.
- **Ficha**: un evento tiene página propia (`/eventos/<slug>`) si trae `bajada` y `descripcion`. Los demás aparecen en la lista y enlazan al organizador. Una ficha publicada no cambia de dirección.
- **Direcciones**: el índice es `/eventos/` (`eventos/index.html`). Por eso `build.format` es `preserve`: con `file` habría un `eventos.html` junto a la carpeta `eventos/`.
- **Agregar al calendario**: enlaces a Google y Outlook más el `.ics` (`enlacesCalendario` en `src/lib/agenda.ts`). Los de Outlook no están documentados por Microsoft: revisarlos si dejan de abrir el evento lleno.
- **Buscadores**: `Event` va solo en la ficha y solo si hay lugar y ciudad. Al terminar, siguen indexables las hackatones, competencias y conferencias; el resto lleva `unavailable_after`, pasa a `noindex` y sale del sitemap.
- **Menú**: «Eventos» aparece cuando hay algo publicado.

## Comandos

```sh
npm run check && npm run build
node --test scripts/check-eventos-build.test.mjs        # construye con instantáneas de prueba
AGENDA_DATOS=/ruta/otra.json AGENDA_AHORA=2026-12-01T12:00:00-03:00 npm run build
CHROMIUM=/ruta/a/chromium node scripts/og-eventos.mjs   # tarjetas para compartir
node scripts/indexnow.mjs                               # tras desplegar; --enviar para avisar
```
