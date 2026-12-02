/**
 * CLIENTE DE LA API (lado servidor)
 * -----------------------------------------------------------------------------
 * Un solo lugar por el que Next le habla a la API de Express CON la sesión del
 * usuario: lee el JWT de la cookie httpOnly y lo manda como
 * `Authorization: Bearer <token>`.
 *
 * Lo usan las páginas (Server Components) y las Server Actions. Nunca un
 * componente de cliente: por eso el `import "server-only"`.
 *
 * Devuelve SIEMPRE { ok, status, datos } y nunca lanza por errores HTTP: quien
 * llama decide qué mostrar. status 0 = no hubo respuesta (API apagada).
 */

import "server-only";
import { cookies } from "next/headers";
import { COOKIE_SESION } from "@/lib/rutas";

/** El JWT de la sesión (cookie httpOnly), o undefined si no hay sesión. */
export async function tokenDeSesion() {
  const almacenCookies = await cookies();
  return almacenCookies.get(COOKIE_SESION)?.value;
}

export async function pedirApi(ruta, { metodo = "GET", cuerpo } = {}) {
  const token = await tokenDeSesion();

  const cabeceras = {};
  if (token) cabeceras.Authorization = `Bearer ${token}`;
  if (cuerpo !== undefined) cabeceras["Content-Type"] = "application/json";

  try {
    const respuesta = await fetch(`${process.env.API_URL}${ruta}`, {
      method: metodo,
      headers: cabeceras,
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
      cache: "no-store", // datos que cambian con cada alta: nunca se cachean
    });
    const datos = await respuesta.json().catch(() => ({}));
    return { ok: respuesta.ok, status: respuesta.status, datos };
  } catch {
    return {
      ok: false,
      status: 0,
      datos: { error: "No hay conexión con el servidor. Probá de nuevo en un momento." },
    };
  }
}

/**
 * La API devuelve los errores por campo como [{ campo, mensaje }]; los
 * formularios necesitan { campo: mensaje } para marcar cada input.
 */
export function erroresPorCampo(datos) {
  const errores = {};
  for (const { campo, mensaje } of datos?.campos ?? []) {
    errores[campo] ??= mensaje; // si un campo tiene dos errores, mostramos el primero
  }
  return errores;
}