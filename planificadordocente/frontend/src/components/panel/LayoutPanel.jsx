/**
 * LAYOUT DE LOS PANELES (superadmin, institución, docente y /cuenta)
 * -----------------------------------------------------------------------------
 * Barra superior fija (☰, marca, campanita y menú de usuario), menú lateral
 * plegable a la izquierda y el contenido de cada página sobre el fondo "hoja".
 * Verifica la sesión: si no corresponde, manda al login o al panel propio
 * (exigirUsuario). Todo lo que tiene estado vive en MarcoPanel (cliente).
 */

import { cookies } from "next/headers";
import { exigirUsuario } from "@/lib/sesion";
import { pedirApi } from "@/lib/api";
import { MENU_POR_TIPO, NOMBRE_DEL_PANEL } from "@/lib/menu";
import { COOKIE_MENU, HREF_NOTIFICACIONES, hrefDelPerfil } from "@/lib/panel";
import MarcoPanel from "@/components/panel/MarcoPanel";

export default async function LayoutPanel({ tipo, children }) {
  const usuario = await exigirUsuario(tipo, { permitirClaveTemporal: true });

  // Notificaciones sin leer (docente e institución; el superadmin no recibe).
  // Se calcula en el servidor: cuando una acción refresca la página, el
  // contador se actualiza en el mismo momento. Después lo mantiene al día la
  // conexión en vivo de la campanita.
  const conNotificaciones = tipo === "profesor" || tipo === "institucion";
  const conteo = conNotificaciones ? await pedirApi("/notificaciones/conteo") : null;
  const noLeidas = conteo?.ok ? conteo.datos.noLeidas : 0;

  // ¿El usuario dejó el menú plegado? (cookie que escribe MarcoPanel al tocar ☰)
  const menuPlegado = (await cookies()).get(COOKIE_MENU)?.value === "plegado";

  return (
    <MarcoPanel
      menu={MENU_POR_TIPO[tipo]}
      panel={NOMBRE_DEL_PANEL[tipo]}
      usuario={{ nombre: usuario.perfil?.nombre ?? usuario.email, email: usuario.email }}
      conNotificaciones={conNotificaciones}
      noLeidasIniciales={noLeidas}
      hrefNotificaciones={HREF_NOTIFICACIONES[tipo] ?? null}
      hrefPerfil={hrefDelPerfil(tipo)}
      menuPlegado={menuPlegado}
    >
      {children}
    </MarcoPanel>
  );
}
