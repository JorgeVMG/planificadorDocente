/**
 * ESQUEMAS DE VALIDACIÓN DE AVISOS (requisito "Publicar avisos importantes")
 * -----------------------------------------------------------------------------
 * Un aviso tiene título, descripción, vigencia (hasta qué día se muestra) y
 * destinatarios: toda la institución (si lo publica la institución) o uno o más
 * cursos (si lo publica un docente). La fecha de publicación la pone la base.
 * Límites tomados de la tabla publicaciones.
 */

import { z } from "zod";
import { esquemaFecha } from "../../utils/fechas.js";

export const esquemaId = z.coerce.number().int().positive();

// Un parámetro de la URL que no vino (o vino vacío: "?mes=") cuenta como "no elegido".
const vacioComoAusente = (valor) => (valor === undefined || valor === "" ? undefined : valor);

/**
 * Filtro de GET /avisos (query string): ?anio=2025&mes=3&origen=docentes
 * Todo es opcional: sin año ni mes, el servicio muestra el mes actual.
 *   origen  "propios"  → los avisos que escribió el usuario (por defecto)
 *           "docentes" → (solo institución) los que publicaron sus docentes
 */
export const esquemaFiltroAvisos = z.object({
  anio: z.preprocess(
    vacioComoAusente,
    z.coerce.number({ error: "Año inválido" }).int({ error: "Año inválido" })
      .min(2000, { error: "Año inválido" }).max(2100, { error: "Año inválido" }).optional()
  ),
  mes: z.preprocess(
    vacioComoAusente,
    z.coerce.number({ error: "Mes inválido" }).int({ error: "Mes inválido" })
      .min(1, { error: "Mes inválido" }).max(12, { error: "Mes inválido" }).optional()
  ),
  origen: z.preprocess(vacioComoAusente, z.enum(["propios", "docentes"], { error: "Origen inválido" }).default("propios")),
});

export const esquemaAviso = z.object({
  titulo: z
    .string({ error: "Ingresá un título" })
    .trim()
    .min(1, { error: "Ingresá un título" })
    .max(150, { error: "Puede tener hasta 150 caracteres" }),
  contenido: z
    .string({ error: "Escribí el aviso" })
    .trim()
    .min(1, { error: "Escribí el aviso" })
    .max(5000, { error: "Puede tener hasta 5000 caracteres" }),
  // Opcional: sin fecha, el aviso queda visible hasta que se borre.
  vigenteHasta: z.preprocess(
    (valor) => (valor === "" || valor === null ? undefined : valor),
    esquemaFecha.optional()
  ),
  // Cursos destinatarios. La institución no los manda: sus avisos son para toda
  // la institución. El docente tiene que elegir al menos uno (lo exige el servicio).
  aulas: z.array(z.coerce.number().int().positive(), { error: "Elegí al menos un curso" }).default([]),
});
