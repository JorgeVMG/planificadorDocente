/**
 * SERVICIO DE PLATAFORMA (lo que hace el superadmin)
 * -----------------------------------------------------------------------------
 * Alta, listado y habilitación de instituciones. Las instituciones son
 * establecimientos públicos: NO se registran solas, las crea el superadmin y
 * le entrega el acceso al departamento correspondiente.
 *
 * Igual que auth.service: no sabe nada de Express, recibe datos y devuelve datos.
 */

import bcrypt from "bcryptjs";
import { prisma } from "../../config/prisma.js";

/**
 * Error de negocio con el campo del formulario que lo causó (para marcarlo en
 * rojo) y el código HTTP que corresponde. Las rutas lo traducen a la respuesta.
 */
export class ErrorDePlataforma extends Error {
  constructor(mensaje, { campo = null, status = 409 } = {}) {
    super(mensaje);
    this.name = "ErrorDePlataforma";
    this.campo = campo;
    this.status = status;
  }
}

// En la base, el "estado" tiene tres valores; para el panel alcanza con saber
// si la institución puede entrar o no.
const ESTA_HABILITADA = (estado) => estado === "aprobada";

/**
 * Pasa una fila de Prisma a la forma que consume el frontend.
 * Los nombres de relación largos (usuarios_instituciones_usuario_idTousuarios)
 * los generó `prisma db pull`; acá se traducen a algo legible y no salen de
 * este archivo.
 */
function aFormaPublica(fila) {
  return {
    id: fila.id,
    nombre: fila.nombre,
    email: fila.usuarios_instituciones_usuario_idTousuarios?.email ?? null,
    cue: fila.cue,
    direccion: fila.direccion,
    telefono: fila.telefono,
    gestion: fila.tipo,
    nivel: fila.nivel,
    estado: fila.estado,
    habilitada: ESTA_HABILITADA(fila.estado),
    fechaAlta: fila.fecha_alta,
    cantidadDocentes: fila._count?.institucion_profesor ?? 0,
    cantidadAulas: fila._count?.aulas ?? 0,
  };
}

// Qué columnas pedir. Se define una vez y se usa en las tres consultas.
const SELECCION = {
  id: true,
  nombre: true,
  cue: true,
  direccion: true,
  telefono: true,
  tipo: true,
  nivel: true,
  estado: true,
  fecha_alta: true,
  usuarios_instituciones_usuario_idTousuarios: { select: { email: true } },
  // _count cuenta filas relacionadas SIN traerlas: una sola consulta en vez
  // de bajar todos los docentes para hacer .length.
  _count: { select: { institucion_profesor: true, aulas: true } },
};

/** Todas las instituciones, las más nuevas primero. */
export async function listarInstituciones() {
  const filas = await prisma.instituciones.findMany({
    select: SELECCION,
    orderBy: { fecha_alta: "desc" },
  });
  return filas.map(aFormaPublica);
}

/**
 * Alta de institución: crea su cuenta (usuarios, tipo 'institucion') y el
 * establecimiento (instituciones), ya habilitado y con creada_por = superadmin.
 */
export async function crearInstitucion(datos, superadminId) {
  const email = datos.email.toLowerCase();

  // El hash va FUERA de la transacción: tarda ~100 ms a propósito.
  const password_hash = await bcrypt.hash(datos.password, 10);

  try {
    const creada = await prisma.$transaction(async (tx) => {
      if (await tx.usuarios.findUnique({ where: { email } })) {
        throw new ErrorDePlataforma("Ya existe una cuenta con ese email", { campo: "email" });
      }
      if (datos.cue && (await tx.instituciones.findUnique({ where: { cue: datos.cue } }))) {
        throw new ErrorDePlataforma("Ya hay una institución con ese CUE", { campo: "cue" });
      }

      const usuario = await tx.usuarios.create({
        data: { email, password_hash, tipo_usuario: "institucion", debe_cambiar_password: true },
      });

      const institucion = await tx.instituciones.create({
        data: {
          usuario_id: usuario.id,
          creada_por: superadminId,
          nombre: datos.nombre,
          cue: datos.cue ?? null,
          direccion: datos.direccion ?? null,
          telefono: datos.telefono ?? null,
          tipo: datos.gestion ?? null,
          nivel: datos.nivel ?? null,
          estado: "aprobada", // la crea el superadmin: habilitada desde el inicio
        },
      });

      return institucion.id;
    });

    return obtenerInstitucion(creada);
  } catch (error) {
    // Plan B por si dos altas simultáneas chocan contra el UNIQUE de MariaDB.
    if (error?.code === "P2002") {
      const indice = String(error.meta?.target ?? "");
      if (indice.includes("cue")) {
        throw new ErrorDePlataforma("Ya hay una institución con ese CUE", { campo: "cue" });
      }
      throw new ErrorDePlataforma("Ya existe una cuenta con ese email", { campo: "email" });
    }
    throw error;
  }
}

/** Una institución por id, o null si no existe. */
export async function obtenerInstitucion(id) {
  const fila = await prisma.instituciones.findUnique({ where: { id }, select: SELECCION });
  return fila ? aFormaPublica(fila) : null;
}

/**
 * Habilita o deshabilita el acceso de una institución.
 * Deshabilitar NO borra nada: sus aulas, docentes y notas quedan intactos; solo
 * que la cuenta no puede iniciar sesión (y si estaba logueada, la próxima
 * consulta a /auth/yo la deja afuera).
 */
export async function cambiarEstadoInstitucion(id, habilitada) {
  const existe = await prisma.instituciones.findUnique({ where: { id }, select: { id: true } });
  if (!existe) {
    throw new ErrorDePlataforma("La institución no existe", { status: 404 });
  }

  await prisma.instituciones.update({
    where: { id },
    data: { estado: habilitada ? "aprobada" : "rechazada" },
  });

  return obtenerInstitucion(id);
}

export async function listarMateriasCatalogo() {
  return prisma.catalogo_materias.findMany({ orderBy: { nombre: "asc" } });
}

export async function agregarMateriaCatalogo(nombre) {
  try {
    return await prisma.catalogo_materias.create({ data: { nombre }, select: { id: true, nombre: true, activa: true } });
  } catch (error) {
    if (error?.code === "P2002") throw new ErrorDePlataforma("Esa materia ya está en el catálogo", { campo: "nombre" });
    throw error;
  }
}

export async function cambiarEstadoMateriaCatalogo(id, activa) {
  const materia = await prisma.catalogo_materias.findUnique({ where: { id }, select: { id: true } });
  if (!materia) throw new ErrorDePlataforma("La materia no existe", { status: 404 });
  return prisma.catalogo_materias.update({ where: { id }, data: { activa }, select: { id: true, nombre: true, activa: true } });
}
