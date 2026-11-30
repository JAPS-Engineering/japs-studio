# Dropdown

Lista desplegable propia, para elegir una opción entre varias. Reemplaza a la lista del navegador en todo el sitio.

## Cuándo usarlo
- Con más de cinco opciones, o cuando no hay espacio para mostrarlas todas. Con cinco o menos, `ChoiceField`.
- Campo de formulario (56 px, radio 20) dentro de `SelectField`; píldora de 48 (`dd--pill`) en filtros.
- No es un menú de navegación: para enlaces está el panel del header.

## Markup
Lo genera `src/components/form/Dropdown.astro`, el único lugar del sitio que escribe un `<select>`. La conducta está en `src/lib/dropdown.ts`.

- El `<select class="inp dd__sel">` sigue en la página: guarda el valor y lo envía el formulario. Sin JavaScript es lo que se ve.
- El botón `.dd__btn` es un `combobox` y la lista `.dd__list`, un `listbox`. El foco queda siempre en el botón.
- La etiqueta es un `<label for>` del `<select>`.
- Si otro código cambia `select.value`, después lanza `new Event('dd:sync')`.

## Reglas
- La opción activa (cursor o teclado) va sobre `step`; la elegida lleva un visto en agua. Nunca el azul del navegador.
- Se abre hacia donde cabe y, si no cabe entera, con scroll propio (360 px como máximo).
- Teclado: flechas, Inicio, Fin, Re Pág y Av Pág mueven; Enter, Espacio o Tab eligen; Escape cierra sin cambiar; escribir salta a la opción.
