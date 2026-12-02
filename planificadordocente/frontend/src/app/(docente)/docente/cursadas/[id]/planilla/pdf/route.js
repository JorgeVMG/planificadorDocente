/**
 * GET /docente/cursadas/[id]/planilla/pdf — descarga en PDF la planilla de alumnos de la materia.
 * Requisito "generar documentación". Ver lib/descarga-pdf.js.
 */

import { descargarPdf, paginaDeErrorPdf, esIdDePdf } from "@/lib/descarga-pdf";

export const dynamic = "force-dynamic";

export async function GET(_solicitud, { params }) {
  const { id } = await params;
  if (!esIdDePdf(id)) {
    return paginaDeErrorPdf("El aula no existe.", 404, { volverA: "/docente/cursadas", textoVolver: "Volver a Mis aulas" });
  }
  return descargarPdf(`/docente/cursadas/${id}/planilla/pdf`, {
    volverA: `/docente/cursadas/${id}/planilla`,
    textoVolver: "Volver a la planilla",
    nombrePorDefecto: "planilla.pdf",
  });
}
