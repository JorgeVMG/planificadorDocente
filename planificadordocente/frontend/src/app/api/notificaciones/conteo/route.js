/**
 * GET /api/notificaciones/conteo — cuántas notificaciones sin leer hay
 * -----------------------------------------------------------------------------
 * Route Handler (servidor): lo consulta la campanita, que es un componente de
 * cliente y no puede leer la cookie httpOnly con el token. Sirve para el
 * docente y para la institución. Es el respaldo de la conexión en vivo
 * (/api/notificaciones/stream): se consulta al cambiar de página y cada 2 min.
 * Para leer datos desde el navegador se usa un GET como este, no una Server
 * Action (ver app/api/agenda/route.js).
 */

import { pedirApi } from "@/lib/api";

export async function GET() {
  const { ok, datos } = await pedirApi("/notificaciones/conteo");
  // Con la API caída (o sin sesión) se responde un error y la campanita se
  // queda con el último número que tenía, en vez de mostrar un 0 falso.
  if (!ok) return Response.json({ error: "Sin conexión con el servidor" }, { status: 503 });
  return Response.json({ noLeidas: datos.noLeidas });
}
