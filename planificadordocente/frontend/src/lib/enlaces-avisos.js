/**
 * LINKS DE LA SECCIÓN AVISOS (función pura)
 * -----------------------------------------------------------------------------
 * El filtro de avisos vive en la URL: /institucion/avisos?anio=2025&mes=3&origen=docentes
 * Así cada filtro es un link común (sin estado en el navegador), el botón
 * "atrás" funciona y una notificación puede llevar directo a una pestaña.
 *
 * Los valores vacíos no se escriben: hrefAvisos("/docente/avisos", {}) → "/docente/avisos".
 * "propios" tampoco, porque es el origen por defecto.
 */

export function hrefAvisos(rutaBase, { anio, mes, origen, editar } = {}) {
  const parametros = new URLSearchParams();
  if (origen && origen !== "propios") parametros.set("origen", origen);
  if (anio) parametros.set("anio", String(anio));
  if (mes) parametros.set("mes", String(mes));
  if (editar) parametros.set("editar", String(editar));
  const consulta = parametros.toString();
  return consulta ? `${rutaBase}?${consulta}` : rutaBase;
}
