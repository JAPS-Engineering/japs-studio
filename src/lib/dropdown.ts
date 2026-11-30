/**
 * Dropdown: lista propia sobre un <select> nativo (patrón «select-only
 * combobox» de WAI-ARIA). El <select> sigue en la página: guarda el valor, lo
 * envía el formulario y, sin JavaScript, es lo que se ve.
 *
 * El foco nunca sale del botón; la opción activa va en aria-activedescendant.
 * Si otro código cambia `select.value`, avisa con `new Event('dd:sync')`.
 */
const MARGEN = 12;
let abierto: (() => void) | null = null;

export function dropdown(raiz: HTMLElement): void {
  const select = raiz.querySelector('select');
  const boton = raiz.querySelector<HTMLButtonElement>('.dd__btn');
  const valor = raiz.querySelector<HTMLElement>('.dd__v');
  const lista = raiz.querySelector<HTMLUListElement>('.dd__list');
  if (!select || !boton || !valor || !lista || raiz.dataset.dd === 'listo') return;
  raiz.dataset.dd = 'listo';

  const base = select.id;
  const opciones = [...select.options].map((opcion, i) => {
    const li = document.createElement('li');
    li.className = 'dd__op';
    li.id = `${base}-op-${i}`;
    li.setAttribute('role', 'option');
    if (opcion.disabled) li.setAttribute('aria-disabled', 'true');
    const texto = document.createElement('span');
    texto.textContent = opcion.label;
    li.append(texto, raiz.querySelector<HTMLTemplateElement>('template')!.content.cloneNode(true));
    lista.append(li);
    return li;
  });
  const habilitada = (i: number) => !select.options[i]?.disabled;

  // La etiqueta del campo nombra al botón y a la lista; pulsarla lleva el foco al botón
  const etiqueta = select.labels?.[0];
  if (etiqueta) {
    etiqueta.id ||= `${base}-l`;
    boton.setAttribute('aria-labelledby', etiqueta.id);
    lista.setAttribute('aria-labelledby', etiqueta.id);
    etiqueta.addEventListener('click', (e) => {
      if (raiz.contains(e.target as Node)) return;
      e.preventDefault();
      boton.focus();
    });
  }
  select.tabIndex = -1;
  select.setAttribute('aria-hidden', 'true');
  // La validación del formulario enfoca el <select>: el foco pasa al botón
  select.addEventListener('focus', () => boton.focus());
  boton.hidden = false;

  let activa = -1;
  const estaAbierta = () => !lista.hidden;

  const marcar = (i: number) => {
    activa = i;
    opciones.forEach((li, n) => li.classList.toggle('is-active', n === i));
    if (i < 0) boton.removeAttribute('aria-activedescendant');
    else {
      boton.setAttribute('aria-activedescendant', opciones[i]!.id);
      // Solo desplaza la lista, nunca la página
      const li = opciones[i]!;
      if (li.offsetTop < lista.scrollTop) lista.scrollTop = li.offsetTop - 6;
      else if (li.offsetTop + li.offsetHeight > lista.scrollTop + lista.clientHeight) lista.scrollTop = li.offsetTop + li.offsetHeight - lista.clientHeight + 6;
    }
  };

  const sincronizar = () => {
    const i = select.selectedIndex;
    valor.textContent = select.options[i]?.label ?? '';
    boton.classList.toggle('is-empty', !select.value);
    opciones.forEach((li, n) => li.setAttribute('aria-selected', String(n === i)));
    boton.disabled = select.disabled;
    for (const a of ['aria-invalid', 'aria-describedby', 'aria-required']) {
      const v = select.getAttribute(a) ?? (a === 'aria-required' && select.required ? 'true' : null);
      if (v === null) boton.removeAttribute(a);
      else boton.setAttribute(a, v);
    }
  };

  const cerrar = () => {
    lista.hidden = true;
    boton.setAttribute('aria-expanded', 'false');
    raiz.classList.remove('is-open', 'is-up');
    marcar(-1);
    if (abierto === cerrar) abierto = null;
  };

  const abrir = () => {
    if (boton.disabled) return;
    abierto?.();
    abierto = cerrar;
    lista.hidden = false;
    lista.style.maxHeight = '';
    raiz.classList.add('is-open');
    boton.setAttribute('aria-expanded', 'true');
    // Se abre hacia donde cabe; si no cabe en ninguno, hacia el lado más amplio y con scroll
    const r = boton.getBoundingClientRect();
    const abajo = innerHeight - r.bottom - MARGEN * 2;
    const arriba = r.top - MARGEN * 2;
    const alto = lista.scrollHeight;
    const sube = alto > abajo && arriba > abajo;
    raiz.classList.toggle('is-up', sube);
    lista.style.maxHeight = `${Math.max(140, Math.min(alto + 2, sube ? arriba : abajo, 360))}px`;
    marcar(Math.max(0, select.selectedIndex));
  };

  const elegir = (i: number) => {
    if (i < 0 || !habilitada(i)) return;
    const cambia = select.selectedIndex !== i;
    select.selectedIndex = i;
    sincronizar();
    cerrar();
    if (!cambia) return;
    select.dispatchEvent(new Event('input', { bubbles: true }));
    select.dispatchEvent(new Event('change', { bubbles: true }));
  };

  const mover = (desde: number, paso: 1 | -1) => {
    for (let i = desde + paso; i >= 0 && i < opciones.length; i += paso) if (habilitada(i)) return i;
    return Math.max(0, Math.min(desde, opciones.length - 1));
  };

  // Escribir salta a la opción que empieza así, sin distinguir tildes ni mayúsculas
  const plano = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  let buscado = '';
  let reloj = 0;
  const buscar = (letra: string) => {
    clearTimeout(reloj);
    reloj = window.setTimeout(() => (buscado = ''), 600);
    buscado += plano(letra);
    const repetida = [...buscado].every((c) => c === buscado[0]);
    const clave = repetida ? buscado[0]! : buscado;
    const desde = Math.max(activa, 0) + (repetida ? 1 : 0);
    for (let n = 0; n < opciones.length; n++) {
      const i = (desde + n) % opciones.length;
      if (habilitada(i) && plano(select.options[i]!.label).startsWith(clave)) return marcar(i);
    }
  };

  boton.addEventListener('click', () => (estaAbierta() ? cerrar() : abrir()));
  boton.addEventListener('keydown', (e) => {
    const { key } = e;
    const letra = key.length === 1 && key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey;
    if (!estaAbierta()) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' ', 'Home', 'End'].includes(key) || letra) {
        e.preventDefault();
        abrir();
        if (key === 'Home') marcar(mover(-1, 1));
        if (key === 'End') marcar(mover(opciones.length, -1));
        if (letra) buscar(key);
      }
      return;
    }
    if (key === 'Tab') return elegir(activa); // como el nativo: confirma y sigue
    if (key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      return cerrar();
    }
    if (key === 'Enter' || (key === ' ' && !buscado) || (key === 'ArrowUp' && e.altKey)) {
      e.preventDefault();
      return elegir(activa);
    }
    const destino: Record<string, () => number> = {
      ArrowDown: () => mover(activa, 1),
      ArrowUp: () => mover(activa, -1),
      Home: () => mover(-1, 1),
      End: () => mover(opciones.length, -1),
      PageDown: () => mover(Math.min(activa + 9, opciones.length - 1), 1),
      PageUp: () => mover(Math.max(activa - 9, 0), -1),
    };
    if (destino[key]) {
      e.preventDefault();
      marcar(destino[key]!());
    } else if (letra || key === ' ') {
      e.preventDefault();
      buscar(key);
    }
  });
  boton.addEventListener('blur', () => cerrar());

  const indice = (e: Event) => opciones.indexOf((e.target as Element).closest<HTMLLIElement>('.dd__op')!);
  // Pulsar en la lista no le quita el foco al botón
  lista.addEventListener('mousedown', (e) => e.preventDefault());
  lista.addEventListener('click', (e) => {
    e.preventDefault();
    elegir(indice(e));
  });
  lista.addEventListener('pointermove', (e) => {
    const i = indice(e);
    if (i >= 0 && i !== activa && habilitada(i)) marcar(i);
  });

  select.addEventListener('change', sincronizar);
  select.addEventListener('dd:sync', sincronizar);
  select.form?.addEventListener('reset', () => setTimeout(sincronizar));
  addEventListener('pageshow', sincronizar); // volver atrás restaura el valor del formulario
  new MutationObserver(sincronizar).observe(select, { attributes: true, attributeFilter: ['aria-invalid', 'aria-describedby', 'disabled', 'required'] });
  sincronizar();
}

export const dropdowns = (): void => document.querySelectorAll<HTMLElement>('.dd').forEach(dropdown);
