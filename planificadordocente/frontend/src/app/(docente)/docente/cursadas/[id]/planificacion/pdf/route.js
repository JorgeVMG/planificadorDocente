/**
 * GET /docente/cursadas/[id]/planificacion/pdf — descarga en PDF la planificación anual de la materia (con su cronograma).
 * Requisito "generar documentación". Ver lib/descarga-pdf.js.
 */

import { descargarPdf, paginaDeErrorPdf, esIdDePdf } from "@/lib/descarga-pdf";

export const dynamic = "force-dynamic";

export async function GET(_solicitud, { params }) {
  const { id } = await params;
  if (!esIdDePdf(id)) {
    return paginaDeErrorPdf("El aula no existe.", 404, { volverA: "/docente/cursadas", textoVolver: "Volver a Mis aulas" });
  }
  return descargarPdf(`/docente/cursadas/${id}/planificacion/pdf`, {
    volverA: `/docente/cursadas/${id}`,
    textoVolver: "Volver al aula",
    nombrePorDefecto: "planificacion.pdf",
  });
}
