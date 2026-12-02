/**
 * SUSPENSIÓN AUTOMÁTICA DE LAS 7:00
 * -----------------------------------------------------------------------------
 * Si llega el día de la próxima clase de un curso de una licencia y la
 * institución todavía no lo resolvió, desde las 7:00 (hora argentina) se
 * suspende solo: resolucion = 'suspendida', automatica = TRUE, se publica el
 * aviso "Sin clase…" y se le avisa a la institución. Ella puede después
 * asignar un suplente igual (el aviso se reescribe).
 *
 * Nunca anuncia días que ya pasaron: solo mira el próximo día de clase que sea
 * hoy o después. Es idempotente: solo toca cursos en 'pendiente'.
 *
 * La llama procesarRecordatorios() (server.js: al arrancar y cada hora).
 */

import { prisma } from "../../config/prisma.js";
import { notificar } from "../notificaciones/notificar.js";
import { usuarioDeInstitucion } from "../notificaciones/destinatarios.js";
import { diaEnArgentina, textoAFecha, fechaATexto } from "../../utils/fechas.js";
import { debeSuspenderse } from "./licencias.dias.js";
import { SELECCION_CURSO, diasDelCurso } from "./licencias.forma.js";
import { publicarAvisoDeCurso } from "./licencias.avisos.js";

/** Devuelve cuántos cursos suspendió en esta pasada. */
export async function procesarLicenciasVencidas(ahora = new Date()) {
  const hoy = textoAFecha(diaEnArgentina(ahora));
  const pendientes = await prisma.licencia_curso.findMany({
    where: { resolucion: "pendiente", licencias: { fecha_desde: { lte: hoy }, fecha_hasta: { gte: hoy } } },
    select: {
      ...SELECCION_CURSO,
      licencias: {
        select: {
          institucion_id: true,
          fecha_desde: true,
          fecha_hasta: true,
          profesores: { select: { nombre: true, apellido: true } },
        },
      },
    },
  });

  let suspendidos = 0;
  for (const curso of pendientes) {
    const licencia = curso.licencias;
    const dias = diasDelCurso(curso, fechaATexto(licencia.fecha_desde), fechaATexto(licencia.fecha_hasta));
    if (!debeSuspenderse({ dias, ahora })) continue;

    const autor = await usuarioDeInstitucion(licencia.institucion_id);
    // updateMany con resolucion 'pendiente' en el where: si la institución lo
    // resolvió justo ahora, no se pisa.
    const tomado = await prisma.$transaction(async (tx) => {
      const { count } = await tx.licencia_curso.updateMany({
        where: { id: curso.id, resolucion: "pendiente" },
        data: { resolucion: "suspendida", automatica: true },
      });
      if (count === 0) return false;
      await publicarAvisoDeCurso(tx, { curso, licencia, resolucion: "suspendida", autorUsuarioId: autor, hoy: diaEnArgentina(ahora) });
      return true;
    });
    if (!tomado) continue;
    suspendidos += 1;

    const docente = `${licencia.profesores.nombre} ${licencia.profesores.apellido}`;
    await notificar({
      usuarios: [autor],
      tipo: "ausencia",
      importancia: "alta",
      titulo: `Se avisó clase suspendida de ${curso.cursadas.materias.nombre} ${curso.cursadas.aulas.nombre}: la licencia de ${docente} no se resolvió a tiempo`,
      mensaje: "Si conseguiste suplente, todavía lo podés asignar: el aviso del mural se actualiza.",
      enlace: "/institucion/licencias",
    });
  }
  return suspendidos;
}
