/**
 * ESQUEMAS DE VALIDACIÓN DE AUSENCIAS DEL DOCENTE (requisito "registrar ausencias")
 * -----------------------------------------------------------------------------
 * Límites tomados de la tabla ausencias_docente (migración 004).
 */

import { z } from "zod";
import { esquemaFecha } from "../../utils/fechas.js";

// Mismos valores que el ENUM ausencias_docente.motivo.
export const MOTIVOS = ["enfermedad", "turno_medico", "tramite", "capacitacion", "paro", "personal", "otro"];

export const esquemaId = z.coerce.number().int().positive();

const opcional = (esquema) =>
  z.preprocess(
    (valor) => (typeof valor === "string" && valor.trim() === "" ? undefined : valor),
    esquema.optional()
  );

export const esquemaAusencia = z.object({
  cursadaId: z.coerce.number({ error: "Elegí la materia" }).int().positive({ error: "Elegí la materia" }),
  fecha: esquemaFecha,
  motivo: z.enum(MOTIVOS, { error: "Elegí el motivo" }),
  detalle: opcional(z.string().trim().max(255, { error: "Puede tener hasta 255 caracteres" })),
  contenidosPendientes: opcional(z.string().trim().max(5000, { error: "Puede tener hasta 5000 caracteres" })),
  // true → además se publica un aviso en el mural del curso.
  avisarEnMural: z.boolean().default(true),
});

/** GET ?cursadaId=12 → filtra el historial por materia. */
export const esquemaFiltro = z.object({
  cursadaId: opcional(z.coerce.number().int().positive()),
});

/** PATCH /:id → { recuperada: true } cuando ya se dieron los contenidos pendientes. */
export const esquemaRecuperada = z.object({
  recuperada: z.boolean({ error: "Falta indicar si se recuperó" }),
});
