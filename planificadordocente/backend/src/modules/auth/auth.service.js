/**
 * SERVICIO DE AUTENTICACIÓN
 * -----------------------------------------------------------------------------
 * Contiene la LÓGICA de negocio del login y del registro de docentes. No sabe nada de
 * Express (no recibe req ni res): recibe datos y devuelve datos. Así se puede
 * reutilizar desde la app React Native o desde un test sin levantar el servidor.
 *
 * Tablas que usa: usuarios, profesores, instituciones (+ migración 001).
 *
 * El registro público es SOLO para docentes. Las instituciones las da de alta
 * el superadmin desde su panel (módulo plataforma).
 */

import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "../../config/prisma.js";
import { enviarCorreoBienvenida } from "./auth.email.js";

// Hash "de mentira" con el mismo costo que los reales. Se usa cuando el email
// no existe, para que la respuesta tarde lo mismo que con un email válido.
// Sin esto, midiendo el tiempo de respuesta se podría averiguar qué emails
// están registrados (ataque de "enumeración de usuarios").
const HASH_FICTICIO = bcrypt.hashSync("clave-ficticia-para-igualar-tiempos", 10);

/**
 * Error de negocio con el CAMPO del formulario que lo causó, para que el
 * frontend pueda marcarlo en rojo. Las rutas lo traducen a un 409 (conflicto).
 */
export class ErrorDeRegistro extends Error {
  constructor(campo, mensaje) {
    super(mensaje);
    this.name = "ErrorDeRegistro";
    this.campo = campo;
  }
}

/**
 * Busca el perfil asociado según el tipo de cuenta.
 * - profesor    → fila de `profesores` (nombre, apellido)
 * - institucion → fila de `instituciones` (nombre, estado de aprobación)
 * - superadmin  → no tiene tabla de perfil propia
 */
async function buscarPerfil(usuario) {
  if (usuario.tipo_usuario === "profesor") {
    const profesor = await prisma.profesores.findUnique({
      where: { usuario_id: usuario.id },
      select: { id: true, nombre: true, apellido: true },
    });
    return profesor
      ? { profesorId: profesor.id, nombre: `${profesor.nombre} ${profesor.apellido}` }
      : null;
  }

  if (usuario.tipo_usuario === "institucion") {
    const institucion = await prisma.instituciones.findUnique({
      where: { usuario_id: usuario.id },
      select: { id: true, nombre: true, estado: true },
    });
    return institucion
      ? { institucionId: institucion.id, nombre: institucion.nombre, estado: institucion.estado }
      : null;
  }

  return { nombre: "Superadministrador" };
}

/**
 * Arma el objeto "público" del usuario: lo que el frontend puede ver.
 * NUNCA incluye password_hash.
 */
async function armarUsuarioPublico(usuario) {
  return {
    id: usuario.id,
    email: usuario.email,
    tipo: usuario.tipo_usuario,
    debe_cambiar_password: usuario.debe_cambiar_password,
    perfil: await buscarPerfil(usuario),
  };
}

/**
 * Una institución solo puede usar el sistema cuando el superadmin la aprobó.
 * Devuelve el motivo del bloqueo, o null si puede entrar.
 */
function motivoDeBloqueo(usuarioPublico) {
  if (usuarioPublico.tipo !== "institucion") return null;
  const estado = usuarioPublico.perfil?.estado;
  if (estado === "aprobada") return null;
  return estado === "rechazada" ? "institucion_rechazada" : "institucion_pendiente";
}

/** Firma el JWT de sesión. Un solo lugar, para login y registro. */
function emitirToken(usuario) {
  return jwt.sign(
    { tipo: usuario.tipo_usuario },       // datos propios que viajan en el token
    process.env.JWT_SECRET,               // clave secreta: SOLO la conoce el backend
    {
      subject: String(usuario.id),        // "sub" tiene que ser string según el estándar
      expiresIn: process.env.JWT_EXPIRA ?? "8h",
    }
  );
}

/**
 * Valida credenciales y, si son correctas, emite un token.
 *
 * Devuelve SIEMPRE un objeto con `ok`:
 *   { ok: true, token, usuario }
 *   { ok: false, motivo: "credenciales" }           → email o clave mal, o cuenta dada de baja
 *   { ok: false, motivo: "institucion_pendiente" }  → clave bien, falta la aprobación
 *   { ok: false, motivo: "institucion_rechazada" }
 *
 * El motivo de institución solo se informa DESPUÉS de verificar la clave: a
 * alguien que no la sabe no le confirmamos que esa cuenta existe.
 */
export async function iniciarSesion({ email, password }) {
  const usuario = await prisma.usuarios.findUnique({
    where: { email: email.toLowerCase() },
  });

  // Comparamos SIEMPRE, exista o no el usuario (ver HASH_FICTICIO arriba).
  const claveCorrecta = await bcrypt.compare(
    password,
    usuario?.password_hash ?? HASH_FICTICIO
  );

  // Una cuenta dada de baja (activo = false) no puede entrar. Es la forma de
  // "borrar" un profesor sin perder su historial de notas y asistencias.
  if (!usuario || !claveCorrecta || !usuario.activo) {
    return { ok: false, motivo: "credenciales" };
  }

  const usuarioPublico = await armarUsuarioPublico(usuario);
  const bloqueo = motivoDeBloqueo(usuarioPublico);
  if (bloqueo) return { ok: false, motivo: bloqueo };

  return { ok: true, token: emitirToken(usuario), usuario: usuarioPublico };
}

/**
 * Devuelve los datos del usuario logueado a partir de su id (lo usa GET /yo).
 * Se vuelve a leer de la base, así si lo desactivaron (o le quitaron la
 * aprobación a su institución) después de emitir el token, se entera en la
 * próxima consulta.
 */
export async function obtenerUsuarioActual(id) {
  const usuario = await prisma.usuarios.findUnique({ where: { id } });
  if (!usuario || !usuario.activo) return null;

  const usuarioPublico = await armarUsuarioPublico(usuario);
  if (motivoDeBloqueo(usuarioPublico)) return null;

  return usuarioPublico;
}

/**
 * Traduce el error de índice único de Prisma (P2002) al campo del formulario.
 * Es el plan B: los chequeos de abajo ya buscan duplicados, pero si dos
 * personas se registran con el mismo email en el mismo milisegundo, la que
 * llega segunda choca contra el UNIQUE de MariaDB y cae acá.
 */
function traducirDuplicado(error) {
  if (error?.code !== "P2002") return error;
  const indice = String(error.meta?.target ?? "");
  if (indice.includes("email")) return new ErrorDeRegistro("email", "Ya existe una cuenta con ese email");
  if (indice.includes("dni")) return new ErrorDeRegistro("dni", "Ya hay un profesor registrado con ese DNI");
  return new ErrorDeRegistro("email", "Esos datos ya están registrados");
}

/**
 * Registro de un PROFESOR: crea usuarios + profesores y lo deja logueado.
 *
 * prisma.$transaction(async (tx) => ...) hace que las dos inserciones sean
 * "todo o nada": si falla la segunda (por ejemplo, DNI repetido), MariaDB
 * deshace la primera y no queda un usuario huérfano sin perfil.
 */

/**
 * Registro de un PROFESOR: crea usuarios + profesores y lo deja logueado.
 * Después de crear la cuenta, intenta enviar un correo de bienvenida.
 */
export async function registrarProfesor({
  email,
  password,
  nombre,
  apellido,
  dni,
}) {
  // El hash se calcula fuera de la transacción.
  const password_hash = await bcrypt.hash(password, 10);

  try {
    const usuario = await prisma.$transaction(async (tx) => {
      if (
        await tx.usuarios.findUnique({
          where: { email: email.toLowerCase() },
        })
      ) {
        throw new ErrorDeRegistro(
          "email",
          "Ya existe una cuenta con ese email"
        );
      }

      if (await tx.profesores.findUnique({ where: { dni } })) {
        throw new ErrorDeRegistro(
          "dni",
          "Ya hay un profesor registrado con ese DNI"
        );
      }

      const nuevo = await tx.usuarios.create({
        data: {
          email: email.toLowerCase(),
          password_hash,
          tipo_usuario: "profesor",
        },
      });

      await tx.profesores.create({
        data: {
          usuario_id: nuevo.id,
          nombre,
          apellido,
          dni,
        },
      });

      return nuevo;
    });

    // La transacción terminó correctamente.
    // Ahora intentamos enviar el correo de bienvenida.
    try {
      await enviarCorreoBienvenida({
        nombre,
        apellido,
        email: usuario.email,
      });
    } catch (error) {
      // Un error SMTP no debe impedir el registro.
      console.error(
        "Error al enviar el correo de bienvenida:",
        error.message
      );
    }

    // El profesor queda logueado automáticamente.
    return {
      token: emitirToken(usuario),
      usuario: await armarUsuarioPublico(usuario),
    };

  } catch (error) {
    throw traducirDuplicado(error);
  }
}

/**
 * Cambio de contraseña de la cuenta logueada (POST /auth/cambiar-password).
 *
 * Verifica la actual con bcrypt, guarda el hash de la nueva y apaga
 * debe_cambiar_password. El token NO cambia: es un JWT sin estado, sigue
 * valiendo hasta que vence. Devuelve false si la actual no coincide.
 */
export async function cambiarPassword(usuarioId, { passwordActual, passwordNueva }) {
  const usuario = await prisma.usuarios.findUnique({ where: { id: usuarioId } });
  if (!usuario || !usuario.activo) return { ok: false, motivo: "cuenta" };

  const coincide = await bcrypt.compare(passwordActual, usuario.password_hash);
  if (!coincide) return { ok: false, motivo: "actual" };

  const actualizado = await prisma.usuarios.update({
    where: { id: usuarioId },
    data: { password_hash: await bcrypt.hash(passwordNueva, 10), debe_cambiar_password: false },
  });
  return { ok: true, usuario: await armarUsuarioPublico(actualizado) };
}