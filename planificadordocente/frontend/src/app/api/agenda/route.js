/**
 * GET /api/agenda?desde=AAAA-MM-DD&hasta=AAAA-MM-DD — datos del calendario del docente
 * -----------------------------------------------------------------------------
 * Route Handler de Next: corre en el SERVIDOR, igual que /api/autocompletar.
 * El calendario (FullCalendar) es un componente de cliente y no puede leer la
 * cookie httpOnly con el token; acá pedirApi() la lee y le pregunta a la API.
 *
 * Por qué no una Server Action: FullCalendar pide los eventos MIENTRAS se
 * dibuja, y una Server Action actualiza el estado del router de Next. React no
 * permite actualizar un componente durante el render de otro ("Cannot update a
 * component (Router) while rendering a different component"). Además, las
 * Server Actions son para modificar datos; para leer, un GET es lo indicado.
 *
 * Devuelve { eventos, actividades, ausencias } (ver GET /docente/agenda).
 */

import { pedirApi } from "@/lib/api";

const ES_FECHA = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request) {
  const parametros = new URL(request.url).searchParams;
  const desde = parametros.get("desde") ?? "";
  const hasta = parametros.get("hasta") ?? "";
  if (!ES_FECHA.test(desde) || !ES_FECHA.test(hasta)) {
    return Response.json({ error: "Rango de fechas inválido" }, { status: 400 });
  }

  const { ok, status, datos } = await pedirApi(`/docente/agenda?desde=${desde}&hasta=${hasta}`);
  if (!ok) {
    return Response.json({ error: datos.error ?? "No se pudo cargar la agenda" }, { status: status || 502 });
  }
  return Response.json({ eventos: datos.eventos, actividades: datos.actividades, ausencias: datos.ausencias });
}
