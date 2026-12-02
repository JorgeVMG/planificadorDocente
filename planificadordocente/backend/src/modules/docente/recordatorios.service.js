/**
 * RECORDATORIOS DE CONTENIDOS A PREPARAR (requisito "personalizar notificaciones")
 * -----------------------------------------------------------------------------
 * "El profesor indicará con cuánto tiempo de anticipación se le notificará
 *  sobre los contenidos que tiene que preparar para las clases."
 *
 * Cada docente elige en sus preferencias (preferencias_notificacion,
 * migración 006):
 *   anticipacion_dias    → cuántos días antes (1 a 14; si no eligió, 2)
 *   notif_cambios_temas  → avisarle de los TEMAS a dar
 *   notif_examenes       → avisarle de los EXÁMENES y entregas de TP
 *   notif_email          → además del aviso en la plataforma, un correo
 *
 * generarRecordatorios() mira las actividades con fecha de la planificación de
 * cada materia (las variantes de IA no: son versiones del mismo examen) y, a
 * las que entran en la anticipación de su docente, les crea una notificación
 * tipo 'recordatorio'. El índice único uq_notif_actividad hace que correrlo
 * muchas veces no duplique nada (createMany con skipDuplicates).
 * Lo corre server.js al arrancar y después cada hora, y la API al guardar las
 * preferencias de un docente (solo para él).
 *
 * enviarRecordatoriosPorCorreo() junta los recordatorios todavía no enviados de
 * quienes pidieron email y les manda UN correo con todos (no uno por actividad).
 *
 * procesarRecordatorios() además manda el resumen diario de las novedades
 * menores (notificaciones/resumen.service.js), que sale desde las 18 h, y
 * suspende las clases de licencias sin resolver (licencias/licencias.automatica.js).
 */

import { prisma } from "../../config/prisma.js";
import { hoyArgentina, textoAFecha, fechaATexto } from "../../utils/fechas.js";
import { correoDisponible, enviarCorreo, escaparHtml } from "../../utils/correo.js";
import { anunciarEnVivo } from "../notificaciones/notificar.js";
import { enviarPush } from "../notificaciones/push.service.js";
import { enviarResumenDiario } from "../notificaciones/resumen.service.js";
import { procesarLicenciasVencidas } from "../licencias/licencias.automatica.js";

export const ANTICIPACION_MAXIMA = 14;
export const PREFERENCIAS_POR_DEFECTO = {
  anticipacion_dias: 2,
  notif_examenes: true,
  notif_cambios_temas: true,
  notif_email: true, // migración 009: el mail viene activado
};

const NOMBRE_TIPO = { tema: "Tema", examen: "Examen", trabajo_practico: "Entrega de TP" };

/** Días entre dos "AAAA-MM-DD" (b - a). */
const diasEntre = (a, b) => Math.round((textoAFecha(b) - textoAFecha(a)) / 86400000);
const sumarDias = (texto, dias) => {
  const fecha = textoAFecha(texto);
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fechaATexto(fecha);
};
const cuando = (dias) => (dias === 0 ? "Hoy" : dias === 1 ? "Mañana" : `En ${dias} días`);
const fechaLegible = (texto) => texto.split("-").reverse().join("/");

/**
 * Crea los recordatorios que correspondan HOY. usuarioId (opcional) limita a un
 * docente. Devuelve cuántos recordatorios nuevos se crearon.
 */
export async function generarRecordatorios({ usuarioId = null, hoy = hoyArgentina() } = {}) {
  const actividades = await prisma.actividades.findMany({
    where: {
      actividad_referencia_id: null, // sin variantes de IA
      fecha: { gte: textoAFecha(hoy), lte: textoAFecha(sumarDias(hoy, ANTICIPACION_MAXIMA)) },
      // Al docente titular de la materia.
      cursadas: usuarioId
        ? { profesores_cursadas_profesor_idToprofesores: { usuario_id: usuarioId } }
        : { profesor_id: { not: null } },
    },
    select: {
      id: true,
      tipo: true,
      titulo: true,
      descripcion: true,
      fecha: true,
      cursadas: {
        select: {
          id: true,
          materias: { select: { nombre: true } },
          aulas: { select: { nombre: true } },
          profesores_cursadas_profesor_idToprofesores: {
            select: {
              usuario_id: true,
              usuarios: { select: { preferencias_notificacion: true } },
            },
          },
        },
      },
    },
  });

  const filas = [];
  for (const a of actividades) {
    const profesor = a.cursadas.profesores_cursadas_profesor_idToprofesores;
    if (!profesor) continue;
    const prefs = profesor.usuarios.preferencias_notificacion ?? PREFERENCIAS_POR_DEFECTO;
    const fecha = fechaATexto(a.fecha);
    const dias = diasEntre(hoy, fecha);
    if (dias > prefs.anticipacion_dias) continue;
    if (a.tipo === "tema" ? !prefs.notif_cambios_temas : !prefs.notif_examenes) continue;

    const materia = `${a.cursadas.materias.nombre} · ${a.cursadas.aulas.nombre}`;
    filas.push({
      usuario_id: profesor.usuario_id,
      actividad_id: a.id,
      tipo: "recordatorio",
      titulo: `${cuando(dias)}: ${NOMBRE_TIPO[a.tipo] ?? a.tipo} "${a.titulo}"`.slice(0, 150),
      mensaje: [`${materia} — ${fechaLegible(fecha)}.`, a.descripcion].filter(Boolean).join("\n"),
      enlace: `/docente/cursadas/${a.cursadas.id}`,
    });
  }

  if (filas.length === 0) return 0;
  // createMany no devuelve las filas en MariaDB; guardamos las que todavía no
  // existen para poder enviar push solo por recordatorios recién creados.
  const existentes = await prisma.notificaciones.findMany({
    where: { actividad_id: { in: filas.map((fila) => fila.actividad_id) } },
    select: { actividad_id: true },
  });
  const idsExistentes = new Set(existentes.map((fila) => fila.actividad_id));
  const candidatasPush = filas.filter((fila) => !idsExistentes.has(fila.actividad_id));
  const { count } = await prisma.notificaciones.createMany({ data: filas, skipDuplicates: true });
  // Campanita en vivo: a quien le tocó algún recordatorio se le actualiza el
  // contador en las pestañas abiertas (sin aviso emergente: titulo null).
  if (count > 0) {
    for (const usuarioId of new Set(filas.map((f) => f.usuario_id))) await anunciarEnVivo(usuarioId);
    if (candidatasPush.length > 0) {
      const nuevas = await prisma.notificaciones.findMany({
        where: { actividad_id: { in: candidatasPush.map((fila) => fila.actividad_id) } },
      });
      void enviarPush(nuevas);
    }
  }
  return count;
}

/**
 * Manda por correo los recordatorios pendientes de quienes lo pidieron.
 * Devuelve cuántos correos se mandaron. Si el SMTP no está configurado, no hace nada.
 */
export async function enviarRecordatoriosPorCorreo() {
  if (!correoDisponible()) return 0;

  const hace2Dias = new Date(Date.now() - 2 * 86400000); // no mandar recordatorios viejos
  const pendientes = await prisma.notificaciones.findMany({
    where: {
      tipo: "recordatorio",
      enviado: false,
      fecha_creacion: { gte: hace2Dias },
      // El mail viene activado (migración 009): sin fila de preferencias también cuenta.
      usuarios: {
        activo: true,
        OR: [{ preferencias_notificacion: { is: null } }, { preferencias_notificacion: { is: { notif_email: true } } }],
      },
    },
    orderBy: [{ usuario_id: "asc" }, { id: "asc" }],
    select: {
      id: true,
      usuario_id: true,
      titulo: true,
      mensaje: true,
      usuarios: { select: { email: true } },
      actividades: { select: { cursada_id: true } },
    },
  });

  const porUsuario = new Map();
  for (const n of pendientes) {
    if (!porUsuario.has(n.usuario_id)) porUsuario.set(n.usuario_id, []);
    porUsuario.get(n.usuario_id).push(n);
  }

  const sitio = (process.env.FRONTEND_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  let enviados = 0;
  for (const lista of porUsuario.values()) {
    const asunto = lista.length === 1 ? `Para preparar: ${lista[0].titulo}` : `Tenés ${lista.length} cosas para preparar`;
    const link = (n) => (n.actividades ? `${sitio}/docente/cursadas/${n.actividades.cursada_id}` : `${sitio}/docente/notificaciones`);
    const texto = [
      "Hola. Estas son las clases y evaluaciones que se acercan:",
      "",
      ...lista.map((n) => `• ${n.titulo}\n  ${(n.mensaje ?? "").replace(/\n/g, "\n  ")}\n  ${link(n)}`),
      "",
      `Podés cambiar con cuánta anticipación te avisamos en ${sitio}/docente/notificaciones`,
    ].join("\n");
    const html = `<p>Hola. Estas son las clases y evaluaciones que se acercan:</p><ul>${lista
      .map((n) => `<li><a href="${link(n)}"><strong>${escaparHtml(n.titulo)}</strong></a><br>${escaparHtml(n.mensaje).replace(/\n/g, "<br>")}</li>`)
      .join("")}</ul><p style="color:#71717a;font-size:13px">Podés cambiar con cuánta anticipación te avisamos en <a href="${sitio}/docente/notificaciones">Notificaciones</a>.</p>`;

    try {
      await enviarCorreo({ para: lista[0].usuarios.email, asunto, texto, html });
      await prisma.notificaciones.updateMany({ where: { id: { in: lista.map((n) => n.id) } }, data: { enviado: true } });
      enviados += 1;
    } catch (error) {
      // Un correo que falla no frena a los demás; queda pendiente para la próxima pasada.
      console.error("[recordatorios] no se pudo mandar el correo:", error.message);
    }
  }
  return enviados;
}

let pasadaEnCurso = false;

/**
 * Una pasada completa: generar + mandar correos. Nunca tira: registra el error y sigue.
 * Si la pasada anterior todavía no terminó (un servidor de correo lento, por
 * ejemplo), esta se saltea: dos pasadas a la vez mandarían el mismo correo dos veces.
 */
export async function procesarRecordatorios() {
  if (pasadaEnCurso) return;
  pasadaEnCurso = true;
  try {
    const nuevos = await generarRecordatorios();
    const correos = await enviarRecordatoriosPorCorreo();
    const resumenes = await enviarResumenDiario(); // novedades menores: un mail por día, desde las 18 h
    if (nuevos || correos || resumenes) {
      console.log(`[recordatorios] ${nuevos} nuevos, ${correos} correos enviados, ${resumenes} resúmenes diarios`);
    }
  } catch (error) {
    console.error("[recordatorios] falló la pasada:", error.message);
  } finally {
    pasadaEnCurso = false;
  }

  // Licencias sin resolver el día de la clase → "Clase suspendida" desde las 7:00.
  // Aparte del try de arriba: si falla una, la otra igual corre.
  try {
    const suspendidos = await procesarLicenciasVencidas();
    if (suspendidos) console.log(`[licencias] ${suspendidos} cursos suspendidos automáticamente`);
  } catch (error) {
    console.error("[licencias] falló la suspensión automática:", error.message);
  }
}
