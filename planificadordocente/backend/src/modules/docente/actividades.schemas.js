
import { z } from "zod";

// Tipos permitidos por el ENUM de la tabla actividades.
const TIPOS_ACTIVIDAD = [
  "tema",
  "examen",
  "trabajo_practico",
];

// Convierte campos numéricos opcionales vacíos en null.
const numeroOpcional = (maximo = Number.MAX_SAFE_INTEGER) =>
  z.preprocess(
    (valor) => (valor === "" || valor === undefined ? null : valor),
    z.union([
      z.null(),
      z.coerce.number().int().min(0).max(maximo),
    ])
  );

// Convierte textos opcionales vacíos en null.
const textoOpcional = (maximo) =>
  z.preprocess(
    (valor) =>
      valor === "" || valor === undefined ? null : valor,
    z.union([
      z.null(),
      z.string().trim().max(maximo),
    ])
  );

// Comprueba que la fecha exista realmente en el calendario.
const fechaOpcional = z.preprocess(
  (valor) => (valor === "" || valor === undefined ? null : valor),
  z.union([
    z.null(),
    z.string().refine((fecha) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
        return false;
      }

      const [anio, mes, dia] = fecha.split("-").map(Number);
      const fechaReal = new Date(Date.UTC(anio, mes - 1, dia));

      return (
        fechaReal.getUTCFullYear() === anio &&
        fechaReal.getUTCMonth() === mes - 1 &&
        fechaReal.getUTCDate() === dia
      );
    }, { message: "La fecha no es válida. Usá AAAA-MM-DD." }),
  ])
);

export const esquemaCrearActividad = z.object({
  tipo: z.enum(TIPOS_ACTIVIDAD, {
    message: "El tipo de actividad no es válido.",
  }),

  titulo: z
    .string()
    .trim()
    .min(1, { message: "El título es obligatorio." })
    .max(200, {
      message: "El título no puede superar los 200 caracteres.",
    }),

  descripcion: textoOpcional(10000),

  contenido: textoOpcional(100000),

  fecha: fechaOpcional,

  orden: numeroOpcional(2147483647),

  duracion_clases: z.preprocess(
    (valor) => (valor === "" || valor === undefined ? null : valor),
    z.union([
      z.null(),
      z.coerce.number().int().positive().max(2147483647),
    ])
  ),

  generado_por_ia: z.boolean().default(false),

  actividad_referencia_id: z.preprocess(
    (valor) => (valor === "" || valor === undefined ? null : valor),
    z.union([
      z.null(),
      z.coerce.number().int().positive().max(2147483647),
    ])
  ),
});

// Al editar se cambian solo los datos que carga el docente: la cursada y los
// campos de IA (generado_por_ia, actividad_referencia_id) no se tocan.
export const esquemaEditarActividad = esquemaCrearActividad.pick({
  tipo: true,
  titulo: true,
  descripcion: true,
  contenido: true,
  fecha: true,
  orden: true,
  duracion_clases: true,
});

export const esquemaIdActividad = z.coerce
  .number()
  .int()
  .positive({ message: "El identificador debe ser positivo." });
