/**
 * RUTAS DEL CALENDARIO DE LA INSTITUCIÓN — se montan en /api/v1/institucion/calendario
 * -----------------------------------------------------------------------------
 *   GET    /?desde=AAAA-MM-DD&hasta=AAAA-MM-DD → { eventos, actividades, ausencias, aulas }
 *   POST   /eventos       → { tipo, titulo, descripcion?, fecha, fechaFin?, horaInicio?, horaFin?, avisar? }
 *   PUT    /eventos/:id   → mismos campos
 *   DELETE /eventos/:id
 *
 * `avisar: true` deja un aviso en la campanita de los docentes de la escuela.
 * Ver calendario.service.js: qué se muestra y qué no.
 */

import { Router } from "express";
import { z } from "zod";
import { authGuard } from "../../middlewares/authGuard.js";
import { rolGuard } from "../../middlewares/rolGuard.js";
import { institucionGuard } from "../../middlewares/institucionGuard.js";
import { ErrorDeInstitucion } from "./institucion.service.js";
import { esquemaRango } from "../docente/agenda.schemas.js";
import { esquemaFecha } from "../../utils/fechas.js";
import { verCalendario, crearEvento, editarEvento, eliminarEvento, TIPOS_EVENTO_INSTITUCIONAL } from "./calendario.service.js";

const router = Router();

// Cadena completa: token válido → es una institución → está habilitada.
router.use(authGuard, rolGuard("institucion"), institucionGuard);

const esquemaId = z.coerce.number().int().positive();
const esquemaHora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: "Hora inválida (HH:MM)" });
const opcional = (esquema) =>
  z.preprocess((valor) => (valor === null || (typeof valor === "string" && valor.trim() === "") ? undefined : valor), esquema.optional());

// Mismas reglas de fechas y horas que los eventos personales del docente (agenda.schemas.js).
const esquemaEvento = z
  .object({
    tipo: z.enum(TIPOS_EVENTO_INSTITUCIONAL, { error: "Elegí el tipo" }),
    titulo: z.string({ error: "Ingresá un título" }).trim().min(1, { error: "Ingresá un título" }).max(150, { error: "Puede tener hasta 150 caracteres" }),
    descripcion: opcional(z.string().trim().max(2000, { error: "Puede tener hasta 2000 caracteres" })),
    fecha: esquemaFecha,
    fechaFin: opcional(esquemaFecha), // si dura varios días
    horaInicio: opcional(esquemaHora),
    horaFin: opcional(esquemaHora),
    avisar: z.preprocess((valor) => valor === true || valor === "true" || valor === "on", z.boolean()),
  })
  .superRefine((datos, ctx) => {
    const fin = datos.fechaFin ?? datos.fecha;
    if (Boolean(datos.horaInicio) !== Boolean(datos.horaFin)) {
      ctx.addIssue({ code: "custom", path: [datos.horaInicio ? "horaFin" : "horaInicio"], message: "Completá las dos horas, o ninguna si es todo el día" });
    }
    if (fin < datos.fecha) {
      ctx.addIssue({ code: "custom", path: ["fechaFin"], message: "Tiene que ser igual o posterior a la fecha de inicio" });
    } else if (datos.horaInicio && datos.horaFin && fin === datos.fecha && datos.horaFin <= datos.horaInicio) {
      ctx.addIssue({ code: "custom", path: ["horaFin"], message: "Tiene que ser posterior a la hora de inicio" });
    }
  });

const erroresDeZod = (error) => error.issues.map((problema) => ({ campo: problema.path.join("."), mensaje: problema.message }));

function validar(esquema, datos, res) {
  const resultado = esquema.safeParse(datos ?? {});
  if (resultado.success) return resultado.data;
  res.status(400).json({ ok: false, error: "Revisá los datos marcados", campos: erroresDeZod(resultado.error) });
  return null;
}

function validarId(valor, res) {
  const resultado = esquemaId.safeParse(valor);
  if (resultado.success) return resultado.data;
  res.status(404).json({ ok: false, error: "No existe" });
  return null;
}

function responderError(res, error) {
  if (!(error instanceof ErrorDeInstitucion)) throw error; // 500: lo atrapa app.js
  return res.status(error.status).json({ ok: false, error: error.message });
}

router.get("/", async (req, res) => {
  const rango = validar(esquemaRango, req.query, res);
  if (!rango) return undefined;
  return res.json({ ok: true, ...(await verCalendario(req.institucion.id, rango)) });
});

router.post("/eventos", async (req, res) => {
  const datos = validar(esquemaEvento, req.body, res);
  if (!datos) return undefined;
  return res.status(201).json({ ok: true, ...(await crearEvento(req.institucion.id, datos)) });
});

router.put("/eventos/:id", async (req, res) => {
  const id = validarId(req.params.id, res);
  if (!id) return undefined;
  const datos = validar(esquemaEvento, req.body, res);
  if (!datos) return undefined;
  try {
    return res.json({ ok: true, ...(await editarEvento(req.institucion.id, id, datos)) });
  } catch (error) {
    return responderError(res, error);
  }
});

router.delete("/eventos/:id", async (req, res) => {
  const id = validarId(req.params.id, res);
  if (!id) return undefined;
  try {
    await eliminarEvento(req.institucion.id, id);
    return res.json({ ok: true });
  } catch (error) {
    return responderError(res, error);
  }
});

export default router;
