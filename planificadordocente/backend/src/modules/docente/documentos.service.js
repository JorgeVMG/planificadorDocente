/**
 * SERVICIO: DOCUMENTOS DEL DOCENTE EN PDF (requisito "generar documentación")
 * -----------------------------------------------------------------------------
 * Junta los datos de cada documento y se los pasa a documentos.pdf.js, que los
 * dibuja. No hay consultas nuevas de permisos: se reutilizan los servicios de
 * cada pantalla, que ya comprueban que la materia sea del docente logueado.
 *
 *   generarPdfPlanilla()        ← verPlanilla()        (planilla.service.js)
 *   generarPdfPlanificacion()   ← verDetalleCursada()  (cursada.service.js)
 *   generarPdfDatosPersonales() ← verPerfil()          (perfil.service.js)
 *
 * Cada una devuelve { buffer, nombreArchivo }.
 */

import { prisma } from "../../config/prisma.js";
import { verPlanilla } from "./planilla.service.js";
import { verDetalleCursada } from "./cursada.service.js";
import { verPerfil } from "./perfil.service.js";
import { pdfPlanilla, pdfPlanificacion, pdfDatosPersonales } from "./documentos.pdf.js";
import { nombreDeArchivoPdf } from "../../utils/pdf.js";
import { hoyArgentina, fechaATexto } from "../../utils/fechas.js";

/** "Ana Pérez" (o "" si la cuenta no tiene perfil de docente). */
async function nombreDelDocente(usuarioId) {
  const profesor = await prisma.profesores.findUnique({ where: { usuario_id: usuarioId }, select: { nombre: true, apellido: true } });
  return profesor ? `${profesor.nombre} ${profesor.apellido}` : "";
}

/** GET /docente/cursadas/:id/planilla/pdf */
export async function generarPdfPlanilla(usuarioId, cursadaId) {
  const [planilla, docente] = await Promise.all([verPlanilla(usuarioId, cursadaId), nombreDelDocente(usuarioId)]);
  const buffer = await pdfPlanilla({ ...planilla, docente, hoy: hoyArgentina() });
  return { buffer, nombreArchivo: nombreDeArchivoPdf(`Planilla - ${planilla.cursada.materia} - ${planilla.cursada.aula}`) };
}

/** GET /docente/cursadas/:id/planificacion/pdf */
export async function generarPdfPlanificacion(usuarioId, cursadaId) {
  const [detalle, docente] = await Promise.all([verDetalleCursada(usuarioId, cursadaId), nombreDelDocente(usuarioId)]);
  const cursada = {
    institucion: detalle.aula.institucion,
    materia: detalle.materia.nombre,
    aula: detalle.aula.nombre,
    turno: detalle.aula.turno,
    anioLectivo: detalle.aula.anioLectivo,
  };
  const actividades = detalle.actividades
    .filter((a) => a.actividad_referencia_id === null) // sin las variantes de IA: son versiones del mismo examen
    .map((a) => ({ tipo: a.tipo, titulo: a.titulo, fecha: fechaATexto(a.fecha), duracionClases: a.duracion_clases }));

  const buffer = await pdfPlanificacion({ cursada, docente, planificacion: detalle.planificacion, actividades, hoy: hoyArgentina() });
  return { buffer, nombreArchivo: nombreDeArchivoPdf(`Planificación - ${cursada.materia} - ${cursada.aula}`) };
}

/** GET /docente/perfil/pdf */
export async function generarPdfDatosPersonales(usuarioId) {
  const perfil = await verPerfil(usuarioId);
  const buffer = await pdfDatosPersonales({ perfil, cursadas: perfil.cargos, hoy: hoyArgentina() });
  return { buffer, nombreArchivo: nombreDeArchivoPdf(`Declaración jurada - ${perfil.apellido} ${perfil.nombre}`) };
}
