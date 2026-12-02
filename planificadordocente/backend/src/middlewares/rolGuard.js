/**
 * ROL GUARD — segundo eslabón de la cadena
 * -----------------------------------------------------------------------------
 * Fábrica de middlewares: recibe los tipos de usuario permitidos y devuelve un
 * middleware que deja pasar solo a esos.
 *
 * Uso:
 *   router.post("/instituciones", authGuard, rolGuard("superadmin"), crear);
 *   router.get("/cursadas", authGuard, rolGuard("institucion", "profesor"), listar);
 *
 * SIEMPRE va después de authGuard, porque lee req.usuario, que es lo que
 * authGuard deja cargado.
 */

export function rolGuard(...tiposPermitidos) {
  return function (req, res, next) {
    // Defensa por si alguien lo usa sin authGuard adelante.
    if (!req.usuario) {
      return res.status(401).json({ ok: false, error: "No autenticado" });
    }

    if (!tiposPermitidos.includes(req.usuario.tipo)) {
      // 403 = "sé quién sos, pero no tenés permiso". Distinto del 401.
      return res
        .status(403)
        .json({ ok: false, error: "No tenés permiso para esta acción" });
    }

    return next();
  };
}