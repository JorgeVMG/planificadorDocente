/**
 * SERVICIO DEL MURAL PÚBLICO (requisitos "búsqueda de mural público" y
 * "acceder a mural del curso", entrega 75%)
 * -----------------------------------------------------------------------------
 * Un alumno o una familia, SIN registrarse, busca su curso y ve su mural en
 * modo solo lectura:
 *   - los avisos vigentes (los mismos del mural del docente);
 *   - las licencias del docente YA RESUELTAS: fecha, materia y si hay suplente
 *     o la clase está suspendida (nunca el motivo);
 *   - el cronograma de cada materia, tomado de la planificación (temas,
 *     exámenes y TP con su fecha y su duración en clases);
 *   - los horarios de cada materia.
 *
 * Qué NO sale nunca de acá: notas, asistencia, anotaciones ni datos de los
 * alumnos; tampoco el motivo, el detalle ni la justificación de las licencias, las
 * consignas ni los archivos de las actividades, ni las variantes generadas con
 * IA (son versiones alternativas de un examen que ya figura).
 *
 * Solo se muestran cursos de instituciones APROBADAS. El acceso a un mural es
 * por su código público (aulas.codigo_publico, migración 006), no por el id.
 */

import QRCode from "qrcode";
import { prisma } from "../../config/prisma.js";
import { avisosVigentesDelCurso } from "../avisos/avisos.service.js";
import { SELECCION_LICENCIA } from "../licencias/licencias.forma.js";
import { expandirADias } from "../licencias/licencias.expandir.js";
import { hoyArgentina, textoAFecha, fechaATexto } from "../../utils/fechas.js";

export class ErrorPublico extends Error {
  constructor(mensaje, status = 400) {
    super(mensaje);
    this.name = "ErrorPublico";
    this.status = status;
  }
}

const MAXIMO_RESULTADOS = 30;
const DIAS_DE_AUSENCIAS_PASADAS = 14; // las ausencias de las últimas 2 semanas siguen visibles

const sumarDias = (texto, dias) => {
  const fecha = textoAFecha(texto);
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fechaATexto(fecha);
};
const aHora = (fecha) => fecha.toISOString().slice(11, 16); // columnas TIME

/**
 * GET /publico/murales?buscar=texto
 * Cursos del año lectivo actual (o posteriores) que coinciden con el texto en
 * el nombre del curso, de la institución o de alguna de sus materias. Sin texto,
 * los primeros cursos en orden alfabético. La base compara sin distinguir
 * mayúsculas ni tildes (collation utf8mb4_unicode_ci).
 */
export async function buscarCursos(buscar) {
  const anioActual = Number(hoyArgentina().slice(0, 4));
  const filas = await prisma.aulas.findMany({
    where: {
      codigo_publico: { not: null },
      anio_lectivo: { gte: anioActual },
      instituciones: { estado: "aprobada" },
      ...(buscar
        ? {
            OR: [
              { nombre: { contains: buscar } },
              { instituciones: { nombre: { contains: buscar } } },
              { cursadas: { some: { materias: { nombre: { contains: buscar } } } } },
            ],
          }
        : {}),
    },
    orderBy: [{ instituciones: { nombre: "asc" } }, { nombre: "asc" }, { turno: "asc" }],
    take: MAXIMO_RESULTADOS,
    select: {
      codigo_publico: true,
      nombre: true,
      turno: true,
      nivel: true,
      anio_lectivo: true,
      instituciones: { select: { nombre: true, direccion: true } },
      cursadas: { select: { materias: { select: { nombre: true } } }, orderBy: { materias: { nombre: "asc" } } },
    },
  });

  return filas.map((a) => ({
    codigo: a.codigo_publico,
    curso: a.nombre,
    turno: a.turno,
    nivel: a.nivel,
    anioLectivo: a.anio_lectivo,
    institucion: a.instituciones.nombre,
    direccion: a.instituciones.direccion,
    materias: a.cursadas.map((c) => c.materias.nombre),
  }));
}

/** El curso de un código, solo si su institución está aprobada. 404 si no. */
async function cursoDelCodigo(codigo) {
  const aula = await prisma.aulas.findFirst({
    where: { codigo_publico: codigo, instituciones: { estado: "aprobada" } },
    select: {
      id: true,
      institucion_id: true,
      codigo_publico: true,
      nombre: true,
      turno: true,
      nivel: true,
      anio_lectivo: true,
      instituciones: { select: { nombre: true, direccion: true } },
      cursadas: {
        orderBy: { materias: { nombre: "asc" } },
        select: {
          id: true,
          materias: { select: { nombre: true } },
          profesores_cursadas_profesor_idToprofesores: { select: { nombre: true, apellido: true } },
          horarios: {
            orderBy: [{ dia_semana: "asc" }, { hora_inicio: "asc" }],
            select: { dia_semana: true, hora_inicio: true, hora_fin: true },
          },
        },
      },
    },
  });
  if (!aula) throw new ErrorPublico("No encontramos ese mural. Revisá el link o buscá el curso de nuevo.", 404);
  return aula;
}

/** GET /publico/murales/:codigo */
export async function verMural(codigo) {
  const aula = await cursoDelCodigo(codigo);
  const cursadaIds = aula.cursadas.map((c) => c.id);
  const hoy = hoyArgentina();

  const [avisos, licencias, actividades] = await Promise.all([
    avisosVigentesDelCurso(aula.id, aula.institucion_id),
    // Licencias de las materias del curso que todavía importan (últimas 2 semanas en adelante).
    prisma.licencias.findMany({
      where: {
        fecha_hasta: { gte: textoAFecha(sumarDias(hoy, -DIAS_DE_AUSENCIAS_PASADAS)) },
        licencia_curso: { some: { cursada_id: { in: cursadaIds } } },
      },
      select: SELECCION_LICENCIA,
    }),
    prisma.actividades.findMany({
      // actividad_referencia_id: null → sin las variantes generadas con IA
      where: { cursada_id: { in: cursadaIds }, actividad_referencia_id: null },
      orderBy: [{ fecha: "asc" }, { orden: "asc" }, { id: "asc" }],
      select: { id: true, tipo: true, titulo: true, fecha: true, duracion_clases: true, cursada_id: true },
    }),
  ]);

  const nombreMateria = Object.fromEntries(aula.cursadas.map((c) => [c.id, c.materias.nombre]));

  return {
    curso: {
      codigo: aula.codigo_publico,
      nombre: aula.nombre,
      turno: aula.turno,
      nivel: aula.nivel,
      anioLectivo: aula.anio_lectivo,
      institucion: aula.instituciones.nombre,
      direccion: aula.instituciones.direccion,
    },
    hoy,
    avisos,
    // Solo cursos RESUELTOS (suplente o suspendida), de este curso y sin motivo:
    // una licencia sin resolver todavía no se anuncia.
    ausencias: expandirADias(licencias, { desde: sumarDias(hoy, -DIAS_DE_AUSENCIAS_PASADAS), hasta: "9999-12-31", soloResueltas: true })
      .filter((a) => cursadaIds.includes(a.cursadaId))
      .map((a) => ({ id: a.id, fecha: a.fecha, materia: nombreMateria[a.cursadaId], resolucion: a.resolucion, suplente: a.suplente })),
    materias: aula.cursadas.map((c) => {
      const docente = c.profesores_cursadas_profesor_idToprofesores;
      return {
        id: c.id,
        nombre: c.materias.nombre,
        docente: docente ? `${docente.nombre} ${docente.apellido}` : null,
        horarios: c.horarios.map((h) => ({ dia: h.dia_semana, horaInicio: aHora(h.hora_inicio), horaFin: aHora(h.hora_fin) })),
        cronograma: actividades
          .filter((a) => a.cursada_id === c.id)
          .map((a) => ({
            id: a.id,
            tipo: a.tipo,
            titulo: a.titulo,
            fecha: fechaATexto(a.fecha),
            duracionClases: a.duracion_clases,
          })),
      };
    }),
  };
}

/**
 * GET /publico/murales/:codigo/qr → { url, svg }
 * QR del link del mural, para imprimir y pegar en el aula. El link usa
 * FRONTEND_URL (.env): en producción tiene que ser la dirección pública del
 * sitio, si no, el QR apunta a localhost.
 */
export async function qrDelMural(codigo) {
  await cursoDelCodigo(codigo);
  const base = (process.env.FRONTEND_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  const url = `${base}/murales/${codigo}`;
  const svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  return { url, svg };
}
