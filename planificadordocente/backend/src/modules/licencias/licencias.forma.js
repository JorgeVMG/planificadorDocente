/**
 * FORMA DE UNA LICENCIA EN LA API (la comparten docente e institución)
 * -----------------------------------------------------------------------------
 * SELECCION_LICENCIA trae todo lo que muestran las dos pantallas: los cursos con
 * su resolución, el suplente y los horarios + año lectivo del curso (para
 * calcular los días de clase). aForma la pasa a camelCase.
 *
 * Ojo: incluye motivo y detalle. Lo ven el docente y su institución; el mural
 * NUNCA usa esta forma.
 */

import { fechaATexto } from "../../utils/fechas.js";
import { diasDeClase, feriadosNacionales } from "./licencias.dias.js";

export const SELECCION_CURSO = {
  id: true,
  cursada_id: true,
  resolucion: true,
  suplente_profesor_id: true,
  suplente_nombre: true,
  automatica: true,
  publicacion_id: true,
  profesores: { select: { nombre: true, apellido: true } }, // el suplente de la plataforma
  cursadas: {
    select: {
      aula_id: true,
      profesor_suplente_id: true,
      materias: { select: { nombre: true } },
      aulas: { select: { nombre: true, anio_lectivo: true } },
      horarios: { select: { dia_semana: true } },
    },
  },
};

export const SELECCION_LICENCIA = {
  id: true,
  profesor_id: true,
  institucion_id: true,
  fecha_desde: true,
  fecha_hasta: true,
  motivo: true,
  detalle: true,
  justificacion: true,
  observacion: true,
  fecha_solicitud: true,
  fecha_resolucion: true,
  instituciones: { select: { nombre: true } },
  profesores: { select: { nombre: true, apellido: true } },
  licencia_curso: { select: SELECCION_CURSO, orderBy: { id: "asc" } },
};

/** Nombre del suplente para mostrar (de la plataforma o escrito a mano), o null. */
export function nombreDelSuplente(curso) {
  if (curso.resolucion !== "suplente") return null;
  if (curso.profesores) return `${curso.profesores.nombre} ${curso.profesores.apellido}`;
  return curso.suplente_nombre ?? null;
}

/** Días de clase de un curso de la licencia (sin feriados, dentro de su año lectivo). */
export function diasDelCurso(curso, desde, hasta, feriados = feriadosNacionales(desde, hasta)) {
  return diasDeClase({
    desde,
    hasta,
    diasSemana: curso.cursadas.horarios.map((h) => h.dia_semana),
    anioLectivo: curso.cursadas.aulas.anio_lectivo ?? null,
    feriados,
  });
}

/**
 * ¿El docente todavía puede cancelarla? Solo si la institución no tocó nada:
 * justificación pendiente y ningún curso resuelto por ella (una suspensión
 * automática no cuenta como resolución de la institución).
 */
export const esCancelable = (fila) =>
  fila.justificacion === "pendiente" &&
  fila.licencia_curso.every((c) => c.resolucion === "pendiente" || c.automatica);

export function aForma(fila) {
  const desde = fechaATexto(fila.fecha_desde);
  const hasta = fechaATexto(fila.fecha_hasta);
  const feriados = feriadosNacionales(desde, hasta);
  return {
    id: fila.id,
    desde,
    hasta,
    motivo: fila.motivo,
    detalle: fila.detalle,
    justificacion: fila.justificacion,
    observacion: fila.observacion,
    fechaSolicitud: fila.fecha_solicitud,
    institucion: { id: fila.institucion_id, nombre: fila.instituciones.nombre },
    docente: { id: fila.profesor_id, nombre: `${fila.profesores.nombre} ${fila.profesores.apellido}` },
    cursos: fila.licencia_curso.map((c) => ({
      id: c.id,
      cursadaId: c.cursada_id,
      materia: c.cursadas.materias.nombre,
      aula: c.cursadas.aulas.nombre,
      resolucion: c.resolucion,
      automatica: c.automatica,
      suplente: nombreDelSuplente(c),
      suplenteProfesorId: c.suplente_profesor_id,
      dias: diasDelCurso(c, desde, hasta, feriados),
    })),
    cancelable: esCancelable(fila),
  };
}
