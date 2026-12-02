/**
 * ESQUEMAS DE VALIDACIÓN DE LICENCIAS
 * -----------------------------------------------------------------------------
 * Límites tomados de las tablas licencias y licencia_curso (migración 010).
 * Tests: licencias.schemas.test.js
 */

import { z } from "zod";
import { esquemaFecha, hoyArgentina, textoAFecha, fechaATexto } from "../../utils/fechas.js";

// Mismos valores que el ENUM licencias.motivo.
export const MOTIVOS = ["enfermedad", "turno_medico", "tramite", "capacitacion", "paro", "personal", "maternidad", "otro"];

/** Una licencia se puede cargar después de faltar, hasta 30 días atrás. */
export const DIAS_HACIA_ATRAS = 30;

export const esquemaId = z.coerce.number().int().positive();

const opcional = (esquema) =>
  z.preprocess((valor) => (typeof valor === "string" && valor.trim() === "" ? undefined : valor), esquema.optional());

const haceDias = (dias) => {
  const fecha = textoAFecha(hoyArgentina());
  fecha.setUTCDate(fecha.getUTCDate() - dias);
  return fechaATexto(fecha);
};

/** POST /docente/licencias */
export const esquemaSolicitud = z
  .object({
    institucionId: z.coerce.number({ error: "Elegí la institución" }).int().positive({ error: "Elegí la institución" }),
    cursadaIds: z
      .array(z.coerce.number().int().positive(), { error: "Elegí al menos un curso" })
      .min(1, { error: "Elegí al menos un curso" })
      .max(20, { error: "Hasta 20 cursos por licencia" })
      .refine((ids) => new Set(ids).size === ids.length, { error: "Hay cursos repetidos" }),
    fechaDesde: esquemaFecha,
    fechaHasta: esquemaFecha,
    motivo: z.enum(MOTIVOS, { error: "Elegí el motivo" }),
    detalle: opcional(z.string().trim().max(255, { error: "Puede tener hasta 255 caracteres" })),
  })
  .superRefine((datos, contexto) => {
    if (datos.fechaHasta < datos.fechaDesde) {
      contexto.addIssue({ code: "custom", path: ["fechaHasta"], message: "Tiene que ser igual o posterior a la fecha desde" });
    }
    if (datos.fechaDesde < haceDias(DIAS_HACIA_ATRAS)) {
      contexto.addIssue({ code: "custom", path: ["fechaDesde"], message: `Se puede cargar hasta ${DIAS_HACIA_ATRAS} días atrás` });
    }
  });

/** GET /docente/licencias?anio=&institucionId= */
export const esquemaFiltroDocente = z.object({
  anio: opcional(z.coerce.number().int().min(2000).max(2100)),
  institucionId: opcional(z.coerce.number().int().positive()),
});

// --- Institución ---------------------------------------------------------------

/** GET /institucion/licencias?anio=&estado= */
export const esquemaFiltroInstitucion = z.object({
  anio: opcional(z.coerce.number().int().min(2000).max(2100)),
  estado: z.enum(["por_resolver", "resueltas"], { error: "Estado inválido" }).default("por_resolver"),
});

/**
 * PATCH /institucion/licencias/:id/cursos/:cursoId
 * Con suplente: exactamente uno de suplenteProfesorId (docente de la
 * plataforma) o suplenteNombre (escrito a mano).
 */
export const esquemaResolverCurso = z
  .object({
    resolucion: z.enum(["suplente", "suspendida"], { error: "Elegí suplente o clase suspendida" }),
    suplenteProfesorId: opcional(z.coerce.number().int().positive()),
    suplenteNombre: opcional(z.string().trim().max(120, { error: "Puede tener hasta 120 caracteres" })),
  })
  .superRefine((datos, contexto) => {
    if (datos.resolucion !== "suplente") return;
    const cuantos = [datos.suplenteProfesorId, datos.suplenteNombre].filter((v) => v !== undefined).length;
    if (cuantos !== 1) {
      contexto.addIssue({ code: "custom", path: ["suplenteNombre"], message: "Elegí un docente o escribí el nombre del suplente" });
    }
  });

/** PATCH /institucion/licencias/:id */
export const esquemaJustificar = z.object({
  justificacion: z.enum(["justificada", "injustificada"], { error: "Elegí justificada o injustificada" }),
  observacion: opcional(z.string().trim().max(255, { error: "Puede tener hasta 255 caracteres" })),
});

/** GET /institucion/licencias/suplentes?q=&cursadaId= */
export const esquemaBusquedaSuplente = z.object({
  q: z.string().trim().max(60).default(""),
  cursadaId: opcional(z.coerce.number().int().positive()),
});
