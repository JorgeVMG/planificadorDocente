"use server";
/**
 * SERVER ACTION DE REGISTRO (solo docentes)
 * -----------------------------------------------------------------------------
 * Igual que el login: el formulario la "llama" desde el navegador, pero corre
 * en el servidor de Next, habla con POST /api/v1/auth/registro, guarda el token
 * en la cookie httpOnly y manda al docente a su panel.
 *
 * Las instituciones NO se registran acá: las da de alta el superadmin desde su
 * panel, porque son establecimientos públicos.
 *
 * Las reglas de cada campo (largo, formato del DNI...) NO se repiten acá: ya
 * las valida Zod en la API, y como esta acción también corre en el servidor,
 * no ganamos nada duplicándolas. Solo traducimos su respuesta.
 */

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_SESION, PANEL_POR_TIPO, rutaInternaSegura } from "@/lib/rutas";

// Tiene que coincidir con JWT_EXPIRA del backend (8 h), en segundos.
// (Un archivo "use server" solo puede exportar funciones async, por eso esta
// constante no se importa de acciones-auth.js.)
const DURACION_SESION = 60 * 60 * 8;

// Campos que viajan a la API (además de la contraseña).
const CAMPOS = ["nombre", "apellido", "dni", "email"];

export async function registrarse(estadoAnterior, datosFormulario) {
  // Contador de intentos: el formulario lo usa como `key` para volver a
  // dibujarse con los valores que el usuario ya había escrito.
  const intento = (estadoAnterior?.intento ?? 0) + 1;

  const password = String(datosFormulario.get("password") ?? "");
  const confirmacion = String(datosFormulario.get("confirmacion") ?? "");
  // Si llegó desde un link de invitación, al terminar vuelve a ese link.
  const siguiente = datosFormulario.get("siguiente");

  // Lo que escribió el usuario, para devolvérselo si hay errores.
  // Las contraseñas NO se devuelven: no deben volver a viajar al navegador.
  const valores = {};
  for (const campo of CAMPOS) {
    valores[campo] = String(datosFormulario.get(campo) ?? "").trim();
  }

  // Esta es la única regla propia del formulario: la API no sabe nada de
  // "repetir contraseña", así que se controla acá.
  if (password !== confirmacion) {
    return {
      intento,
      valores,
      errores: { confirmacion: "Las contraseñas no coinciden" },
    };
  }

  let respuesta;
  let datos;
  try {
    respuesta = await fetch(`${process.env.API_URL}/auth/registro`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...valores, password }),
      cache: "no-store",
    });
    datos = await respuesta.json();
  } catch {
    return {
      intento,
      valores,
      mensaje: "No hay conexión con el servidor. Probá de nuevo en un momento.",
    };
  }

  if (!respuesta.ok) {
    // La API devuelve [{ campo, mensaje }]; el formulario necesita
    // { campo: mensaje } para marcar cada input.
    const errores = {};
    for (const { campo, mensaje } of datos.campos ?? []) {
      errores[campo] ??= mensaje; // si un campo tiene dos errores, mostramos el primero
    }
    // 400 → aviso general ("Revisá los datos marcados") + cada campo en rojo.
    // 409 → el mensaje ya aparece debajo del campo; repetirlo arriba sobra.
    const mensaje = respuesta.status === 409 ? null : datos.error;
    return { intento, valores, errores, mensaje };
  }

  // La API ya devolvió el token: el docente queda logueado de una.
  const almacenCookies = await cookies();
  almacenCookies.set(COOKIE_SESION, datos.token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DURACION_SESION,
  });

  // Fuera de cualquier try/catch: redirect() funciona lanzando una excepción.
  // `siguiente` solo se usa si es una ruta interna (ver rutas.js).
  redirect(rutaInternaSegura(siguiente) ?? PANEL_POR_TIPO[datos.usuario.tipo] ?? "/login");
}
