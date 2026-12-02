/**
 * SERVICIO: AGENDA DEL DOCENTE (requisito "organizar horarios")
 * -----------------------------------------------------------------------------
 * Además de sus clases fijas de cada semana (horarios de las cursadas), el
 * docente ve en su agenda, día por día:
 *
 *   eventos        → tabla eventos (esquema v2), como la vista v_agenda_profesor:
 *                    nacionales + de sus instituciones + PERSONALES. Los
 *                    personales (salidas, turnos médicos, licencias...) los
 *                    carga, edita y borra él mismo.
 *   actividades    → temas, exámenes y TP con fecha de la planificación de
 *                    sus materias (tabla actividades). Se agendan desde la
 *                    planificación o desde el calendario, y viven en un solo lugar.
 *   ausencias      → los días de clase de sus licencias (y los que cubre como
 *                    suplente), expandidos con licencias/licencias.expandir.js.
 *
 * Fechas: eventos.fecha_inicio / fecha_fin son DATETIME (instantes en UTC);
 * actividades.fecha y licencias.fecha_desde/fecha_hasta son DATE (días).
 * Un evento "todo el día" se guarda de 00:00 a 23:59:59 hora argentina.
 *
 * La base además tiene triggers que exigen: ámbito personal ⇒ profesor_id
 * cargado e institucion_id NULL. Este servicio siempre cumple esa regla.
 */

import { prisma } from "../../config/prisma.js";
import { idDeProfesor, ErrorDelAula, filtroCursadasDelDocente } from "./acceso.js";
import { SELECCION_LICENCIA } from "../licencias/licencias.forma.js";
import { expandirADias } from "../licencias/licencias.expandir.js";
import {
  textoAFecha,
  fechaATexto,
  finDelDiaArgentina,
  instanteArgentina,
  diaEnArgentina,
  horaEnArgentina,
} from "../../utils/fechas.js";

const SELECCION_EVENTO = {
  id: true,
  ambito: true,
  tipo: true,
  titulo: true,
  descripcion: true,
  fecha_inicio: true,
  fecha_fin: true,
  instituciones: { select: { nombre: true } },
};

// Materia, curso e institución: lo que muestra la agenda de un examen o una ausencia.
const SELECCION_MATERIA = {
  materias: { select: { nombre: true } },
  aulas: { select: { nombre: true, instituciones: { select: { nombre: true } } } },
};

const datosDeMateria = (cursada) => ({
  materia: cursada.materias.nombre,
  aula: cursada.aulas.nombre,
  institucion: cursada.aulas.instituciones.nombre,
});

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
    institucion: ev.instituciones?.nombre ?? null,
    fecha: diaEnArgentina(ev.fecha_inicio),
    fechaFin: diaEnArgentina(ev.fecha_fin),
    horaInicio: todoElDia ? null : horaInicio,
    horaFin: todoElDia ? null : horaFin,
    todoElDia,
    editable: ev.ambito === "personal", // los nacionales e institucionales no los toca el docente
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

/** GET /docente/agenda?desde=&hasta= */
export async function verAgenda(usuarioId, { desde, hasta }) {
  const profesorId = await idDeProfesor(usuarioId);

  const vinculos = await prisma.institucion_profesor.findMany({
    where: { profesor_id: profesorId },
    select: { institucion_id: true },
  });
  const instituciones = vinculos.map((v) => v.institucion_id);

  // Las materias que dicta (titular, suplente fijo o suplente de una licencia vigente).
  const suyas = filtroCursadasDelDocente(profesorId);

  const [eventos, actividades, licencias] = await Promise.all([
    prisma.eventos.findMany({
      where: {
        // Se solapa con el rango: empieza antes de que termine y termina después de que empiece.
        fecha_inicio: { lte: finDelDiaArgentina(hasta) },
        fecha_fin: { gte: instanteArgentina(desde, "00:00") },
        OR: [
          { ambito: "nacional" },
          { ambito: "personal", profesor_id: profesorId },
          { ambito: "institucional", institucion_id: { in: instituciones } },
        ],
      },
      orderBy: [{ fecha_inicio: "asc" }, { id: "asc" }],
      select: SELECCION_EVENTO,
    }),
    prisma.actividades.findMany({
      where: {
        fecha: { gte: textoAFecha(desde), lte: textoAFecha(hasta) },
        actividad_referencia_id: null, // las variantes de IA son el mismo examen: no se repiten
        cursadas: suyas,
      },
      orderBy: [{ fecha: "asc" }, { id: "asc" }],
      select: { id: true, tipo: true, titulo: true, fecha: true, cursada_id: true, cursadas: { select: SELECCION_MATERIA } },
    }),
    // Licencias que se superponen con la semana: las suyas y las que cubre como suplente.
    prisma.licencias.findMany({
      where: {
        fecha_desde: { lte: textoAFecha(hasta) },
        fecha_hasta: { gte: textoAFecha(desde) },
        OR: [
          { profesor_id: profesorId },
          { licencia_curso: { some: { suplente_profesor_id: profesorId, resolucion: "suplente" } } },
        ],
      },
      select: SELECCION_LICENCIA,
    }),
  ]);

  // Un día por curso: de las suyas, todos (con su estado); de las que cubre, solo esos cursos.
  const ausencias = expandirADias(licencias, { desde, hasta }).filter((dia) => {
    const licencia = licencias.find((l) => l.id === dia.licenciaId);
    if (licencia.profesor_id === profesorId) return true;
    const curso = licencia.licencia_curso.find((c) => c.cursada_id === dia.cursadaId);
    return curso.resolucion === "suplente" && curso.suplente_profesor_id === profesorId;
  });

  return {
    desde,
    hasta,
    eventos: eventos.map(aFormaEvento),
    actividades: actividades.map((a) => ({
      id: a.id,
      tipo: a.tipo,
      titulo: a.titulo,
      fecha: fechaATexto(a.fecha),
      cursadaId: a.cursada_id,
      ...datosDeMateria(a.cursadas),
    })),
    // Clave "ausencias" por compatibilidad con la agenda y la franja de hoy.
    // cubre: true → es una clase que este docente da como suplente.
    ausencias: ausencias.map((a) => ({
      id: a.id,
      fecha: a.fecha,
      cursadaId: a.cursadaId,
      materia: a.materia,
      aula: a.curso,
      institucion: a.institucion,
      resolucion: a.resolucion,
      suplente: a.suplente,
      cubre: licencias.find((l) => l.id === a.licenciaId).profesor_id !== profesorId,
    })),
  };
}

/** POST /docente/eventos — evento personal nuevo. */
export async function crearEvento(usuarioId, datos) {
  const profesorId = await idDeProfesor(usuarioId);
  const fila = await prisma.eventos.create({
    data: { ambito: "personal", profesor_id: profesorId, institucion_id: null, ...aColumnas(datos) },
    select: SELECCION_EVENTO,
  });
  return aFormaEvento(fila);
}

/** Busca un evento PERSONAL de este docente; si no es suyo, 404 (no confirmamos que exista). */
async function eventoPropio(profesorId, eventoId) {
  const fila = await prisma.eventos.findFirst({
    where: { id: eventoId, ambito: "personal", profesor_id: profesorId },
    select: { id: true },
  });
  if (!fila) throw new ErrorDelAula("El evento no existe o no es tuyo", { status: 404 });
}

/** PUT /docente/eventos/:id */
export async function editarEvento(usuarioId, eventoId, datos) {
  const profesorId = await idDeProfesor(usuarioId);
  await eventoPropio(profesorId, eventoId);
  const fila = await prisma.eventos.update({
    where: { id: eventoId },
    data: aColumnas(datos),
    select: SELECCION_EVENTO,
  });
  return aFormaEvento(fila);
}

/** DELETE /docente/eventos/:id */
export async function eliminarEvento(usuarioId, eventoId) {
  const profesorId = await idDeProfesor(usuarioId);
  await eventoPropio(profesorId, eventoId);
  await prisma.eventos.delete({ where: { id: eventoId } });
}
