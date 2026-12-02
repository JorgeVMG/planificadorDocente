/**
 * SESIÓN DEL LADO DEL SERVIDOR (capa de acceso a datos del usuario)
 * -----------------------------------------------------------------------------
 * Funciones que SOLO corren en el servidor de Next: leen la cookie con el JWT y
 * le preguntan a la API de Express quién es el usuario.
 *
 * `import "server-only"` hace que el build FALLE si algún componente de cliente
 * intenta importar este archivo. Es una red de seguridad: el token nunca tiene
 * que llegar al navegador.
 */

import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_SESION, PANEL_POR_TIPO } from "@/lib/rutas";

/**
 * Devuelve el usuario logueado ({ id, email, tipo, perfil }) o null.
 * Consulta GET /auth/yo: si la cuenta se desactivó o el token venció, lo
 * sabemos al instante.
 *
 * cache() de React: dentro de UNA misma visita a una página, el layout y la
 * página llaman los dos a obtenerUsuario(); con cache() el pedido a la API se
 * hace una sola vez y la segunda llamada reutiliza el resultado.
 */
export const obtenerUsuario = cache(async function obtenerUsuario() {
  // En Next 15+ cookies() es asíncrona: hay que esperarla con await.
  const almacenCookies = await cookies();
  const token = almacenCookies.get(COOKIE_SESION)?.value;

  if (!token) return null;

  try {
    const respuesta = await fetch(`${process.env.API_URL}/auth/yo`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store", // datos del usuario: nunca se cachean
    });

    if (!respuesta.ok) return null;

    const datos = await respuesta.json();
    return datos.usuario;
  } catch {
    // La API está caída: lo tratamos como "sin sesión" en vez de romper la página.
    return null;
  }
});

/**
 * Para usar al principio de cada página privada.
 * - Sin sesión → manda a /login.
 * - Con sesión pero de otro tipo → lo manda a SU panel.
 * - Si todavía usa una contraseña temporal (debe_cambiar_password) → a /cuenta
 *   a cambiarla. Nadie usa el panel con una clave que eligió otra persona.
 * - Si todo está bien → devuelve el usuario.
 *
 * Esta es la verificación REAL de permisos. El proxy solo hace un control
 * rápido de "¿tiene cookie?"; acá se confirma contra la API.
 *
 * permitirClaveTemporal: true lo usa SOLO LayoutPanel, que necesita los datos
 * para dibujar la barra también en /cuenta (si redirigiera, /cuenta nunca se
 * mostraría: el layout la mandaría a sí misma en un bucle).
 */
export async function exigirUsuario(tipoRequerido, { permitirClaveTemporal = false } = {}) {
  const usuario = await obtenerUsuario();

  if (!usuario) redirect("/login");

  if (tipoRequerido && usuario.tipo !== tipoRequerido) {
    redirect(PANEL_POR_TIPO[usuario.tipo] ?? "/login");
  }

  if (usuario.debe_cambiar_password && !permitirClaveTemporal) {
    redirect("/cuenta");
  }

  return usuario;
}