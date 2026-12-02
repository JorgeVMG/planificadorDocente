/**
 * PROXY (en Next 16 reemplaza al viejo middleware.js)
 * -----------------------------------------------------------------------------
 * Corre ANTES de renderizar cualquier página que coincida con el matcher.
 * Hace un control "optimista" y barato: solo mira si existe la cookie.
 *  - Sin cookie y pide una página privada → a /login?siguiente=<lo que pidió>,
 *    para volver ahí después de ingresar (clave para los links /unirse/...).
 *
 * NO valida el token (eso requeriría llamar a la API en cada request). La
 * verificación real la hace exigirUsuario() dentro de cada página.
 */

import { NextResponse } from "next/server";
import { COOKIE_SESION } from "@/lib/rutas";

export function proxy(request) {
  const tieneSesion = request.cookies.has(COOKIE_SESION);

  if (!tieneSesion) {
    const login = new URL("/login", request.url);
    // pathname + search: "/unirse/abc123" (y su ?... si tuviera).
    // searchParams.set se encarga de codificar la ruta para la URL.
    login.searchParams.set("siguiente", request.nextUrl.pathname + request.nextUrl.search);
    return NextResponse.redirect(login);
  }

  return NextResponse.next();
}

// Solo corre en las páginas privadas. ":ruta*" incluye todas las subrutas
// (por ejemplo /institucion/solicitudes).
export const config = {
  matcher: ["/plataforma/:ruta*", "/institucion/:ruta*", "/docente/:ruta*", "/unirse/:ruta*", "/cuenta/:ruta*"],};