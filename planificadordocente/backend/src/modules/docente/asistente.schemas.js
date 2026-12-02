/**
 * ESQUEMAS DEL CHAT DEL ASISTENTE DE IA (sección "Exámenes y TP")
 */

import { z } from "zod";
import { esquemaFecha } from "../../utils/fechas.js";

export const TIPOS_EVALUACION = ["examen", "trabajo_practico"];
export const ESTADOS_EJERCICIO = ["pendiente", "aprobado", "rechazado"];
export const MAXIMO_EJERCICIOS = 30;

const id = z.coerce.number({ error: "Elegí la materia" }).int().positive({ error: "Elegí la materia" });
const texto = (maximo, nombre) =>
  z
    .string({ error: `Completá ${nombre}` })
    .trim()
    .min(1, { error: `Completá ${nombre}` })
    .max(maximo, { error: `${nombre[0].toUpperCase()}${nombre.slice(1)} puede tener hasta ${maximo} caracteres` });
const opcional = (maximo) =>
  z.preprocess((v) => (v === null || (typeof v === "string" && v.trim() === "") ? undefined : v), z.string().trim().max(maximo).optional());
const puntaje = z.preprocess(
  (v) => (v === "" || v === undefined ? null : v),
  z.coerce.number({ error: "El puntaje tiene que ser un número" }).min(0).max(100).nullable()
);

/** El borrador que el docente está controlando (se le manda a la IA como contexto). */
const esquemaBorrador = z.object({
  tipo: z.enum(TIPOS_EVALUACION),
  titulo: z.string().trim().max(200),
  indicaciones: opcional(2000),
  ejercicios: z
    .array(z.object({ enunciado: z.string().trim().max(5000), puntaje, estado: z.enum(ESTADOS_EJERCICIO) }))
    .max(MAXIMO_EJERCICIOS),
});

/** POST /docente/asistente/chat */
export const esquemaChat = z.object({
  cursadaId: id,
  mensajes: z
    .array(z.object({ rol: z.enum(["docente", "asistente"]), texto: texto(6000, "el mensaje") }))
    .min(1, { error: "Escribí un mensaje" })
    .max(40, { error: "La conversación es muy larga: empezá una nueva" })
    .refine((lista) => lista.at(-1)?.rol === "docente", { error: "El último mensaje tiene que ser del docente" }),
  borrador: esquemaBorrador.nullish(),
});

/** POST /docente/asistente/guardar — solo los ejercicios que el docente aprobó (o modificó). */
export const esquemaGuardar = z.object({
  cursadaId: id,
  tipo: z.enum(TIPOS_EVALUACION, { error: "Elegí si es un examen o un trabajo práctico" }),
  titulo: texto(200, "el título"),
  indicaciones: opcional(2000),
  fecha: z.preprocess((v) => (v === "" || v === undefined ? null : v), esquemaFecha.nullable()),
  ejercicios: z
    .array(z.object({ enunciado: texto(5000, "el enunciado"), puntaje }))
    .min(1, { error: "Aprobá al menos un ejercicio" })
    .max(MAXIMO_EJERCICIOS),
});

/** Lo que tiene que devolver la IA en cada turno del chat. */
export const esquemaRespuestaChat = z.object({
  respuesta: z.string().trim().min(1).max(6000),
  propuesta: z
    .object({
      tipo: z.enum(TIPOS_EVALUACION),
      titulo: z.string().trim().min(1).max(200),
      indicaciones: z.string().trim().max(2000).optional(),
      ejercicios: z
        .array(z.object({ enunciado: z.string().trim().min(1).max(5000), puntaje: z.number().min(0).max(100).nullish() }))
        .min(1)
        .max(MAXIMO_EJERCICIOS),
    })
    .nullish(),
});

export const ESQUEMA_JSON_CHAT = {
  type: "object",
  properties: {
    respuesta: { type: "string", description: "Lo que le contestás al docente, breve" },
    propuesta: {
      type: "object",
      description: "Solo si el docente pidió crear o cambiar un examen o TP: la propuesta completa",
      properties: {
        tipo: { type: "string", enum: TIPOS_EVALUACION },
        titulo: { type: "string" },
        indicaciones: { type: "string", description: "Indicaciones generales para los alumnos (opcional)" },
        ejercicios: {
          type: "array",
          maxItems: MAXIMO_EJERCICIOS,
          items: {
            type: "object",
            properties: {
              enunciado: { type: "string", description: "El ejercicio completo, sin el número adelante" },
              puntaje: { type: "number" },
            },
            required: ["enunciado"],
          },
        },
      },
      required: ["tipo", "titulo", "ejercicios"],
    },
  },
  required: ["respuesta"],
};
