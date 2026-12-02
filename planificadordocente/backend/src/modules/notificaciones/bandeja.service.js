/**
 * SERVICIO: LA BANDEJA DE NOTIFICACIONES (docente e institución)
 * -----------------------------------------------------------------------------
 * Lo que antes era solo del docente (docente/notificaciones.service.js), ahora
 * para las dos cuentas. Cada función recibe el usuario de la sesión
 * (req.usuario = { id, tipo }).
 *
 * Preferencias:
 *   - docente: anticipación de los recordatorios, temas, exámenes y mail.
 *   - institución: solo el mail (los recordatorios son cosa del docente).
 */

import { prisma } from "../../config/prisma.js";
import { ErrorDelAula } from "../docente/acceso.js";
import { correoDisponible } from "../../utils/correo.js";
import { generarRecordatorios, PREFERENCIAS_POR_DEFECTO } from "../docente/recordatorios.service.js";
import { fechaATexto } from "../../utils/fechas.js";
import { contarNoLeidas, anunciarEnVivo } from "./notificar.js";

const LIMITE = 50;

export { contarNoLeidas };

/** GET /notificaciones[?limite=8] → las últimas (no leídas primero) y cuántas no leyó. */
export async function listarNotificaciones(usuario, { limite = LIMITE } = {}) {
  const [noLeidas, filas] = await Promise.all([
    contarNoLeidas(usuario.id),
    prisma.notificaciones.findMany({
      where: { usuario_id: usuario.id },
      orderBy: [{ leido: "asc" }, { fecha_creacion: "desc" }, { id: "desc" }],
      take: Math.min(Math.max(Number(limite) || LIMITE, 1), LIMITE),
      select: {
        id: true,
        tipo: true,
        importancia: true,
        titulo: true,
        mensaje: true,
        enlace: true,
        leido: true,
        fecha_creacion: true,
        actividades: { select: { id: true, tipo: true, fecha: true, cursada_id: true } },
      },
    }),
  ]);

  return {
    noLeidas,
    notificaciones: filas.map((n) => ({
      id: n.id,
      tipo: n.tipo,
      importancia: n.importancia,
      titulo: n.titulo,
      mensaje: n.mensaje,
      leido: n.leido,
      fecha: n.fecha_creacion.toISOString(),
      // Los recordatorios no tienen enlace guardado: llevan a la materia de su actividad.
      enlace: n.enlace ?? (n.actividades ? `/docente/cursadas/${n.actividades.cursada_id}` : null),
      actividad: n.actividades
        ? { id: n.actividades.id, tipo: n.actividades.tipo, fecha: fechaATexto(n.actividades.fecha), cursadaId: n.actividades.cursada_id }
        : null,
    })),
  };
}

/** PATCH /notificaciones/:id/leida — solo las propias (si no es suya: 404). */
export async function marcarLeida(usuario, notificacionId) {
  const { count } = await prisma.notificaciones.updateMany({
    where: { id: notificacionId, usuario_id: usuario.id },
    data: { leido: true },
  });
  if (count === 0) throw new ErrorDelAula("La notificación no existe", { status: 404 });
  await anunciarEnVivo(usuario.id); // las otras pestañas abiertas bajan el contador
}

/** POST /notificaciones/leer-todas */
export async function marcarTodasLeidas(usuario) {
  const { count } = await prisma.notificaciones.updateMany({
    where: { usuario_id: usuario.id, leido: false },
    data: { leido: true },
  });
  await anunciarEnVivo(usuario.id);
  return count;
}

const aFormaPreferencias = (usuario, fila) =>
  usuario.tipo === "institucion"
    ? { email: fila.notif_email, emailDisponible: correoDisponible() }
    : {
        anticipacionDias: fila.anticipacion_dias,
        temas: fila.notif_cambios_temas,
        examenes: fila.notif_examenes,
        email: fila.notif_email,
        emailDisponible: correoDisponible(), // si el servidor no tiene SMTP, el email no se puede activar
      };

/** GET /notificaciones/preferencias (si nunca las guardó: las de fábrica). */
export async function verPreferencias(usuario) {
  const fila = await prisma.preferencias_notificacion.findUnique({ where: { usuario_id: usuario.id } });
  return aFormaPreferencias(usuario, fila ?? PREFERENCIAS_POR_DEFECTO);
}

/**
 * PUT /notificaciones/preferencias
 * Docente: guarda todo y enseguida genera los recordatorios que correspondan
 * con la nueva anticipación. Institución: solo el mail.
 */
export async function guardarPreferencias(usuario, datos) {
  if (datos.email && !correoDisponible()) {
    throw new ErrorDelAula("El envío de correos no está configurado en el servidor", { status: 409, campo: "email" });
  }
  const valores =
    usuario.tipo === "institucion"
      ? { notif_email: datos.email }
      : {
          anticipacion_dias: datos.anticipacionDias,
          notif_cambios_temas: datos.temas,
          notif_examenes: datos.examenes,
          notif_email: datos.email,
        };
  const fila = await prisma.preferencias_notificacion.upsert({
    where: { usuario_id: usuario.id },
    create: { usuario_id: usuario.id, ...valores },
    update: valores,
  });
  const nuevos = usuario.tipo === "institucion" ? 0 : await generarRecordatorios({ usuarioId: usuario.id });
  return { preferencias: aFormaPreferencias(usuario, fila), nuevos };
}
