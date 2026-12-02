/**
 * FECHAS: validación y conversión en un solo lugar
 * -----------------------------------------------------------------------------
 * Hay dos clases de fecha en la base y conviene no mezclarlas:
 *
 *   1) Columnas DATE (asistencias.fecha, notas.fecha, ausencias_docente.fecha):
 *      son un DÍA, sin hora. Viajan como texto "2026-10-20". Prisma las
 *      representa con un Date a las 00:00 UTC, así que convertimos con
 *      textoAFecha / fechaATexto y nunca usamos la hora.
 *
 *   2) Columnas DATETIME (publicaciones.fecha_expiracion): son un INSTANTE.
 *      Convención del proyecto: se guardan en UTC y se muestran en hora
 *      argentina. finDelDiaArgentina convierte "vigente hasta el 25/10" en el
 *      instante exacto 25/10 23:59:59 de Buenos Aires.
 */

import { z } from "zod";

const ZONA_ARGENTINA = "America/Argentina/Buenos_Aires";

/** "2026-10-20": formato AAAA-MM-DD que además existe en el calendario (rechaza 2026-02-30). */
export const esquemaFecha = z
  .string({ error: "Ingresá la fecha" })
  .regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Fecha inválida (AAAA-MM-DD)" })
  .refine((texto) => {
    const fecha = new Date(`${texto}T00:00:00Z`);
    return !Number.isNaN(fecha.getTime()) && fecha.toISOString().startsWith(texto);
  }, { error: "Esa fecha no existe" });

/**
 * La fecha de HOY en Argentina, como texto "AAAA-MM-DD".
 * (El servidor podría estar en otra zona horaria: a las 22 h de Argentina ya es
 * "mañana" en UTC.) El formato "en-CA" es justamente AAAA-MM-DD.
 */
export function hoyArgentina() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONA_ARGENTINA }).format(new Date());
}

/** "2026-10-20" → Date listo para una columna DATE. */
export const textoAFecha = (texto) => new Date(`${texto}T00:00:00Z`);

/** Date de una columna DATE → "2026-10-20" (o null si la columna está vacía). */
export const fechaATexto = (fecha) => (fecha ? fecha.toISOString().slice(0, 10) : null);

/** "2026-10-25" → el último segundo de ese día en Buenos Aires (Argentina es UTC-3 todo el año). */
export const finDelDiaArgentina = (texto) => new Date(`${texto}T23:59:59-03:00`);

/** "2026-11-10" + "14:30" (hora argentina) → el instante, para una columna DATETIME. */
export const instanteArgentina = (texto, hora) => new Date(`${texto}T${hora}:00-03:00`);

/** Instante (DATETIME) → la hora que era en Argentina, como "HH:MM". */
export function horaEnArgentina(instante) {
  if (!instante) return null;
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: ZONA_ARGENTINA,
  }).format(instante);
}

/** Instante (DATETIME) → el día que era en Argentina, como "AAAA-MM-DD". */
export function diaEnArgentina(instante) {
  if (!instante) return null;
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONA_ARGENTINA }).format(instante);
}
