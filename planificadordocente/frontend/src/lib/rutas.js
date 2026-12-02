/**
 * MAPA DE PANELES POR TIPO DE USUARIO
 * -----------------------------------------------------------------------------
 * Un solo lugar donde se decide a qué panel va cada tipo de cuenta después del
 * login. Lo usan la Server Action de login, el proxy y las páginas.
 *
 * Las claves son los valores de usuarios.tipo_usuario en la base (v2).
 */

export const PANEL_POR_TIPO = {
  superadmin: "/plataforma",
  institucion: "/institucion",
  profesor: "/docente",
};

// Nombre de la cookie donde se guarda el JWT. Centralizado para no escribir
// "sesion" a mano en cinco archivos distintos.
export const COOKIE_SESION = "sesion";

/**
 * "¿A dónde volver después del login?" — el parámetro ?siguiente=...
 * -----------------------------------------------------------------------------
 * Si un docente abre /unirse/abc123 sin sesión, lo mandamos a
 * /login?siguiente=/unirse/abc123 y, al entrar, lo devolvemos a ese link.
 *
 * PELIGRO (open redirect): si aceptáramos cualquier valor, alguien podría
 * mandar un link como /login?siguiente=https://sitio-falso.com y nuestro login
 * terminaría redirigiendo a un sitio ajeno. Por eso solo se aceptan rutas
 * INTERNAS: empiezan con "/" pero no con "//" ni "/\" (que el navegador
 * interpreta como otro dominio).
 *
 * Devuelve la ruta si es segura, o null si no.
 */
export function rutaInternaSegura(valor) {
  if (typeof valor !== "string") return null; // ausente, o repetido (?siguiente=a&siguiente=b)
  if (!valor.startsWith("/")) return null;
  if (valor.startsWith("//") || valor.startsWith("/\\")) return null;
  return valor;
}