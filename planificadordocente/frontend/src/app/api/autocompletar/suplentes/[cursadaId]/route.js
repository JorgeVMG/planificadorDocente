/**
 * GET /api/autocompletar/suplentes/12?q=per — sugerencias de suplente (institución)
 * -----------------------------------------------------------------------------
 * Corre en el servidor y le pregunta a la API con el token de la cookie. Solo
 * docentes de ESTA institución (hasta 10); si la cursada ya tiene suplente
 * fijo, aparece primero, y después los que se ofrecieron como suplentes. La cursada va en la ruta porque CampoAutocompletar
 * agrega "?q=" al final de la url.
 */

import { pedirApi } from "@/lib/api";

export async function GET(request, { params }) {
  const { cursadaId } = await params;
  const consulta = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  const filtro = new URLSearchParams({ q: consulta });
  if (/^[1-9]\d*$/.test(cursadaId)) filtro.set("cursadaId", cursadaId);

  const { ok, status, datos } = await pedirApi(`/institucion/licencias/suplentes?${filtro}`);
  if (!ok) return Response.json({ sugerencias: [], error: datos.error }, { status: status || 502 });

  const sugerencias = datos.docentes.slice(0, 10).map((d) => ({
    clave: String(d.id),
    texto: d.nombre,
    detalle: d.suplenteFijo
      ? "Suplente fijo de esta materia"
      : d.seOfrecio
        ? "Se ofreció como suplente de esta materia"
        : undefined,
    profesorId: d.id,
  }));
  return Response.json({ sugerencias });
}
