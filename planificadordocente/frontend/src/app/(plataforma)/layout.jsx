/**
 * LAYOUT DEL GRUPO (plataforma)
 * -----------------------------------------------------------------------------
 * Envuelve TODAS las páginas de este grupo con la barra de navegación. Una
 * página nueva dentro de (plataforma)/ la hereda sola, sin importar nada.
 *
 * No lleva <html> ni <body>: eso vive solo en el layout raíz (app/layout.js).
 */

import LayoutPanel from "@/components/panel/LayoutPanel";

export default function LayoutPlataforma({ children }) {
  return <LayoutPanel tipo="superadmin">{children}</LayoutPanel>;
}
