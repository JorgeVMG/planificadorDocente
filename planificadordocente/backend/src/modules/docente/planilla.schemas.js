/**
 * ESQUEMAS DE VALIDACIÓN DE LA PLANILLA DEL AULA (requisito "crear planillas alumnos")
 * -----------------------------------------------------------------------------
 * Alumnos, asistencia, notas y anotaciones. Los límites salen de las tablas
 * estudiantes, asistencias, notas y observaciones del esquema v2.
 */

import { z } from "zod";
import { esquemaFecha } from "../../utils/fechas.js";

// Mismos valores que el ENUM asistencias.estado de la base.
export const ESTADOS_ASISTENCIA = ["presente", "ausente", "tarde", "justificado"];

/** Los id llegan en la URL como texto: se convierten y se validan. */
export const esquemaId = z.coerce.number().int().positive();

// Un campo de texto vacío ("") se trata como "no vino".
const opcional = (esquema) =>
  z.preprocess(
    (valor) => (typeof valor === "string" && valor.trim() === "" ? undefined : valor),
    esquema.optional()
  );

// --- Alumnos -------------------------------------------------------------------

export const esquemaAlumno = z.object({
  apellido: z
    .string({ error: "Ingresá el apellido" })
    .trim()
    .min(1, { error: "Ingresá el apellido" })
    .max(100, { error: "Puede tener hasta 100 caracteres" }),
  nombre: z
    .string({ error: "Ingresá el nombre" })
    .trim()
    .min(1, { error: "Ingresá el nombre" })
    .max(100, { error: "Puede tener hasta 100 caracteres" }),
  // Opcional, pero si viene sirve para no duplicar al alumno en la institución.
  dni: opcional(z.string().trim().regex(/^\d{7,8}$/, { error: "El DNI son 7 u 8 números, sin puntos" })),
  contactoTutor: opcional(z.string().trim().max(150, { error: "Puede tener hasta 150 caracteres" })),
});

// --- Anotaciones (tabla observaciones) -----------------------------------------

export const esquemaObservacion = z.object({
  matriculaId: z.coerce.number({ error: "Falta el alumno" }).int().positive({ error: "Falta el alumno" }),
  tipo: opcional(z.string().trim().max(50, { error: "Puede tener hasta 50 caracteres" })),
  texto: z
    .string({ error: "Escribí la anotación" })
    .trim()
    .min(1, { error: "Escribí la anotación" })
    .max(2000, { error: "Puede tener hasta 2000 caracteres" }),
});

// --- Asistencia ----------------------------------------------------------------

/** GET ?fecha=2026-10-20 (si no viene, la API usa la fecha de hoy). */
export const esquemaConsultaAsistencia = z.object({
  fecha: esquemaFecha.optional(),
});

/** PUT: el estado de cada alumno en una fecha. */
export const esquemaAsistencia = z.object({
  fecha: esquemaFecha,
  registros: z
    .array(
      z.object({
        matriculaId: esquemaId,
        estado: z.enum(ESTADOS_ASISTENCIA, { error: "Estado de asistencia inválido" }),
      })
    )
    .min(1, { error: "No hay alumnos para registrar" }),
});

// --- Notas ---------------------------------------------------------------------

/**
 * Una "evaluación" (TP 1, Prueba de fracciones...) con la nota de cada alumno.
 * Los alumnos sin nota simplemente no vienen en el arreglo.
 */
export const esquemaEvaluacion = z.object({
  tipoEvaluacion: z
    .string({ error: "Poné un nombre a la evaluación" })
    .trim()
    .min(1, { error: "Poné un nombre a la evaluación (ej.: TP 1)" })
    .max(100, { error: "Puede tener hasta 100 caracteres" }),
  periodo: opcional(z.string().trim().max(50, { error: "Puede tener hasta 50 caracteres" })),
  fecha: esquemaFecha,
  notas: z
    .array(
      z.object({
        matriculaId: esquemaId,
        valor: z.coerce
          .number({ error: "La nota tiene que ser un número" })
          .min(1, { error: "Las notas van de 1 a 10" })
          .max(10, { error: "Las notas van de 1 a 10" }),
      })
    )
    .min(1, { error: "Cargá al menos una nota" }),
});
