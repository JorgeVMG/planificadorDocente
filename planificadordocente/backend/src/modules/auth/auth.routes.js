/**
 * RUTAS DE AUTENTICACIÓN — se montan en /api/v1/auth
 * -----------------------------------------------------------------------------
 *   POST /api/v1/auth/login     → { email, password }       → { token, usuario }
 *   POST /api/v1/auth/registro  → { email, password, nombre, apellido, dni }
 *                                 → { token, usuario } (el docente queda logueado)
 *   GET  /api/v1/auth/yo        → con token, devuelve el usuario logueado
 */

import { Router } from "express";
import { authGuard } from "../../middlewares/authGuard.js";
import { esquemaLogin, esquemaRegistro, esquemaCambioPassword, erroresDeZod } from "./auth.schemas.js";
import {
  iniciarSesion,
  obtenerUsuarioActual,
  registrarProfesor,
  cambiarPassword,
  ErrorDeRegistro,
} from "./auth.service.js";

const router = Router();

// Qué responder ante cada motivo de rechazo del login.
const RESPUESTA_LOGIN_RECHAZADO = {
  // Mismo mensaje para "no existe el email" y "clave incorrecta": no le
  // confirmamos a nadie qué emails están registrados.
  credenciales: { status: 401, error: "Email o contraseña incorrectos" },
  // 403 = la clave es correcta, pero la institución no está habilitada
  // (instituciones.estado distinto de 'aprobada'; lo maneja el superadmin).
  institucion_pendiente: {
    status: 403,
    error: "Tu institución todavía no está habilitada. Comunicate con el administrador de la plataforma.",
  },
  institucion_rechazada: {
    status: 403,
    error: "La cuenta de tu institución está deshabilitada. Comunicate con el administrador de la plataforma.",
  },
};

router.post("/login", async (req, res) => {
  // safeParse no lanza excepción: devuelve { success, data } o { success, error }.
  const resultado = esquemaLogin.safeParse(req.body ?? {});

  if (!resultado.success) {
    return res
      .status(400)
      .json({ ok: false, error: "Datos inválidos", campos: erroresDeZod(resultado.error) });
  }

  // En Express 5, si esta función async lanza un error (por ejemplo, se cae la
  // base), Express lo manda solo al manejador de errores de app.js.
  const sesion = await iniciarSesion(resultado.data);

  if (!sesion.ok) {
    const { status, error } = RESPUESTA_LOGIN_RECHAZADO[sesion.motivo];
    return res.status(status).json({ ok: false, error, motivo: sesion.motivo });
  }

  return res.json({ ok: true, token: sesion.token, usuario: sesion.usuario });
});

router.post("/registro", async (req, res) => {
  const resultado = esquemaRegistro.safeParse(req.body ?? {});

  if (!resultado.success) {
    return res
      .status(400)
      .json({ ok: false, error: "Revisá los datos marcados", campos: erroresDeZod(resultado.error) });
  }

  try {
    // Solo docentes: el tipo de cuenta lo fija el servidor, no el formulario.
    const sesion = await registrarProfesor(resultado.data);
    // 201 Created: se creó un recurso nuevo (la cuenta).
    return res.status(201).json({ ok: true, ...sesion });
  } catch (error) {
    if (error instanceof ErrorDeRegistro) {
      // 409 Conflict: los datos son válidos, pero chocan con algo que ya existe.
      return res.status(409).json({
        ok: false,
        error: error.message,
        campos: [{ campo: error.campo, mensaje: error.message }],
      });
    }
    throw error; // cualquier otra cosa es un 500: la atrapa el manejador de app.js
  }
});

// authGuard corre ANTES que el handler: si el token no es válido, corta con 401
// y el handler nunca se ejecuta.
router.get("/yo", authGuard, async (req, res) => {
  const usuario = await obtenerUsuarioActual(req.usuario.id);

  if (!usuario) {
    return res
      .status(401)
      .json({ ok: false, error: "La cuenta no existe, está inactiva o no está habilitada" });
  }

  return res.json({ ok: true, usuario });
});
// Sirve para los tres tipos de cuenta (web y app móvil). Solo pide token.
router.post("/cambiar-password", authGuard, async (req, res) => {
  const resultado = esquemaCambioPassword.safeParse(req.body ?? {});
  if (!resultado.success) {
    return res.status(400).json({ ok: false, error: "Revisá los datos marcados", campos: erroresDeZod(resultado.error) });
  }

  const cambio = await cambiarPassword(req.usuario.id, resultado.data);
  if (cambio.ok) return res.json({ ok: true, usuario: cambio.usuario });

  if (cambio.motivo === "actual") {
    // 400 y no 401: el token es válido; lo que está mal es un dato del formulario.
    // (Un 401 haría que la app móvil crea que se venció la sesión y la cierre.)
    const mensaje = "La contraseña actual no es correcta";
    return res.status(400).json({ ok: false, error: mensaje, campos: [{ campo: "passwordActual", mensaje }] });
  }
  return res.status(401).json({ ok: false, error: "La cuenta no existe o está inactiva" });
});
export default router;