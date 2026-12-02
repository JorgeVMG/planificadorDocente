/**
 * GET /docente/evaluaciones/:id/pdf — descarga el examen o TP en PDF.
 * -----------------------------------------------------------------------------
 * El navegador no habla directo con la API (no tiene el token): este route
 * handler pide el PDF con la sesión de la cookie y lo devuelve tal cual.
 * Si algo falla, muestra una página simple con el motivo (se abrió con un link,
 * así que un JSON no le serviría al docente).
 */

import { cookies } from "next/headers";
import { COOKIE_SESION } from "@/lib/rutas";

export const dynamic = "force-dynamic";

const escapar = (texto) => String(texto).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function paginaDeError(mensaje, status) {
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>No se pudo generar el PDF</title></head>
<body style="font-family: system-ui, sans-serif; max-width: 36rem; margin: 4rem auto; padding: 0 1rem; color: #12344d">
<h1 style="font-size: 1.4rem">No se pudo generar el PDF</h1><p>${escapar(mensaje)}</p>
<p><a href="/docente/evaluaciones" style="color: #0369a1">Volver a Exámenes y TP</a></p></body></html>`;
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
}

export async function GET(_solicitud, { params }) {
  const { id } = await params;
  if (!/^[1-9]\d{0,9}$/.test(id)) return paginaDeError("El examen o TP no existe.", 404);

  const token = (await cookies()).get(COOKIE_SESION)?.value;
  if (!token) return paginaDeError("Tu sesión expiró. Iniciá sesión nuevamente.", 401);

  try {
    const respuesta = await fetch(`${process.env.API_URL}/docente/evaluaciones/${id}/pdf`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!respuesta.ok) {
      const datos = await respuesta.json().catch(() => ({}));
      return paginaDeError(datos.error ?? "No se pudo generar el PDF.", respuesta.status);
    }
    return new Response(await respuesta.arrayBuffer(), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": respuesta.headers.get("Content-Disposition") ?? 'attachment; filename="examen.pdf"',
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return paginaDeError("No hay conexión con el servidor. Probá de nuevo en un momento.", 502);
  }
}
