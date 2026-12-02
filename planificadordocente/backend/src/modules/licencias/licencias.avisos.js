/**
 * AVISO DEL MURAL DE UN CURSO DE LA LICENCIA
 * -----------------------------------------------------------------------------
 * Un aviso por curso resuelto ("Sin clase de…" o "…la dicta X (suplente)"),
 * publicado a nombre de la institución en el aula de ese curso y vigente hasta
 * el último día de la licencia. Si el curso ya tenía aviso (cambió la
 * resolución), se reescribe el mismo: nunca se duplica.
 *
 * Lo usan la institución al resolver y la pasada automática de las 7:00.
 * Nunca recibe el motivo ni el detalle: textoAviso solo arma con lo publicable.
 */

import { fechaATexto, finDelDiaArgentina, hoyArgentina } from "../../utils/fechas.js";
import { textoAviso, rangoDelAviso } from "./licencias.dias.js";

/**
 * tx               cliente de Prisma (dentro de una transacción)
 * curso            fila de licencia_curso con { id, publicacion_id, cursadas: { aula_id, materias, aulas } }
 * licencia         { institucion_id, fecha_desde, fecha_hasta }
 * resolucion       'suplente' | 'suspendida'
 * suplente         nombre a mostrar (solo con 'suplente')
 * autorUsuarioId   la cuenta de la institución
 * hoy              "AAAA-MM-DD" (Argentina): el aviso anuncia desde hoy, nunca días pasados
 * Devuelve el id de la publicación (o null si la licencia ya terminó: no se avisa nada).
 */
export async function publicarAvisoDeCurso(tx, { curso, licencia, resolucion, suplente = null, autorUsuarioId, hoy = hoyArgentina() }) {
  const rango = rangoDelAviso({ desde: fechaATexto(licencia.fecha_desde), hasta: fechaATexto(licencia.fecha_hasta), hoy });
  if (!rango) return curso.publicacion_id ?? null;
  const { desde, hasta } = rango;
  const { titulo, contenido } = textoAviso({
    materia: curso.cursadas.materias.nombre,
    aula: curso.cursadas.aulas.nombre,
    desde,
    hasta,
    resolucion,
    suplente,
  });
  const datos = { titulo, contenido, fecha_expiracion: finDelDiaArgentina(hasta) };

  if (curso.publicacion_id) {
    // updateMany: si alguien borró el aviso desde "Avisos", no falla; se crea uno nuevo.
    const { count } = await tx.publicaciones.updateMany({ where: { id: curso.publicacion_id }, data: datos });
    if (count > 0) return curso.publicacion_id;
  }

  const aviso = await tx.publicaciones.create({
    data: {
      ...datos,
      tipo: "aviso",
      autor_usuario_id: autorUsuarioId,
      institucion_id: licencia.institucion_id,
      publicacion_aula: { create: [{ aula_id: curso.cursadas.aula_id }] },
    },
    select: { id: true },
  });
  await tx.licencia_curso.update({ where: { id: curso.id }, data: { publicacion_id: aviso.id } });
  return aviso.id;
}
