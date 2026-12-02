
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { COOKIE_SESION } from "@/lib/rutas";

export async function GET(request, { params }) {
  try {
    const { id } = await params;

    if (!/^[1-9]\d*$/.test(id)) {
      return NextResponse.json(
        { error: "El identificador del adjunto no es válido." },
        { status: 400 }
      );
    }

    const almacenCookies = await cookies();
    const token = almacenCookies.get(COOKIE_SESION)?.value;

    if (!token) {
      return NextResponse.json(
        { error: "Tu sesión expiró. Iniciá sesión nuevamente." },
        { status: 401 }
      );
    }

    const respuesta = await fetch(
      `${process.env.API_URL}/docente/adjuntos/${id}/visualizar`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      }
    );

    if (!respuesta.ok) {
      return NextResponse.json(
        { error: "No se pudo visualizar el archivo." },
        { status: respuesta.status }
      );
    }

    const contenido = await respuesta.arrayBuffer();
    const tipo = respuesta.headers.get("Content-Type") || "application/octet-stream";

    return new Response(contenido, {
      status: 200,
      headers: {
        "Content-Type": tipo,
        "Content-Disposition": "inline",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Error al visualizar adjunto:", error);

    return NextResponse.json(
      { error: "Ocurrió un error al visualizar el archivo." },
      { status: 500 }
    );
  }
}
