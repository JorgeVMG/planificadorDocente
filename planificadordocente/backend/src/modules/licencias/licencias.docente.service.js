/**
 * SERVICIO: LICENCIAS DEL DOCENTE ("Mis licencias")
 * -----------------------------------------------------------------------------
 * El docente SOLICITA la licencia (uno o varios cursos de una institución,
 * desde / hasta, motivo) y la ve en su historial por año. No publica nada en el
 * mural: eso pasa cuando la institución resuelve cada curso (o a las 7:00 del
 * día de la clase, si nadie la resolvió).
 *
 * Diseño: docs/superpowers/specs/2026-11-20-licencias-design.md
 */

import { prisma } from "../../config/prisma.js";
import { notificar } from "../notificaciones/notificar.js";
import { usuarioDeInstitucion } from "../notificaciones/destinatarios.js";
import { idDeProfesor, filtroCursadasDelDocente, ErrorDelAula } from "../docente/acceso.js";
import { hoyArgentina, textoAFecha, fechaATexto } from "../../utils/fechas.js";
import { SELECCION_LICENCIA, aForma, esCancelable } from "./licencias.forma.js";
import { rangoLegible } from "./licencias.dias.js";

const delAnio = (anio) => ({ gte: textoAFecha(`${anio}-01-01`), lte: textoAFecha(`${anio}-12-31`) });

/** GET /docente/licencias?anio=&institucionId= — historial de un año (por fecha_desde), más reciente primero. */
export async function listarLicenciasDocente(usuarioId, { anio, institucionId } = {}) {
  const profesorId = await idDeProfesor(usuarioId);
  const anioActual = Number(hoyArgentina().slice(0, 4));
  const anioElegido = anio ?? anioActual;

  const [filas, fechas, vinculos] = await Promise.all([
    prisma.licencias.findMany({
      where: {
        profesor_id: profesorId,
        fecha_desde: delAnio(anioElegido),
        ...(institucionId ? { institucion_id: institucionId } : {}),
      },
      orderBy: [{ fecha_desde: "desc" }, { id: "desc" }],
      select: SELECCION_LICENCIA,
    }),
    prisma.licencias.findMany({ where: { profesor_id: profesorId }, select: { fecha_desde: true } }),
    prisma.institucion_profesor.findMany({
      where: { profesor_id: profesorId },
      select: { instituciones: { select: { id: true, nombre: true } } },
    }),
  ]);

  const anios = new Set([anioActual, anioElegido, ...fechas.map((f) => Number(fechaATexto(f.fecha_desde).slice(0, 4)))]);
  return {
    anio: anioElegido,
    licencias: filas.map(aForma),
    anios: [...anios].sort((a, b) => b - a),
    instituciones: vinculos
      .map((v) => v.instituciones)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
  };
}

/** POST /docente/licencias */
export async function solicitarLicencia(usuarioId, datos) {
  const profesorId = await idDeProfesor(usuarioId);

  // Cada curso tiene que ser de esa institución y dictarlo este docente.
  const cursadas = await prisma.cursadas.findMany({
    where: { id: { in: datos.cursadaIds }, institucion_id: datos.institucionId, ...filtroCursadasDelDocente(profesorId) },
    select: { id: true, materias: { select: { nombre: true } }, aulas: { select: { nombre: true } } },
  });
  if (cursadas.length !== datos.cursadaIds.length) {
    throw new ErrorDelAula("Elegí cursos de esa institución que dictes vos", { status: 400, campo: "cursadaIds" });
  }

  // Sin dos licencias superpuestas en el mismo curso.
  const desde = textoAFecha(datos.fechaDesde);
  const hasta = textoAFecha(datos.fechaHasta);
  const solapada = await prisma.licencia_curso.findFirst({
    where: {
      cursada_id: { in: datos.cursadaIds },
      licencias: { profesor_id: profesorId, fecha_desde: { lte: hasta }, fecha_hasta: { gte: desde } },
    },
    select: { cursadas: { select: { materias: { select: { nombre: true } }, aulas: { select: { nombre: true } } } } },
  });
  if (solapada) {
    const { materias, aulas } = solapada.cursadas;
    throw new ErrorDelAula(`Ya pediste licencia en ${materias.nombre} (${aulas.nombre}) para esas fechas`, {
      status: 409,
      campo: "fechaDesde",
    });
  }

  const fila = await prisma.licencias.create({
    data: {
      profesor_id: profesorId,
      institucion_id: datos.institucionId,
      fecha_desde: desde,
      fecha_hasta: hasta,
      motivo: datos.motivo,
      detalle: datos.detalle ?? null,
      licencia_curso: { create: datos.cursadaIds.map((id) => ({ cursada_id: id })) },
    },
    select: SELECCION_LICENCIA,
  });
  const licencia = aForma(fila);

  // Aviso importante a la institución. Sin motivo: va también por mail.
  const materias = cursadas.map((c) => `${c.materias.nombre} ${c.aulas.nombre}`).join(", ");
  await notificar({
    usuarios: [await usuarioDeInstitucion(datos.institucionId)],
    actorId: usuarioId,
    tipo: "ausencia",
    importancia: "alta",
    titulo: `${licencia.docente.nombre} pidió licencia ${rangoLegible(licencia.desde, licencia.hasta)} (${materias})`,
    mensaje: "Asigná un suplente o suspendé la clase en cada curso, y marcá si está justificada.",
    enlace: "/institucion/licencias",
  });

  return licencia;
}

/**
 * DELETE /docente/licencias/:id — solo mientras la institución no haya hecho
 * nada. Borra también los avisos del mural (los de una suspensión automática).
 */
export async function cancelarLicencia(usuarioId, licenciaId) {
  const profesorId = await idDeProfesor(usuarioId);
  const fila = await prisma.licencias.findFirst({
    where: { id: licenciaId, profesor_id: profesorId },
    select: { id: true, justificacion: true, licencia_curso: { select: { resolucion: true, automatica: true, publicacion_id: true } } },
  });
  if (!fila) throw new ErrorDelAula("La licencia no existe", { status: 404 });
  if (!esCancelable(fila)) throw new ErrorDelAula("La institución ya la resolvió", { status: 409 });

  const avisos = fila.licencia_curso.map((c) => c.publicacion_id).filter((id) => id !== null);
  await prisma.$transaction(async (tx) => {
    await tx.licencias.delete({ where: { id: fila.id } });
    if (avisos.length > 0) await tx.publicaciones.deleteMany({ where: { id: { in: avisos } } });
  });
}
