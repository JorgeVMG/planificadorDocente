/**
 * GET /api/notificaciones/ultimas — las últimas 8, para el desplegable de la campanita
 * -----------------------------------------------------------------------------
 * Devuelve { noLeidas, notificaciones } (ver GET /api/v1/notificaciones).
 */

import { pedirApi } from "@/lib/api";

export async function GET() {
  const { ok, datos } = await pedirApi("/notificaciones?limite=8");
  if (!ok) return Response.json({ noLeidas: 0, notificaciones: [] }, { status: 502 });
  return Response.json({ noLeidas: datos.noLeidas, notificaciones: datos.notificaciones });
}
