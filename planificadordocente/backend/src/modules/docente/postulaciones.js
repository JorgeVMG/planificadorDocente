/**
 * POSTULACIONES: en qué situación está un docente frente a una materia
 * -----------------------------------------------------------------------------
 * Funciones PURAS (sin base de datos), para poder probarlas con node --test.
 * Las usan docente.service.js ("Mis aulas → Explorar", /unirse) y sus pruebas.
 *
 * Desde la migración 011 un docente puede tener hasta DOS filas por materia en
 * solicitudes_cursada, una por tipo:
 *   - "titular":  quiere dar la materia. Si hoy la da otro, el pedido queda
 *                 "a futuro" (en espera) hasta que la materia quede libre.
 *   - "suplente": se ofrece para cubrirla cuando el titular falte o se tome
 *                 una licencia.
 *
 * `cursada` trae al menos { profesor_id, profesor_suplente_id }.
 * `fila` es su fila de ese tipo en solicitudes_cursada ({ estado, origen }) o null.
 */

/**
 * Situación para ser TITULAR:
 *   asignada   ya es su materia
 *   invitado   la institución lo invitó y espera su respuesta
 *   pendiente  pidió la materia (libre) y espera respuesta
 *   rechazada  le rechazaron el pedido (materia libre): puede pedirla otra vez
 *   disponible materia libre: puede postularse
 *   en_espera  la materia tiene docente y él se anotó "a futuro"
 *   ocupada    la materia tiene docente: puede anotarse a futuro
 */
export function situacionTitular(cursada, profesorId, fila) {
  if (cursada.profesor_id === profesorId) return "asignada";

  if (fila?.estado === "pendiente") {
    // ¿Quién está esperando a quién?
    if (fila.origen === "institucion") return "invitado";
    return cursada.profesor_id === null ? "pendiente" : "en_espera";
  }

  if (cursada.profesor_id !== null) return "ocupada";
  // Solo cuenta como "rechazada" si fue SU pedido el rechazado. Si él rechazó
  // una invitación, puede pedir la materia como cualquiera.
  if (fila?.estado === "rechazada" && fila.origen === "docente") return "rechazada";
  return "disponible";
}

/**
 * Situación para ser SUPLENTE:
 *   no_aplica  es el titular, o la materia no tiene titular (nadie a quien cubrir)
 *   fijo       ya es el suplente fijo de la materia
 *   aceptado   la institución lo aceptó como suplente (está vinculado), pero el
 *              suplente fijo es otro docente
 *   pendiente  se ofreció y espera respuesta
 *   rechazada  la institución no lo aceptó: puede volver a ofrecerse
 *   disponible puede ofrecerse
 */
export function situacionSuplente(cursada, profesorId, fila) {
  if (cursada.profesor_suplente_id === profesorId) return "fijo";
  if (cursada.profesor_id === profesorId || cursada.profesor_id === null) return "no_aplica";
  if (fila?.estado === "pendiente") return "pendiente";
  if (fila?.estado === "aceptada") return "aceptado";
  if (fila?.estado === "rechazada") return "rechazada";
  return "disponible";
}

/** De las filas de un docente para UNA materia, la del tipo pedido (o null). */
export function filaDeTipo(filas, tipo) {
  return filas.find((f) => (f.tipo ?? "titular") === tipo) ?? null;
}

/**
 * ¿La institución pasa los filtros de "Explorar"?
 *   { nivel: "tecnico" }  → solo ese nivel
 *   { libres: true }      → solo las que tienen al menos una materia sin docente
 */
export function cumpleFiltros(institucion, { nivel, libres } = {}) {
  if (nivel && institucion.nivel !== nivel) return false;
  if (libres && institucion.materiasLibres === 0) return false;
  return true;
}
