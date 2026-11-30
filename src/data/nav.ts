import { EVENTOS_PATH, fichas, vigentes } from '../lib/agenda';

/** Rutas del sitio. Los enlaces se escriben aquí una vez y los usan header, menú móvil, footer y CTAs. */
export const routes = {
  home: '/',
  portfolio: '/portafolio',
  contact: '/contacto',
  events: EVENTOS_PATH,
  howItWorks: '/#como-trabajamos',
  workWithUs: '/#que-es',
  about: '/#nosotros',
  faq: '/#a11',
} as const;

export type NavLink = { label: string; href: string };

/** Enlaces del sitio. En el header, Portafolio abre el panel de productos. */
export const navLinks: NavLink[] = [
  { label: 'Cómo funciona', href: routes.howItWorks },
  { label: 'Trabaja con nosotros', href: routes.workWithUs },
  { label: 'Portafolio', href: routes.portfolio },
  /* La agenda aparece cuando hay algo que mostrar. */
  ...(vigentes.length + fichas.length > 0 ? [{ label: 'Eventos', href: routes.events }] : []),
  { label: 'Nosotros', href: routes.about },
  { label: 'Preguntas', href: routes.faq },
];

/** El header (y su menú móvil) lleva menos: «Trabaja con nosotros» queda solo en el footer. */
export const headerLinks = navLinks.filter((link) => link.href !== routes.workWithUs);

/** Capacidades que se nombran en el footer y en el portafolio. */
export const capabilities = [
  'Software e inteligencia artificial',
  'Deep tech',
  'Hardware o IoT',
  'Robótica',
  'Automatización',
];
