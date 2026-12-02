/**
 * CONFIGURACIÓN
 * -----------------------------------------------------------------------------
 * Valores que cambian entre máquinas (tu PC, el emulador, el celu). Todo lo que
 * sea dirección de la API vive acá y en el .env, nunca escrito a mano en el
 * código de las pantallas.
 */

/**
 * Dónde vive la API.
 *
 * El valor por defecto sirve para el emulador de iOS y para `expo start` en
 * web. En los otros casos hay que poner la IP a mano en el .env:
 *
 *   - Android emulador   →  http://10.0.2.2:4000/api/v1
 *     (dentro del emulador, "localhost" es el propio emulador, no tu PC)
 *   - Celu físico        →  http://192.168.1.10:4000/api/v1
 *     (la IP de tu PC en la misma red wifi; tenés que tener Apache/MySQL y la
 *     API escuchando en 0.0.0.0, no solo en localhost)
 *
 * EXPO_PUBLIC_ es el prefijo que Expo lee del .env y reemplaza al compilar.
 */
export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";

/**
 * Cuánto dura el token, en segundos. Solo informativo para la interfaz: lo que
 * manda es `JWT_EXPIRA` del backend (8 horas por defecto), y ese valor no viaja
 * en la respuesta del login, así que el backend tendría que exponerlo si
 * alguna vez la interfaz lo necesita.
 */
export const DURACION_TOKEN_SEGUNDOS = 8 * 60 * 60;

/**
 * EXPECTATIVAS ENTRE LA APP Y LA API
 * -----------------------------------------------------------------------------
 * Contrato REAL de la v2, leído de backend/src/modules/auth/auth.routes.js y
 * auth.service.js. Lo que sigue no es una expectativa: es lo que la API hace.
 *
 *   POST /api/v1/auth/login   { email, password }
 *                             → 200 { ok: true, token, usuario }
 *                             → 401 { ok: false, error }
 *                             → 400 { ok: false, error, campos: [{campo, mensaje}] }
 *
 *   GET  /api/v1/auth/yo      Authorization: Bearer <token>
 *                             → 200 { ok: true, usuario }
 *                             → 401 { ok: false, error }
 *
 * El usuario crudo es `{ id, email, tipo, perfil }`, con `tipo` en
 * `profesor | institucion | superadmin` (el enum `usuarios_tipo_usuario`) y
 * `perfil` según el tipo:
 *
 *   profesor    → { profesorId,    nombre: "Ana Gómez" }
 *   institucion → { institucionId, nombre: "Escuela 12" }
 *   superadmin  → { nombre: "Superadministrador" }
 *
 * NO HAY REFRESH TOKEN. `token` es un JWT único que dura `JWT_EXPIRA` (8 horas
 * por defecto), pensado para vivir en la cookie `httpOnly` del cliente web. La
 * app móvil lo guarda en el keychain y revalida con GET /auth/yo en vez de
 * renovarlo. Ver modules/auth/sesion.js para por qué.
 *
 * OJO con los id: en la v2 las PK son INT, así que llegan como número común. Ya
 * no hace falta el cuidado con BigInt que tenía la v1.
 *
 * ERRORES: siempre `{ ok: false, error: "..." }` con el mensaje en español, más
 * `campos` cuando el 400 viene de la validación con Zod. El 401 es
 * deliberadamente indistinguible entre "no existe el email" y "clave
 * incorrecta", para no permitir enumerar qué correos tienen cuenta.
 */
