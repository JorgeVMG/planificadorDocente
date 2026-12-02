"use server";
/**
 * SERVER ACTIONS DE AUTENTICACIÓN
 * -----------------------------------------------------------------------------
 * "use server" arriba de todo convierte cada función exportada en una Server
 * Action: el formulario del navegador la "llama", pero el código corre en el
 * servidor de Next. Por eso puede hablar con la API y escribir cookies httpOnly
 * sin que el navegador vea nunca el token.
 */

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_SESION, PANEL_POR_TIPO, rutaInternaSegura } from "@/lib/rutas";
// Tiene que coincidir con JWT_EXPIRA del backend (8 h), en segundos.
const DURACION_SESION = 60 * 60 * 8;

const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Login. Firma pensada para useActionState: recibe el estado anterior y los
 * datos del formulario, y devuelve el estado nuevo (errores a mostrar).
 * Si sale bien, no devuelve nada: redirige al panel que corresponde.
 */
export async function iniciarSesion(estadoAnterior, datosFormulario) {
  const email = String(datosFormulario.get("email") ?? "").trim();
  const password = String(datosFormulario.get("password") ?? "");
  const siguiente = datosFormulario.get("siguiente");

  // 1) Validación rápida acá, para no molestar a la API con datos vacíos.
  //    La API igual vuelve a validar: nunca se confía solo en el frontend.
  const errores = {};
  if (!FORMATO_EMAIL.test(email)) errores.email = "Ingresá un email válido";
  if (!password) errores.password = "Ingresá la contraseña";

  if (Object.keys(errores).length > 0) {
    // Devolvemos el email para que el campo no se borre al mostrar el error.
    return { errores, email };
  }

  // 2) Le preguntamos a la API de Express.
  let datos;
  try {
    const respuesta = await fetch(`${process.env.API_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      cache: "no-store",
    });
    datos = await respuesta.json();

    if (!respuesta.ok) {
      return { mensaje: datos.error ?? "No se pudo iniciar sesión", email };
    }
  } catch {
    return {
      mensaje: "No hay conexión con el servidor. Probá de nuevo en un momento.",
      email,
    };
  }

  // 3) Guardamos el token en una cookie httpOnly: JavaScript del navegador NO
  //    puede leerla, así que un script malicioso inyectado no puede robarla.
  const almacenCookies = await cookies();
  almacenCookies.set(COOKIE_SESION, datos.token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production", // en localhost no hay https
    sameSite: "lax",
    path: "/",
    maxAge: DURACION_SESION,
  });

  // 4) redirect() funciona lanzando una excepción especial que Next atrapa.
  //    Por eso va FUERA del try/catch: si estuviera adentro, el catch se la
  //    "comería" y el usuario nunca saldría del login.
  redirect(rutaInternaSegura(siguiente) ?? PANEL_POR_TIPO[datos.usuario.tipo] ?? "/login");
}

/**
 * Logout. Con JWT sin estado no hay nada que avisarle a la API: alcanza con
 * borrar la cookie. El token viejo muere solo cuando vence.
 */
export async function cerrarSesion() {
  const almacenCookies = await cookies();
  almacenCookies.delete(COOKIE_SESION);
  redirect("/");
}