/**
 * ESQUEMAS DE VALIDACIÓN DE LA AGENDA DEL DOCENTE (requisito "organizar horarios")
 * -----------------------------------------------------------------------------
 * Un evento personal tiene un día (o varios) y, opcionalmente, un horario.
 * Sin horas es "todo el día". Las horas son de Argentina; el servicio las
 * convierte a un instante (UTC) para guardarlas en la columna DATETIME.
 */

import { z } from "zod";
import { esquemaFecha } from "../../utils/fechas.js";

// Tipos que puede agendar un docente para sí mismo (ENUM eventos.tipo).
// feriado, acto y jornada son del calendario nacional o institucional.
export const TIPOS_EVENTO_PERSONAL = ["salida", "turno_medico", "licencia", "evento", "otro"];

export const esquemaId = z.coerce.number().int().positive();

const MAXIMO_DIAS_CONSULTA = 62;

/** Campos opcionales: un texto vacío (o null) es "no vino". */
const opcional = (esquema) =>
  z.preprocess(
    (valor) => (valor === null || (typeof valor === "string" && valor.trim() === "") ? undefined : valor),
    esquema.optional()
  );

const esquemaHora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: "Hora inválida (HH:MM)" });

export const esquemaEvento = z
  .object({
    tipo: z.enum(TIPOS_EVENTO_PERSONAL, { error: "Elegí el tipo" }),
    titulo: z
      .string({ error: "Ingresá un título" })
      .trim()
      .min(1, { error: "Ingresá un título" })
      .max(150, { error: "Puede tener hasta 150 caracteres" }),
    descripcion: opcional(z.string().trim().max(2000, { error: "Puede tener hasta 2000 caracteres" })),
    fecha: esquemaFecha,
    fechaFin: opcional(esquemaFecha), // si dura varios días
    horaInicio: opcional(esquemaHora),
    horaFin: opcional(esquemaHora),
  })
  .superRefine((datos, ctx) => {
    const fin = datos.fechaFin ?? datos.fecha;
    if (Boolean(datos.horaInicio) !== Boolean(datos.horaFin)) {
      ctx.addIssue({
        code: "custom",
        path: [datos.horaInicio ? "horaFin" : "horaInicio"],
        message: "Completá las dos horas, o ninguna si es todo el día",
      });
    }
    // "AAAA-MM-DD" y "HH:MM" se comparan bien como texto.
    if (fin < datos.fecha) {
      ctx.addIssue({ code: "custom", path: ["fechaFin"], message: "Tiene que ser igual o posterior a la fecha de inicio" });
    } else if (datos.horaInicio && datos.horaFin && fin === datos.fecha && datos.horaFin <= datos.horaInicio) {
      ctx.addIssue({ code: "custom", path: ["horaFin"], message: "Tiene que ser posterior a la hora de inicio" });
    }
  });

/** GET /agenda?desde=AAAA-MM-DD&hasta=AAAA-MM-DD (hasta dos meses por consulta). */
export const esquemaRango = z
  .object({ desde: esquemaFecha, hasta: esquemaFecha })
  .refine((r) => r.hasta >= r.desde, { path: ["hasta"], message: "Tiene que ser igual o posterior a desde" })
  .refine(
    (r) => (new Date(`${r.hasta}T00:00:00Z`) - new Date(`${r.desde}T00:00:00Z`)) / 86400000 <= MAXIMO_DIAS_CONSULTA,
    { path: ["hasta"], message: `Se pueden consultar hasta ${MAXIMO_DIAS_CONSULTA} días por vez` }
  );
