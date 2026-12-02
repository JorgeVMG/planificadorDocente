/**
 * GET /api/notificaciones/stream — la campanita EN VIVO (Server-Sent Events)
 * -----------------------------------------------------------------------------
 * El navegador abre esta ruta con EventSource y la conexión queda abierta.
 * Next la reenvía tal cual a GET /api/v1/notificaciones/stream del backend
 * agregándole el token (el navegador no puede leer la cookie httpOnly), y va
 * pasando cada mensaje apenas llega: "conteo" al conectarse y "notificacion"
 * cada vez que hay un aviso nuevo.
 *
 * - request.signal: cuando se cierra la pestaña, se corta también la conexión
 *   con el backend (si no, quedaría abierta para nada).
 * - Sin sesión (o sesión vencida, 401/403): 204. Con 204 el EventSource deja
 *   de reintentar, que es lo correcto: no hay a quién avisarle.
 * - Backend caído o reiniciándose: se responde un stream vacío con
 *   "retry: 10000" y se cierra. El navegador lo toma como corte y vuelve a
 *   intentar a los 10 s, hasta que el backend vuelva. (Un 204 o un 502 acá
 *   cortaría la conexión en vivo para siempre hasta recargar la página.)
 */

import { tokenDeSesion } from "@/lib/api";

export const dynamic = "force-dynamic";

const CABECERAS = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  Connection: "keep-alive",
  "X-Accel-Buffering": "no",
};

const reintentarMasTarde = () => new Response("retry: 10000\n\n", { headers: CABECERAS });

export async function GET(request) {
  const token = await tokenDeSesion();
  if (!token) return new Response(null, { status: 204 });

  let respuesta;
  try {
    respuesta = await fetch(`${process.env.API_URL}/notificaciones/stream`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "text/event-stream" },
      signal: request.signal,
      cache: "no-store",
    });
  } catch {
    return reintentarMasTarde(); // backend apagado o reiniciándose
  }
  if (respuesta.status === 401 || respuesta.status === 403) return new Response(null, { status: 204 });
  if (!respuesta.ok || !respuesta.body) return reintentarMasTarde();

  return new Response(respuesta.body, { headers: CABECERAS });
}
