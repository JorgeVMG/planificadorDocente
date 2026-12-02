/**
 * GET /api/autocompletar/docentes?q=gom — sugerencias para "Invitar docente"
 * -----------------------------------------------------------------------------
 * Igual que el de instituciones: corre en el servidor y le pregunta a la API
 * con el token de la cookie (solo una institución logueada obtiene resultados).
 *
 * La API busca entre TODOS los docentes de la plataforma (hasta 10). Sin
 * texto devuelve los primeros 10, para mostrar opciones al tocar el campo.
 * De los docentes de otras instituciones la API manda el DNI tapado ("•••456").
 */

import { pedirApi } from "@/lib/api";

export async function GET(request) {
  const consulta = new URL(request.url).searchParams.get("q")?.trim() ?? "";

  const { ok, status, datos } = await pedirApi(`/institucion/docentes/buscar?q=${encodeURIComponent(consulta)}`);
  if (!ok) return Response.json({ sugerencias: [], error: datos.error }, { status: status || 502 });

  const sugerencias = datos.docentes.slice(0, 10).map((d) => ({
    clave: String(d.id),
    texto: d.nombre,
    detalle: d.deLaInstitucion ? `DNI ${d.dni} · ya trabaja en la institución` : `DNI ${d.dni}`,
    profesorId: d.id,
  }));
  return Response.json({ sugerencias });
}
