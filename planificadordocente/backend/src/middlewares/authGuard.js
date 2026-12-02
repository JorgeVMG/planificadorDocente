/**
 * AUTH GUARD — primer eslabón de la cadena authGuard → rolGuard → (institución)
 * -----------------------------------------------------------------------------
 * Verifica que la petición traiga un token JWT válido en el encabezado:
 *     Authorization: Bearer <token>
 *
 * Además de la firma, confirma contra la base que la cuenta SIGA activa. Un
 * JWT vale hasta que vence (8 h): si a un docente lo dan de baja a las 10:00,
 * sin este chequeo seguiría operando con la API (o la app móvil) hasta las 18:00.
 *
 * Si todo está bien, deja { id, tipo } en req.usuario. Si no, corta con 401.
 */

import jwt from "jsonwebtoken";
import { prisma } from "../config/prisma.js";

export async function authGuard(req, res, next) {
  const encabezado = req.headers.authorization ?? "";

  // "Bearer eyJhbGci..." → separamos el esquema del token propiamente dicho.
  const [esquema, token] = encabezado.split(" ");

  if (esquema !== "Bearer" || !token) {
    return res.status(401).json({ ok: false, error: "Falta el token de acceso" });
  }

  // 1) Firma y vencimiento. Va en su propio try: si después falla la BASE,
  //    eso es un 500 (lo maneja app.js), no un "token inválido".
  let datos;
  try {
    datos = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    // No distinguimos "vencido" de "falsificado": no le damos pistas a un atacante.
    return res.status(401).json({ ok: false, error: "Token inválido o vencido" });
  }

  // 2) ¿La cuenta sigue existiendo y activa? Una consulta por id (PK): es
  //    rapidísima. Express 5 manda solo al manejador de errores si esto falla.
  // Un token firmado por nosotros siempre trae el id en "sub". Si no es un
  // número (token viejo o armado a mano con la clave), se rechaza acá en vez de
  // dejar que la consulta falle con un 500.
  const id = Number(datos.sub);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(401).json({ ok: false, error: "Token inválido o vencido" });
  }

  const usuario = await prisma.usuarios.findUnique({
    where: { id },
    select: { id: true, tipo_usuario: true, activo: true },
  });

  if (!usuario || !usuario.activo) {
    return res.status(401).json({ ok: false, error: "La cuenta no existe o está inactiva" });
  }

  // El tipo se toma de la BASE, no del token: es la fuente de verdad.
  req.usuario = { id: usuario.id, tipo: usuario.tipo_usuario };
  return next();
}
