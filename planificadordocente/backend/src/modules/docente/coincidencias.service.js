/**
 * AVISO DE EXÁMENES EL MISMO DÍA (sugerencia, nunca un bloqueo)
 * -----------------------------------------------------------------------------
 * Cuando un docente está por poner un examen, el formulario consulta acá si
 * ese día el CURSO ya tiene exámenes de otras materias. Si los tiene, se le
 * muestran y se le sugieren otras fechas. Es solo un aviso: los alumnos pueden
 * tener más de un examen en el día y el docente puede guardarlo igual.
 *
 * Los exámenes no tienen hora propia: se toman en la clase de la materia. Por
 * eso el horario de cada examen es el bloque de su materia ese día de la
 * semana, y hay "superposición" cuando ese bloque se pisa con el de la materia
 * del docente (pasa, por ejemplo, si la institución movió un horario).
 *
 * Qué se muestra de los exámenes ajenos: materia, título, docente y horario.
 * Es lo mismo que ya publica el mural del curso; nunca la consigna.
 *
 * Las fechas sugeridas son los próximos días en que el docente da ESTA materia
 * (o días hábiles, si todavía no tiene horarios), sin exámenes del curso, sin
 * una ausencia suya registrada y que no sean FERIADO (eventos nacionales que
 * carga backend/script/cargar-feriados.js).
 *
 * Si la fecha elegida es feriado, también se avisa (y se sugieren otras),
 * aunque el curso no tenga otros exámenes ese día.
 */

import { prisma } from "../../config/prisma.js";
import { cursadaDelDocente } from "./acceso.js";
import { hoyArgentina, textoAFecha, fechaATexto, instanteArgentina, finDelDiaArgentina, diaEnArgentina } from "../../utils/fechas.js";

// getUTCDay(): 0 = domingo ... 6 = sábado. Los valores son los del ENUM de horarios.
const DIA_DE_SEMANA = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
const DIAS_HABILES = ["lunes", "martes", "miercoles", "jueves", "viernes"];
const VENTANA_DIAS = 28; // hasta cuántos días después se buscan sugerencias
const MAXIMO_SUGERENCIAS = 3;

const diaDeLaSemana = (texto) => DIA_DE_SEMANA[textoAFecha(texto).getUTCDay()];
const aHora = (fecha) => fecha.toISOString().slice(11, 16); // columnas TIME
const sumarDias = (texto, dias) => {
  const fecha = textoAFecha(texto);
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fechaATexto(fecha);
};

/**
 * Las próximas fechas libres. Función pura (sin base de datos):
 *   desde        "AAAA-MM-DD": se sugiere a partir del día siguiente
 *   hoy          nunca se sugiere una fecha anterior a mañana
 *   diasDeClase  ["lunes", "jueves"]: días en que se dicta la materia
 *   ocupadas     Set de "AAAA-MM-DD" que no se sugieren (exámenes, ausencias)
 */
export function sugerirFechas({ desde, hoy, diasDeClase, ocupadas, maximo = MAXIMO_SUGERENCIAS, ventana = VENTANA_DIAS }) {
  const dias = diasDeClase.length > 0 ? diasDeClase : DIAS_HABILES;
  const inicio = desde > hoy ? desde : hoy;
  const sugerencias = [];
  for (let i = 1; i <= ventana && sugerencias.length < maximo; i++) {
    const fecha = sumarDias(inicio, i);
    if (dias.includes(diaDeLaSemana(fecha)) && !ocupadas.has(fecha)) sugerencias.push(fecha);
  }
  return sugerencias;
}

/**
 * Los feriados nacionales entre `desde` y `hasta` → Map "AAAA-MM-DD" → título.
 * Un feriado de varios días (Carnaval) marca cada uno de sus días.
 */
async function feriadosEntre(desde, hasta) {
  const filas = await prisma.eventos.findMany({
    where: {
      ambito: "nacional",
      tipo: "feriado",
      fecha_inicio: { lte: finDelDiaArgentina(hasta) },
      fecha_fin: { gte: instanteArgentina(desde, "00:00") },
    },
    select: { titulo: true, fecha_inicio: true, fecha_fin: true },
  });
  const dias = new Map();
  for (const f of filas) {
    const fin = diaEnArgentina(f.fecha_fin);
    for (let dia = diaEnArgentina(f.fecha_inicio); dia <= fin; dia = sumarDias(dia, 1)) dias.set(dia, f.titulo);
  }
  return dias;
}

/**
 * GET /docente/cursadas/:id/examenes-del-dia?fecha=AAAA-MM-DD&excluir=<actividadId>
 * → { fecha, curso, hayClase, feriado: "título" | null,
 *     examenes: [{ id, materia, titulo, docente, horario, mismoHorario }], sugerencias: ["AAAA-MM-DD"] }
 * `excluir`: el examen que se está editando (no se avisa de sí mismo).
 */
export async function examenesDelDia(usuarioId, cursadaId, { fecha, excluir = null }) {
  const { cursada } = await cursadaDelDocente(usuarioId, cursadaId); // comprueba que la materia sea suya
  const dia = diaDeLaSemana(fecha);
  const hoy = hoyArgentina();
  const hasta = sumarDias(fecha > hoy ? fecha : hoy, VENTANA_DIAS);

  const [propios, examenes, ausencias, feriados] = await Promise.all([
    // Los horarios de ESTA materia (todos los días: sirven para sugerir fechas).
    prisma.horarios.findMany({
      where: { cursada_id: cursada.id },
      select: { dia_semana: true, hora_inicio: true, hora_fin: true },
    }),
    // Los exámenes del curso, del día consultado en adelante (incluye los de
    // esta materia: tampoco conviene sugerir un día en que ya toma otro).
    prisma.actividades.findMany({
      where: {
        tipo: "examen",
        actividad_referencia_id: null, // sin variantes de IA: son el mismo examen
        fecha: { gte: textoAFecha(fecha), lte: textoAFecha(hasta) },
        cursadas: { aula_id: cursada.aulaId },
        ...(excluir ? { id: { not: excluir } } : {}),
      },
      orderBy: [{ fecha: "asc" }, { id: "asc" }],
      select: {
        id: true,
        titulo: true,
        fecha: true,
        cursada_id: true,
        cursadas: {
          select: {
            materias: { select: { nombre: true } },
            profesores_cursadas_profesor_idToprofesores: { select: { nombre: true, apellido: true } },
            horarios: { where: { dia_semana: dia === "domingo" ? undefined : dia }, select: { hora_inicio: true, hora_fin: true }, orderBy: { hora_inicio: "asc" } },
          },
        },
      },
    }),
    // Sus ausencias registradas en esta materia: esos días no se sugieren.
    prisma.ausencias_docente.findMany({
      where: { cursada_id: cursada.id, fecha: { gte: textoAFecha(fecha), lte: textoAFecha(hasta) } },
      select: { fecha: true },
    }),
    // Los feriados nacionales: no se sugieren, y si la fecha elegida es uno, se avisa.
    feriadosEntre(fecha, hasta),
  ]);

  const bloquesPropios = propios.filter((h) => h.dia_semana === dia);
  const sePisa = (bloque) => bloquesPropios.some((p) => p.hora_inicio < bloque.hora_fin && p.hora_fin > bloque.hora_inicio);

  // Los del día consultado, de OTRAS materias del curso.
  const delDia = examenes
    .filter((e) => fechaATexto(e.fecha) === fecha && e.cursada_id !== cursada.id)
    .map((e) => {
      const docente = e.cursadas.profesores_cursadas_profesor_idToprofesores;
      const bloques = dia === "domingo" ? [] : e.cursadas.horarios;
      return {
        id: e.id,
        materia: e.cursadas.materias.nombre,
        titulo: e.titulo,
        docente: docente ? `${docente.nombre} ${docente.apellido}` : null,
        horario: bloques.map((b) => `${aHora(b.hora_inicio)}–${aHora(b.hora_fin)}`).join(" y ") || null,
        mismoHorario: bloques.some(sePisa),
      };
    });

  const ocupadas = new Set([
    ...examenes.map((e) => fechaATexto(e.fecha)),
    ...ausencias.map((a) => fechaATexto(a.fecha)),
    ...feriados.keys(),
  ]);
  const feriado = feriados.get(fecha) ?? null;

  return {
    fecha,
    curso: cursada.aula,
    // ¿Ese día de la semana se dicta la materia? (si no tiene horarios cargados, no se opina)
    hayClase: propios.length === 0 ? null : bloquesPropios.length > 0,
    feriado,
    examenes: delDia,
    sugerencias:
      delDia.length === 0 && !feriado
        ? []
        : sugerirFechas({ desde: fecha, hoy, diasDeClase: [...new Set(propios.map((h) => h.dia_semana))], ocupadas }),
  };
}
