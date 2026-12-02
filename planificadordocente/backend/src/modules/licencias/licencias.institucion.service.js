/**
 * SERVICIO: LICENCIAS DE LOS DOCENTES (lado institución)
 * -----------------------------------------------------------------------------
 * La institución ve las licencias de sus docentes (con motivo y detalle) y las
 * RESUELVE:
 *   - por curso: suplente (de la plataforma o escrito) o clase suspendida →
 *     recién ahí se publica el aviso del mural de ese curso;
 *   - por licencia: justificada o injustificada.
 * Cada resolución le llega al docente como notificación (y al suplente, si es
 * de la plataforma).
 *
 * institucion = { id, usuarioId } (req.institucion.id y req.usuario.id).
 * Diseño: docs/superpowers/specs/2026-11-20-licencias-design.md
 */

import { prisma } from "../../config/prisma.js";
import { notificar } from "../notificaciones/notificar.js";
import { usuarioDeProfesor } from "../notificaciones/destinatarios.js";
import { ErrorDelAula } from "../docente/acceso.js";
import { hoyArgentina, textoAFecha, fechaATexto } from "../../utils/fechas.js";
import { SELECCION_LICENCIA, SELECCION_CURSO, aForma } from "./licencias.forma.js";
import { publicarAvisoDeCurso } from "./licencias.avisos.js";
import { rangoLegible } from "./licencias.dias.js";

const MAXIMO_SUPLENTES = 10;
const NOMBRE_JUSTIFICACION = { justificada: "justificada", injustificada: "injustificada" };

const delAnio = (anio) => ({ gte: textoAFecha(`${anio}-01-01`), lte: textoAFecha(`${anio}-12-31`) });

/** "Por resolver": falta la justificación o algún curso sin resolver. */
const porResolver = { OR: [{ justificacion: "pendiente" }, { licencia_curso: { some: { resolucion: "pendiente" } } }] };

/**
 * Condición del listado: "Para resolver" trae TODO lo pendiente (aunque haya
 * empezado otro año: una licencia larga de diciembre no puede desaparecer el
 * 1/1); "Resueltas" se filtra por el año de inicio.
 */
export function filtroListadoInstitucion(institucionId, { anio, estado }) {
  if (estado === "por_resolver") return { institucion_id: institucionId, ...porResolver };
  return { institucion_id: institucionId, fecha_desde: delAnio(anio), NOT: porResolver };
}

/** GET /institucion/licencias?anio=&estado= */
export async function listarLicenciasInstitucion(institucionId, { anio, estado = "por_resolver" } = {}) {
  const anioActual = Number(hoyArgentina().slice(0, 4));
  const anioElegido = anio ?? anioActual;
  const where = filtroListadoInstitucion(institucionId, { anio: anioElegido, estado });
  const orden = estado === "por_resolver" ? "asc" : "desc"; // lo que empieza antes, primero

  const [filas, fechas] = await Promise.all([
    prisma.licencias.findMany({ where, orderBy: [{ fecha_desde: orden }, { id: orden }], select: SELECCION_LICENCIA }),
    prisma.licencias.findMany({ where: { institucion_id: institucionId }, select: { fecha_desde: true } }),
  ]);
  const anios = new Set([anioActual, anioElegido, ...fechas.map((f) => Number(fechaATexto(f.fecha_desde).slice(0, 4)))]);
  return { anio: anioElegido, estado, licencias: filas.map(aForma), anios: [...anios].sort((a, b) => b - a) };
}

/** La licencia, solo si es de esta institución (si no, para ella "no existe"). */
async function licenciaPropia(institucionId, licenciaId) {
  const fila = await prisma.licencias.findFirst({
    where: { id: licenciaId, institucion_id: institucionId },
    select: { id: true, profesor_id: true, institucion_id: true, fecha_desde: true, fecha_hasta: true },
  });
  if (!fila) throw new ErrorDelAula("La licencia no existe", { status: 404 });
  return fila;
}

/** PATCH /institucion/licencias/:id/cursos/:cursoId */
export async function resolverCurso(institucion, licenciaId, licenciaCursoId, datos) {
  const licencia = await licenciaPropia(institucion.id, licenciaId);
  const curso = await prisma.licencia_curso.findFirst({
    where: { id: licenciaCursoId, licencia_id: licencia.id },
    select: SELECCION_CURSO,
  });
  if (!curso) throw new ErrorDelAula("El curso no es de esta licencia", { status: 404 });

  // Un suplente de la plataforma tiene que trabajar en esta institución.
  let suplente = null;
  if (datos.resolucion === "suplente" && datos.suplenteProfesorId) {
    const vinculo = await prisma.institucion_profesor.findFirst({
      where: { institucion_id: institucion.id, profesor_id: datos.suplenteProfesorId },
      select: { profesores: { select: { id: true, nombre: true, apellido: true } } },
    });
    if (!vinculo) {
      throw new ErrorDelAula("Ese docente no trabaja en tu institución", { status: 400, campo: "suplenteProfesorId" });
    }
    if (vinculo.profesores.id === licencia.profesor_id) {
      throw new ErrorDelAula("El suplente no puede ser el mismo docente de licencia", { status: 400, campo: "suplenteProfesorId" });
    }
    suplente = `${vinculo.profesores.nombre} ${vinculo.profesores.apellido}`;
  } else if (datos.resolucion === "suplente") {
    suplente = datos.suplenteNombre;
  }

  await prisma.$transaction(async (tx) => {
    await tx.licencia_curso.update({
      where: { id: curso.id },
      data: {
        resolucion: datos.resolucion,
        suplente_profesor_id: datos.resolucion === "suplente" ? (datos.suplenteProfesorId ?? null) : null,
        suplente_nombre: datos.resolucion === "suplente" && !datos.suplenteProfesorId ? datos.suplenteNombre : null,
        automatica: false,
      },
    });
    await publicarAvisoDeCurso(tx, {
      curso,
      licencia,
      resolucion: datos.resolucion,
      suplente,
      autorUsuarioId: institucion.usuarioId,
    });
  });

  // Avisos: al docente de licencia y, si es de la plataforma, al suplente.
  const materia = `${curso.cursadas.materias.nombre} ${curso.cursadas.aulas.nombre}`;
  const cuando = rangoLegible(fechaATexto(licencia.fecha_desde), fechaATexto(licencia.fecha_hasta));
  await notificar({
    usuarios: [await usuarioDeProfesor(licencia.profesor_id)],
    actorId: institucion.usuarioId,
    tipo: "ausencia",
    importancia: "normal",
    titulo:
      datos.resolucion === "suplente"
        ? `${materia} ${cuando}: la cubre ${suplente}`
        : `${materia} ${cuando}: la clase queda suspendida`,
    enlace: "/docente/licencias",
  });
  if (datos.resolucion === "suplente" && datos.suplenteProfesorId) {
    await notificar({
      usuarios: [await usuarioDeProfesor(datos.suplenteProfesorId)],
      actorId: institucion.usuarioId,
      tipo: "ausencia",
      importancia: "alta",
      titulo: `Cubrís ${materia} ${cuando}`,
      mensaje: "Mientras dure la licencia vas a ver esa aula en Mis aulas, con su planilla.",
      enlace: "/docente/cursadas",
    });
  }
}

/** PATCH /institucion/licencias/:id — justificada / injustificada (se puede corregir después). */
export async function justificarLicencia(institucion, licenciaId, datos) {
  const licencia = await licenciaPropia(institucion.id, licenciaId);
  await prisma.licencias.update({
    where: { id: licencia.id },
    data: {
      justificacion: datos.justificacion,
      observacion: datos.observacion ?? null,
      resuelta_por_usuario_id: institucion.usuarioId,
      fecha_resolucion: new Date(),
    },
  });
  const cuando = rangoLegible(fechaATexto(licencia.fecha_desde), fechaATexto(licencia.fecha_hasta));
  await notificar({
    usuarios: [await usuarioDeProfesor(licencia.profesor_id)],
    actorId: institucion.usuarioId,
    tipo: "ausencia",
    importancia: "alta",
    titulo: `Tu licencia ${cuando} quedó ${NOMBRE_JUSTIFICACION[datos.justificacion]}`,
    mensaje: datos.observacion ?? null,
    enlace: "/docente/licencias",
  });
}

/**
 * GET /institucion/licencias/suplentes?q=&cursadaId= — hasta 10 docentes de
 * ESTA institución. Si la cursada ya tiene suplente fijo, va primero; después,
 * los que se ofrecieron como suplentes de esa materia y la institución aceptó
 * (desde "Mis aulas → Explorar" del docente).
 */
export async function buscarSuplentes(institucionId, { q = "", cursadaId } = {}) {
  const palabras = q.split(/[\s,]+/).filter(Boolean);
  const [filas, cursada] = await Promise.all([
    prisma.profesores.findMany({
      where: {
        usuarios: { activo: true },
        institucion_profesor: { some: { institucion_id: institucionId } },
        AND: palabras.map((palabra) => ({ OR: [{ nombre: { contains: palabra } }, { apellido: { contains: palabra } }] })),
      },
      select: { id: true, nombre: true, apellido: true },
      orderBy: [{ apellido: "asc" }, { nombre: "asc" }],
      take: MAXIMO_SUPLENTES,
    }),
    cursadaId
      ? prisma.cursadas.findFirst({
          where: { id: cursadaId, institucion_id: institucionId },
          select: {
            profesor_suplente_id: true,
            solicitudes_cursada: { where: { tipo: "suplente", estado: "aceptada" }, select: { profesor_id: true } },
          },
        })
      : null,
  ]);
  const fijo = cursada?.profesor_suplente_id ?? null;
  const ofrecidos = new Set((cursada?.solicitudes_cursada ?? []).map((s) => s.profesor_id));
  const orden = (d) => (d.suplenteFijo ? 2 : d.seOfrecio ? 1 : 0);
  return filas
    .map((p) => ({
      id: p.id,
      nombre: `${p.apellido}, ${p.nombre}`,
      suplenteFijo: p.id === fijo,
      seOfrecio: ofrecidos.has(p.id),
    }))
    .sort((a, b) => orden(b) - orden(a));
}

