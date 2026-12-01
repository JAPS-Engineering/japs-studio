/** Cómo se acomodan los destacados de /eventos. Sin dependencias: lo usan la
 *  página al construirse y el navegador cuando uno termina y entra otro. */
export const CABEN = { uno: 1, dos: 2, tres: 3, uno_dos: 3, ninguno: 0 } as const;
export type Forma = keyof typeof CABEN;

/** La forma pedida, o la que corresponde si quedan menos eventos que lugares. */
export function disposicion(forma: Forma, visibles: number): Forma | 'mitades' {
  if (visibles === 1) return 'uno';
  if (visibles === 2) return forma === 'tres' ? 'mitades' : 'dos';
  return forma;
}

export function tituloAutomatico(tipos: string[]): string {
  if (!tipos.every((tipo) => tipo === 'hackaton')) return tipos.length === 1 ? 'Evento destacado' : 'Eventos destacados';
  return tipos.length === 1 ? 'Próxima hackatón' : 'Próximas hackatones';
}
