/**
 * DATOS COMUNES DEL MARCO DE LOS PANELES (barra superior y menú lateral)
 * -----------------------------------------------------------------------------
 * Funciones puras: sirven en el servidor (LayoutPanel) y en el navegador.
 */

/** Cookie que recuerda si el menú lateral quedó plegado ("plegado") o no ("abierto"). */
export const COOKIE_MENU = "menu_lateral";

/** Página con todas las notificaciones de cada panel ("Ver todas" de la campanita). */
export const HREF_NOTIFICACIONES = {
  profesor: "/docente/notificaciones",
  institucion: "/institucion/notificaciones",
};

/** "Mi perfil" del menú de usuario: la sección de datos de /cuenta (el superadmin no tiene). */
export function hrefDelPerfil(tipo) {
  if (tipo === "profesor") return "/cuenta#datos-personales";
  if (tipo === "institucion") return "/cuenta#datos-institucion";
  return null;
}

/** Iniciales para el círculo del usuario: "Ana María Gómez" → "AM". */
export function iniciales(nombre) {
  return String(nombre ?? "")
    .split(/\s+/)
    .filter((palabra) => /^[\p{L}]/u.test(palabra)) // solo palabras que empiezan con letra
    .slice(0, 2)
    .map((palabra) => palabra[0].toUpperCase())
    .join("");
}
