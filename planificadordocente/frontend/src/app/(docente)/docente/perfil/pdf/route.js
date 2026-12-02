/**
 * GET /docente/perfil/pdf — descarga en PDF los datos personales del docente
 * y sus materias a cargo. Requisito "generar documentación".
 * Ver lib/descarga-pdf.js.
 */

import { descargarPdf } from "@/lib/descarga-pdf";

export const dynamic = "force-dynamic";

export async function GET() {
  return descargarPdf("/docente/perfil/pdf", {
    volverA: "/cuenta",
    textoVolver: "Volver a Mi cuenta",
    nombrePorDefecto: "datos-personales.pdf",
  });
}
