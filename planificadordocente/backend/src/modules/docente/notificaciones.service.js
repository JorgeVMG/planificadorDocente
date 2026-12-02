/**
 * SERVICIO: NOTIFICACIONES DEL DOCENTE (fachada)
 * -----------------------------------------------------------------------------
 * La bandeja ahora es común a docentes e instituciones y vive en
 * modules/notificaciones/bandeja.service.js. Este archivo se mantiene para
 * quien todavía lo importe; las rutas /api/v1/docente/notificaciones (las usa
 * la app móvil) siguen funcionando igual.
 */

export {
  listarNotificaciones,
  contarNoLeidas,
  marcarLeida,
  marcarTodasLeidas,
  verPreferencias,
  guardarPreferencias,
} from "../notificaciones/bandeja.service.js";
