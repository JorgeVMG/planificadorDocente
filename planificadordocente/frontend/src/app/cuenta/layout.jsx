/**
 * LAYOUT DE /cuenta — compartido por los TRES tipos de cuenta
 * -----------------------------------------------------------------------------
 * Los otros paneles saben de antemano qué tipo de usuario los usa
 * (<LayoutPanel tipo="profesor">). /cuenta no: la usan todos. Por eso este
 * layout primero averigua quién es y le pasa SU tipo a LayoutPanel, así cada
 * uno ve su propia barra de navegación.
 *
 * Está fuera de los grupos (docente), (institucion) y (plataforma) a propósito:
 * no pertenece a ninguno.
 */

import { redirect } from "next/navigation";
import { obtenerUsuario } from "@/lib/sesion";
import LayoutPanel from "@/components/panel/LayoutPanel";

export default async function LayoutCuenta({ children }) {
  const usuario = await obtenerUsuario();
  if (!usuario) redirect("/login?siguiente=/cuenta");

  return <LayoutPanel tipo={usuario.tipo}>{children}</LayoutPanel>;
}