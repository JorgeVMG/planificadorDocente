/**
 * GET /api/examenes-curso?cursada=<id>&fecha=AAAA-MM-DD&excluir=<actividadId>
 * -----------------------------------------------------------------------------
 * Aviso de exámenes el mismo día: los exámenes que el curso ya tiene esa fecha
 * (de otras materias) y fechas sugeridas. Lo consulta el formulario de
 * actividad (componente de cliente) mientras el docente elige la fecha.
 *
 * Route Handler de Next: corre en el SERVIDOR, igual que /api/agenda. El
 * formulario no puede leer la cookie httpOnly con el token; acá pedirApi() la
 * lee y le pregunta a la API (GET /docente/cursadas/:id/examenes-del-dia).
 *
 * Devuelve { fecha, curso, hayClase, feriado, examenes, sugerencias }.
 */

import { pedirApi } from "@/lib/api";

const ES_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const ES_ID = /^[1-9]\d{0,9}$/;

export async function GET(request) {
  const parametros = new URL(request.url).searchParams;
  const cursada = parametros.get("cursada") ?? "";
  const fecha = parametros.get("fecha") ?? "";
  const excluir = parametros.get("excluir") ?? "";
  if (!ES_ID.test(cursada) || !ES_FECHA.test(fecha) || (excluir && !ES_ID.test(excluir))) {
    return Response.json({ error: "Consulta inválida" }, { status: 400 });
  }

  const consulta = `fecha=${fecha}${excluir ? `&excluir=${excluir}` : ""}`;
  const { ok, status, datos } = await pedirApi(`/docente/cursadas/${cursada}/examenes-del-dia?${consulta}`);
  if (!ok) {
    return Response.json({ error: datos.error ?? "No se pudo consultar" }, { status: status || 502 });
  }
  return Response.json({
    fecha: datos.fecha,
    curso: datos.curso,
    hayClase: datos.hayClase,
    feriado: datos.feriado ?? null,
    examenes: datos.examenes ?? [],
    sugerencias: datos.sugerencias ?? [],
  });
}
