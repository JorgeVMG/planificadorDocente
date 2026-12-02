/**
 * DESCARGA DE UN PDF DE LA API — ayudante para los route handlers
 * -----------------------------------------------------------------------------
 * El navegador no habla directo con la API (no tiene el token): un route
 * handler pide el PDF con la sesión de la cookie y lo devuelve tal cual.
 * Si algo falla, muestra una página simple con el motivo (se abrió con un
 * link, así que un JSON no le serviría al docente).
 *
 * Uso, en un route.js:
 *   export async function GET() {
 *     return descargarPdf("/docente/perfil/pdf", { volverA: "/cuenta", textoVolver: "Volver a Mi cuenta" });
 *   }
 *
 * Solo se usa en el servidor (lee la cookie de sesión).
 */

import { cookies } from "next/headers";
import { COOKIE_SESION } from "@/lib/rutas";

const escapar = (texto) =>
  String(texto).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** Página HTML mínima con el motivo del error y un link para volver. */
export function paginaDeErrorPdf(mensaje, status, { volverA = "/docente", textoVolver = "Volver al inicio" } = {}) {
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>No se pudo generar el PDF</title></head>
<body style="font-family: system-ui, sans-serif; max-width: 36rem; margin: 4rem auto; padding: 0 1rem; color: #12344d">
<h1 style="font-size: 1.4rem">No se pudo generar el PDF</h1><p>${escapar(mensaje)}</p>
<p><a href="${escapar(volverA)}" style="color: #0369a1">${escapar(textoVolver)}</a></p></body></html>`;
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
}

/** ¿Es un id de la base? (entero positivo, sin ceros a la izquierda) */
export const esIdDePdf = (valor) => /^[1-9]\d{0,9}$/.test(String(valor));

/**
 * Pide `rutaApi` (por ejemplo "/docente/perfil/pdf") con la sesión del usuario
 * y devuelve la Response lista para retornar desde el route handler.
 */
export async function descargarPdf(rutaApi, { volverA, textoVolver, nombrePorDefecto = "documento.pdf" } = {}) {
  const volver = { volverA, textoVolver };
  const token = (await cookies()).get(COOKIE_SESION)?.value;
  if (!token) return paginaDeErrorPdf("Tu sesión expiró. Iniciá sesión nuevamente.", 401, { volverA: "/login", textoVolver: "Iniciar sesión" });

  try {
    const respuesta = await fetch(`${process.env.API_URL}${rutaApi}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!respuesta.ok) {
      const datos = await respuesta.json().catch(() => ({}));
      return paginaDeErrorPdf(datos.error ?? "No se pudo generar el PDF.", respuesta.status, volver);
    }
    return new Response(await respuesta.arrayBuffer(), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": respuesta.headers.get("Content-Disposition") ?? `attachment; filename="${nombrePorDefecto}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return paginaDeErrorPdf("No hay conexión con el servidor. Probá de nuevo en un momento.", 502, volver);
  }
}
