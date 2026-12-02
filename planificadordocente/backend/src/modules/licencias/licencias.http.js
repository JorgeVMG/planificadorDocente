/**
 * AYUDAS HTTP COMPARTIDAS POR LAS RUTAS DE LICENCIAS (docente e institución)
 * -----------------------------------------------------------------------------
 * Mismo formato de errores que el resto de la API: { ok:false, error, campos }.
 */

const erroresDeZod = (error) =>
  error.issues.map((problema) => ({ campo: problema.path.join("."), mensaje: problema.message }));

/** Valida con zod; si falla responde 400 con los campos y devuelve null. */
export function validar(esquema, datos, res) {
  const resultado = esquema.safeParse(datos ?? {});
  if (resultado.success) return resultado.data;
  res.status(400).json({ ok: false, error: "Revisá los datos marcados", campos: erroresDeZod(resultado.error) });
  return null;
}

/** Id de la URL; si es inválido responde 404 y devuelve null. */
export function validarId(esquemaId, valor, res) {
  const resultado = esquemaId.safeParse(valor);
  if (resultado.success) return resultado.data;
  res.status(404).json({ ok: false, error: "No existe" });
  return null;
}

/** Errores esperados (con status) → su respuesta; cualquier otro sigue a app.js (500). */
export function responderError(res, error, ClaseDeError) {
  if (!(error instanceof ClaseDeError)) throw error;
  return res.status(error.status).json({
    ok: false,
    error: error.message,
    campos: error.campo ? [{ campo: error.campo, mensaje: error.message }] : [],
  });
}
