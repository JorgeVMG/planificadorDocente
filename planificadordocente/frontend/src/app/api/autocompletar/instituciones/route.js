/**
 * GET /api/autocompletar/instituciones?q=epet — sugerencias para Mis aulas → Explorar
 * -----------------------------------------------------------------------------
 * Route Handler de Next: corre en el SERVIDOR. Existe porque el navegador no
 * puede pedirle directo a la API de Express: el token de sesión está en una
 * cookie httpOnly que JavaScript no puede leer. Acá pedirApi() la lee y le
 * pregunta a la API con el token (solo un docente logueado obtiene resultados).
 *
 * Devuelve { sugerencias: [{ clave, texto, detalle }] }, la forma que espera
 * CampoAutocompletar. Como máximo 10 (la API ya corta en 10).
 */

import { pedirApi } from "@/lib/api";
import { NOMBRE_NIVEL } from "@/components/institucion/textos";

export async function GET(request) {
  const consulta = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (consulta.length < 2) return Response.json({ sugerencias: [] });

  const { ok, status, datos } = await pedirApi(`/docente/instituciones?buscar=${encodeURIComponent(consulta)}`);
  if (!ok) return Response.json({ sugerencias: [], error: datos.error }, { status: status || 502 });

  const sugerencias = datos.instituciones.slice(0, 10).map((i) => ({
    clave: String(i.id),
    texto: i.nombre,
    detalle: [i.nivel && NOMBRE_NIVEL[i.nivel], i.direccion].filter(Boolean).join(" · "),
  }));
  return Response.json({ sugerencias });
}
