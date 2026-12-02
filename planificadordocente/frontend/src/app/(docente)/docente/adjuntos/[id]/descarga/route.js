import { cookies } from "next/headers";
import { COOKIE_SESION } from "@/lib/rutas";

export const dynamic = "force-dynamic";

export async function GET(_solicitud, { params }) {
  const { id } = await params;

  if (!/^[1-9]\d*$/.test(id)) {
    return Response.json(
      { error: "Identificador de adjunto no válido." },
      { status: 400 }
    );
  }

  const almacenCookies = await cookies();
  const token = almacenCookies.get(COOKIE_SESION)?.value;

  if (!token) {
    return Response.json(
      { error: "Debés iniciar sesión." },
      { status: 401 }
    );
  }

  try {
    const respuesta = await fetch(
      `${process.env.API_URL}/docente/adjuntos/${id}/descarga`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      }
    );

    if (!respuesta.ok) {
      return Response.json(
        { error: "No se pudo descargar el archivo." },
        { status: respuesta.status }
      );
    }

    const cabeceras = new Headers();
    cabeceras.set(
      "Content-Type",
      respuesta.headers.get("Content-Type") ??
        "application/octet-stream"
    );
    cabeceras.set(
      "Content-Disposition",
      respuesta.headers.get("Content-Disposition") ??
        'attachment; filename="adjunto"'
    );
    cabeceras.set("X-Content-Type-Options", "nosniff");
    cabeceras.set("Cache-Control", "private, no-store");

    return new Response(await respuesta.arrayBuffer(), {
      status: 200,
      headers: cabeceras,
    });
  } catch {
    return Response.json(
      { error: "No hay conexión con el servidor." },
      { status: 502 }
    );
  }
}
