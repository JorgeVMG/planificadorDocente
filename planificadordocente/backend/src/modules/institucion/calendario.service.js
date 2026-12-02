/**
 * SERVICIO: CALENDARIO DE LA INSTITUCIÓN
 * -----------------------------------------------------------------------------
 * La institución ve, en un solo calendario, lo que pasa en sus cursos:
 *
 *   eventos      → tabla eventos: los NACIONALES (feriados) y los
 *                  INSTITUCIONALES, que carga, edita y borra ella misma: actos
 *                  (patrios, aniversarios), jornadas, salidas... La institución
 *                  propone el día y los docentes planifican a partir de eso:
 *                  el evento aparece en la agenda de cada docente de la
 *                  escuela (agenda.service.js ya los incluye) y, si se pide,
 *                  les llega un aviso a la campanita.
 *   actividades  → temas, exámenes y entregas de TP con fecha que cargaron
 *                  los docentes en la planificación de sus materias.
 *   ausencias    → los días de clase de las licencias de sus docentes, con
 *                  suplente o clase suspendida (o sin resolver todavía).
 *
 * Qué NO se muestra: el motivo ni el detalle de las ausencias (el registro es
 * de uso personal del docente), las consignas de los exámenes, ni los eventos
 * personales de los docentes (turnos médicos, licencias...).
 *
 * La institución supervisa: las actividades y ausencias son de solo lectura.
 *
 * La base tiene triggers que exigen: ámbito institucional ⇒ institucion_id
 * cargado y profesor_id NULL. Este servicio siempre cumple esa regla.
 */

import { prisma } from "../../config/prisma.js";
import { SELECCION_LICENCIA } from "../licencias/licencias.forma.js";
import { expandirADias } from "../licencias/licencias.expandir.js";
import { notificar } from "../notificaciones/notificar.js";
import { ErrorDeInstitucion } from "./institucion.service.js";
import {
  textoAFecha,
  fechaATexto,
  finDelDiaArgentina,
  instanteArgentina,
  diaEnArgentina,
  horaEnArgentina,
} from "../../utils/fechas.js";

export const TIPOS_EVENTO_INSTITUCIONAL = ["acto", "jornada", "salida", "evento", "otro"];
const NOMBRE_TIPO = { acto: "Acto", jornada: "Jornada", salida: "Salida educativa", evento: "Evento", otro: "Evento" };

const SELECCION_EVENTO = {
  id: true,
  ambito: true,
  tipo: true,
  titulo: true,
  descripcion: true,
  fecha_inicio: true,
  fecha_fin: true,
};

// Materia, curso y docente titular: lo que identifica una actividad o una ausencia.
const SELECCION_CURSADA = {
  aula_id: true,
  materias: { select: { nombre: true } },
  aulas: { select: { nombre: true } },
  profesores_cursadas_profesor_idToprofesores: { select: { nombre: true, apellido: true } },
};

const nombreCompleto = (persona) => (persona ? `${persona.nombre} ${persona.apellido}` : null);
const fechaLegible = (texto) => texto.split("-").reverse().join("/");

/** Fila de eventos → forma de la API, con día y hora de Argentina. */
function aFormaEvento(ev) {
  const horaInicio = horaEnArgentina(ev.fecha_inicio);
  const horaFin = horaEnArgentina(ev.fecha_fin);
  const todoElDia = horaInicio === "00:00" && horaFin === "23:59";
  return {
    id: ev.id,
    ambito: ev.ambito,
    tipo: ev.tipo,
    titulo: ev.titulo,
    descripcion: ev.descripcion,
    fecha: diaEnArgentina(ev.fecha_inicio),
    fechaFin: diaEnArgentina(ev.fecha_fin),
    horaInicio: todoElDia ? null : horaInicio,
    horaFin: todoElDia ? null : horaFin,
    todoElDia,
    editable: ev.ambito === "institucional", // los nacionales no los toca la institución
  };
}

/** Datos validados del formulario → columnas de la tabla eventos. */
function aColumnas(datos) {
  const fechaFin = datos.fechaFin ?? datos.fecha;
  return {
    tipo: datos.tipo,
    titulo: datos.titulo,
    descripcion: datos.descripcion ?? null,
    fecha_inicio: instanteArgentina(datos.fecha, datos.horaInicio ?? "00:00"),
    fecha_fin: datos.horaFin ? instanteArgentina(fechaFin, datos.horaFin) : finDelDiaArgentina(fechaFin),
  };
}

/** GET /institucion/calendario?desde=&hasta= */
export async function verCalendario(institucionId, { desde, hasta }) {
  const enElRango = { gte: textoAFecha(desde), lte: textoAFecha(hasta) };

  const [eventos, actividades, licencias, aulas] = await Promise.all([
    prisma.eventos.findMany({
      where: {
        // Se solapa con el rango: empieza antes de que termine y termina después de que empiece.
        fecha_inicio: { lte: finDelDiaArgentina(hasta) },
        fecha_fin: { gte: instanteArgentina(desde, "00:00") },
        OR: [{ ambito: "nacional" }, { ambito: "institucional", institucion_id: institucionId }],
      },
      orderBy: [{ fecha_inicio: "asc" }, { id: "asc" }],
      select: SELECCION_EVENTO,
    }),
    prisma.actividades.findMany({
      where: {
        fecha: enElRango,
        actividad_referencia_id: null, // las variantes de IA son el mismo examen: no se repiten
        cursadas: { institucion_id: institucionId },
      },
      orderBy: [{ fecha: "asc" }, { id: "asc" }],
      select: { id: true, tipo: true, titulo: true, fecha: true, duracion_clases: true, cursadas: { select: SELECCION_CURSADA } },
    }),
    // Licencias de sus docentes que se superponen con el rango (se expanden a días abajo).
    prisma.licencias.findMany({
      where: { institucion_id: institucionId, fecha_desde: { lte: textoAFecha(hasta) }, fecha_hasta: { gte: textoAFecha(desde) } },
      select: SELECCION_LICENCIA,
    }),
    // Los cursos, para el filtro del calendario.
    prisma.aulas.findMany({
      where: { institucion_id: institucionId },
      orderBy: [{ anio_lectivo: "desc" }, { nombre: "asc" }, { turno: "asc" }],
      select: { id: true, nombre: true, turno: true, anio_lectivo: true },
    }),
  ]);

  return {
    desde,
    hasta,
    eventos: eventos.map(aFormaEvento),
    actividades: actividades.map((a) => ({
      id: a.id,
      tipo: a.tipo,
      titulo: a.titulo,
      fecha: fechaATexto(a.fecha),
      duracionClases: a.duracion_clases,
      aulaId: a.cursadas.aula_id,
      materia: a.cursadas.materias.nombre,
      curso: a.cursadas.aulas.nombre,
      docente: nombreCompleto(a.cursadas.profesores_cursadas_profesor_idToprofesores),
    })),
    // Un día por curso de cada licencia (sin motivo ni detalle: se ven en "Licencias").
    ausencias: expandirADias(licencias, { desde, hasta }).map((a) => ({
      id: a.id,
      fecha: a.fecha,
      aulaId: a.aulaId,
      materia: a.materia,
      curso: a.curso,
      docente: a.docente, // el docente de licencia
      resolucion: a.resolucion,
      suplente: a.suplente,
    })),
    aulas: aulas.map((a) => ({ id: a.id, nombre: a.nombre, turno: a.turno, anioLectivo: a.anio_lectivo })),
  };
}

/**
 * Deja un aviso en la campanita de cada docente que trabaja hoy en la
 * institución. Devuelve a cuántos se avisó. Nunca frena el guardado del
 * evento: si falla, se registra el error y se sigue.
 */
async function avisarADocentes(institucionId, evento, encabezado) {
  try {
    const [institucion, vinculos] = await Promise.all([
      prisma.instituciones.findUnique({ where: { id: institucionId }, select: { nombre: true } }),
      prisma.institucion_profesor.findMany({
        where: { institucion_id: institucionId, fecha_fin: null, profesores: { usuarios: { activo: true } } },
        select: { profesores: { select: { usuario_id: true } } },
      }),
    ]);
    const usuarios = [...new Set(vinculos.map((v) => v.profesores.usuario_id))];
    if (usuarios.length === 0) return 0;

    const cuando =
      evento.fechaFin !== evento.fecha
        ? `del ${fechaLegible(evento.fecha)} al ${fechaLegible(evento.fechaFin)}`
        : `el ${fechaLegible(evento.fecha)}${evento.todoElDia ? "" : ` de ${evento.horaInicio} a ${evento.horaFin}`}`;
    const titulo = `${encabezado}: ${NOMBRE_TIPO[evento.tipo] ?? "Evento"} "${evento.titulo}" ${cuando}`.slice(0, 150);
    const mensaje = [institucion?.nombre, evento.descripcion].filter(Boolean).join("\n");

    // Importante: campanita al instante y mail en el momento.
    return await notificar({ usuarios, tipo: "aviso", importancia: "alta", titulo, mensaje, enlace: "/docente/agenda" });
  } catch (error) {
    console.error("[calendario] no se pudo avisar a los docentes:", error.message);
    return 0;
  }
}

/** POST /institucion/calendario/eventos — evento institucional nuevo. */
export async function crearEvento(institucionId, { avisar, ...datos }) {
  const fila = await prisma.eventos.create({
    data: { ambito: "institucional", institucion_id: institucionId, profesor_id: null, ...aColumnas(datos) },
    select: SELECCION_EVENTO,
  });
  const evento = aFormaEvento(fila);
  const avisados = avisar ? await avisarADocentes(institucionId, evento, "Nuevo en el calendario") : 0;
  return { evento, avisados };
}

/** Busca un evento INSTITUCIONAL de esta institución; si no es suyo, 404. */
async function eventoPropio(institucionId, eventoId) {
  const fila = await prisma.eventos.findFirst({
    where: { id: eventoId, ambito: "institucional", institucion_id: institucionId },
    select: { id: true },
  });
  if (!fila) throw new ErrorDeInstitucion("El evento no existe", { status: 404 });
}

/** PUT /institucion/calendario/eventos/:id */
export async function editarEvento(institucionId, eventoId, { avisar, ...datos }) {
  await eventoPropio(institucionId, eventoId);
  const fila = await prisma.eventos.update({ where: { id: eventoId }, data: aColumnas(datos), select: SELECCION_EVENTO });
  const evento = aFormaEvento(fila);
  const avisados = avisar ? await avisarADocentes(institucionId, evento, "Cambió en el calendario") : 0;
  return { evento, avisados };
}

/** DELETE /institucion/calendario/eventos/:id */
export async function eliminarEvento(institucionId, eventoId) {
  await eventoPropio(institucionId, eventoId);
  await prisma.eventos.delete({ where: { id: eventoId } });
}
