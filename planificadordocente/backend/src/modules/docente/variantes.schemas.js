/**
 * ESQUEMAS DE VALIDACIÓN DEL ASISTENTE DE IA PARA EXÁMENES Y TP
 *   - Variar: generar versiones equivalentes de un examen o TP.
 *   - Revisar: controlar una consigna y proponer una versión corregida/actualizada.
 */

import { z } from "zod";

export const esquemaId = z.coerce.number().int().positive();

export const MAXIMO_VARIANTES = 3;

/** Indicaciones opcionales del docente para la IA (texto vacío = sin indicaciones). */
const indicaciones = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
  z.string().trim().max(500, { error: "Puede tener hasta 500 caracteres" }).optional()
);

/** La consigna tal como la dejó el docente (pudo editar lo que propuso la IA). */
const consigna = z
  .string({ error: "La consigna no puede quedar vacía" })
  .trim()
  .min(1, { error: "La consigna no puede quedar vacía" })
  .max(100000, { error: "La consigna es demasiado larga" });

/** POST /actividades/:id/variantes → { cantidad, indicaciones? } */
export const esquemaPedido = z.object({
  cantidad: z.coerce
    .number({ error: "Elegí cuántas variantes" })
    .int()
    .min(1, { error: "Pedí al menos una variante" })
    .max(MAXIMO_VARIANTES, { error: `Se pueden pedir hasta ${MAXIMO_VARIANTES} por vez` }),
  indicaciones,
});

/** POST /actividades/:id/variantes/aceptar → la variante tal como la dejó el docente (pudo editarla). */
export const esquemaVariante = z.object({
  titulo: z
    .string({ error: "Ingresá un título" })
    .trim()
    .min(1, { error: "Ingresá un título" })
    .max(200, { error: "Puede tener hasta 200 caracteres" }),
  consigna,
});

/** POST /actividades/:id/revision → { indicaciones? } */
export const esquemaPedidoRevision = z.object({ indicaciones });

/** POST /actividades/:id/revision/aplicar → { consigna } (reemplaza la consigna de la actividad) */
export const esquemaAplicarRevision = z.object({ consigna });

/** Lo que tiene que devolver la IA (se valida: no se confía en el formato que manda). */
export const esquemaRespuestaIA = z.object({
  variantes: z
    .array(
      z.object({
        titulo: z.string().trim().min(1).max(200),
        consigna: z.string().trim().min(1).max(100000),
      })
    )
    .min(1),
});

/** El mismo formato, como JSON Schema, para pedírselo a Gemini (responseJsonSchema). */
export const ESQUEMA_JSON_RESPUESTA = {
  type: "object",
  properties: {
    variantes: {
      type: "array",
      minItems: 1,
      maxItems: MAXIMO_VARIANTES,
      items: {
        type: "object",
        properties: {
          titulo: { type: "string", description: "Título corto de la variante" },
          consigna: { type: "string", description: "La consigna completa de la variante, lista para entregar" },
        },
        required: ["titulo", "consigna"],
      },
    },
  },
  required: ["variantes"],
};

/** Qué controla la revisión. La pantalla muestra cada observación con su etiqueta. */
export const TIPOS_OBSERVACION = ["error", "claridad", "dificultad", "actualizacion", "formato"];

/** Lo que tiene que devolver la IA al revisar una consigna (se valida igual que las variantes). */
export const esquemaRespuestaRevision = z.object({
  resumen: z.string().trim().min(1).max(2000),
  observaciones: z
    .array(z.object({ tipo: z.enum(TIPOS_OBSERVACION), texto: z.string().trim().min(1).max(1000) }))
    .max(20),
  consignaActualizada: z.string().trim().min(1).max(100000),
});

export const ESQUEMA_JSON_REVISION = {
  type: "object",
  properties: {
    resumen: { type: "string", description: "Una o dos oraciones con el estado general de la consigna" },
    observaciones: {
      type: "array",
      maxItems: 12,
      items: {
        type: "object",
        properties: {
          tipo: { type: "string", enum: TIPOS_OBSERVACION },
          texto: { type: "string", description: "Qué hay que corregir y dónde (inciso o punto)" },
        },
        required: ["tipo", "texto"],
      },
    },
    consignaActualizada: { type: "string", description: "La consigna completa con las correcciones aplicadas" },
  },
  required: ["resumen", "observaciones", "consignaActualizada"],
};
