/**
 * ESQUEMAS DE VALIDACIÓN DEL MÓDULO DOCENTE
 * -----------------------------------------------------------------------------
 * El código de invitación lo genera la API con randomBytes(9).base64url:
 * 12 caracteres de letras, números, "-" y "_". Cualquier otra cosa ni siquiera
 * llega a la base.
 */

import { z } from "zod";
// Niveles y días: una sola lista para toda la API (la de institución).
import { NIVELES, DIAS } from "../institucion/institucion.schemas.js";

export const esquemaCodigo = z
  .string()
  .regex(/^[A-Za-z0-9_-]{6,32}$/);

/** Cómo se postula: para dar la materia (titular) o para cubrirla (suplente). */
export const TIPOS_SOLICITUD = ["titular", "suplente"];

export const esquemaSolicitud = z.object({
  // Mensaje opcional para la institución ("Soy la titular de 3° B del año pasado").
  // Un texto vacío se guarda como null, no como "".
  mensaje: z.preprocess(
    (valor) => (typeof valor === "string" && valor.trim() === "" ? undefined : valor),
    z
      .string()
      .trim()
      .max(255, { error: "El mensaje puede tener hasta 255 caracteres" })
      .optional()
  ),
  // Sin tipo = titular (así siguen funcionando el link /unirse y la app móvil).
  tipo: z.enum(TIPOS_SOLICITUD, { error: "Tipo de postulación inválido" }).default("titular"),
});

/** Los id llegan en la URL como texto: se convierten y se validan. */
export const esquemaId = z.coerce.number().int().positive();

/**
 * GET /docente/instituciones              → TODAS las instituciones habilitadas
 * GET /docente/instituciones?buscar=epet  → hasta 10 que coinciden (autocompletado)
 *   &nivel=tecnico                        → solo ese nivel
 *   &libres=1                             → solo las que tienen materias sin docente
 */
export const esquemaBusqueda = z.object({
  buscar: z.preprocess(
    (valor) => (typeof valor === "string" && valor.trim() === "" ? undefined : valor),
    z
      .string()
      .trim()
      .min(2, { error: "Escribí al menos 2 letras del nombre" })
      .max(100, { error: "Puede tener hasta 100 caracteres" })
      .optional()
  ),
  nivel: z.preprocess(
    (valor) => (valor === "" ? undefined : valor),
    z.enum(NIVELES, { error: "Nivel inválido" }).optional()
  ),
  // Viene de la URL como texto: "1" o "true" = solo con materias libres.
  libres: z.preprocess((valor) => valor === "1" || valor === "true", z.boolean()),
});

// --- GET /docente/horarios?dia=lunes (aporte de Jorge) -----------------------

export const esquemaHorariosQuery = z.object({
  dia: z.enum(DIAS).optional(),
});
