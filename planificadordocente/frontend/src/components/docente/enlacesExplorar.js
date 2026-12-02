/**
 * LINKS DE "MIS AULAS → EXPLORAR"
 * -----------------------------------------------------------------------------
 * Todo el estado de Explorar vive en la dirección:
 *   ?vista=explorar&buscar=epet&nivel=tecnico&libres=1&ver=4
 *     buscar  texto del buscador
 *     nivel   primario | secundario | tecnico | superior | universitario
 *     libres  "1" = solo instituciones con materias sin docente
 *     ver     id de la institución elegida (muestra sus cursos)
 * Un solo lugar que arma esos links, para que ningún filtro se pierda al
 * cambiar otro. Sin "use client": lo usan componentes de servidor y de cliente.
 */

export const RUTA_EXPLORAR = "/docente/cursadas";

export function hrefExplorar({ buscar = "", nivel = "", libres = false, ver = "" } = {}) {
  const parametros = new URLSearchParams({ vista: "explorar" });
  if (buscar) parametros.set("buscar", buscar);
  if (nivel) parametros.set("nivel", nivel);
  if (libres) parametros.set("libres", "1");
  if (ver) parametros.set("ver", String(ver));
  return `${RUTA_EXPLORAR}?${parametros}`;
}
