# PhotoPanel

Panel redondeado con una foto real y un scrim que oscurece donde va el texto.

## Cuándo usarlo
- Todo panel lleva una foto de producto, concepto o idea: personas trabajando con tecnología en contextos chilenos, o el producto en uso. Nunca formas 3D en CSS (esferas, cápsulas, anillos).
- `scrim--b` cuando el texto va abajo, `scrim--l` cuando va a la izquierda, `scrim--all` para un velo parejo.

## Markup
```html
<div class="rnd"><div class="rnd__clip"><img class="ph" src="/img/heros/melian.jpg" alt=""><i class="scrim scrim--b"></i></div>…</div>
```

## Reglas
- Radio `--r-panel` (40; 28 en móvil). El recorte va en `.rnd__clip`, no en `.rnd`: así las muescas (`Notch`) no se recortan.
- Mientras carga la foto se ve el degradado `--render-hi` → `--render-lo`.
- Fotos en `public/img/heros/`, 1600 px de ancho, JPG calidad 80. Los fondos editoriales de agenda y contacto reservan una zona de menor detalle para el texto y reajustan el punto focal en móvil con `object-position`. Las imágenes genéricas de hackatones son ilustrativas, no fotos oficiales de los eventos.
- Dirección fotográfica de agenda y contacto: estética documental de teléfono 1×, luz ambiental, color neutro, profundidad de campo amplia, gestos espontáneos y espacios cotidianos. Evitar posados publicitarios, estética cinematográfica, acabados plastificados y desenfoque artificial.
