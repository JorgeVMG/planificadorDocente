/**
 * /docente/ausencias → /docente/licencias
 * "Mis ausencias" pasó a ser "Mis licencias" (diseño 2026-11-20). Se deja la
 * ruta vieja redirigiendo para no romper enlaces de notificaciones anteriores.
 */

import { redirect } from "next/navigation";

export default function PaginaAusencias() {
  redirect("/docente/licencias");
}
