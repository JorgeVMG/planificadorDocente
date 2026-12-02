/**
 * SERVICIO DEL PERFIL DEL DOCENTE ("Mis datos")
 * -----------------------------------------------------------------------------
 * Lee y actualiza SU fila de profesores (la del usuario del token). No recibe
 * ningún id por URL: un docente no puede pedir ni editar el perfil de otro.
 */

import { prisma } from "../../config/prisma.js";

export class ErrorDePerfil extends Error {
  constructor(mensaje, status = 403) {
    super(mensaje);
    this.name = "ErrorDePerfil";
    this.status = status;
  }
}

const COLUMNAS = {
  id: true,
  nombre: true,
  apellido: true,
  dni: true,
  telefono: true,
  domicilio: true,
  domicilio_numero: true,
  localidad: true,
  provincia: true,
  numero_empleado: true,
  titulo: true,
  fecha_nacimiento: true,
  usuarios: { select: { email: true } },
};

// fecha_nacimiento es DATE: Prisma la trae como Date a medianoche UTC.
// Se manda como "AAAA-MM-DD", que es justo lo que usa <input type="date">.
const aFormaPublica = (p, cargos = []) => ({
  nombre: p.nombre,
  apellido: p.apellido,
  dni: p.dni,
  email: p.usuarios.email,
  telefono: p.telefono,
  domicilio: p.domicilio,
  domicilioNumero: p.domicilio_numero,
  localidad: p.localidad,
  provincia: p.provincia,
  numeroEmpleado: p.numero_empleado,
  titulo: p.titulo,
  fechaNacimiento: p.fecha_nacimiento ? p.fecha_nacimiento.toISOString().slice(0, 10) : null,
  cargos,
});

async function cargosDelDocente(profesorId) {
  const filas = await prisma.cursadas.findMany({
    where: { OR: [{ profesor_id: profesorId }, { profesor_suplente_id: profesorId }] },
    orderBy: [{ aulas: { instituciones: { nombre: "asc" } } }, { aulas: { nombre: "asc" } }, { materias: { nombre: "asc" } }],
    select: {
      id: true, profesor_id: true, profesor_suplente_id: true,
      materias: { select: { nombre: true } },
      aulas: { select: { nombre: true, anio_lectivo: true, instituciones: { select: { nombre: true, direccion: true, localidad: true, provincia: true } } } },
      horarios: { select: { dia_semana: true, hora_inicio: true, hora_fin: true }, orderBy: [{ dia_semana: "asc" }, { hora_inicio: "asc" }] },
      cursada_docente: { where: { profesor_id: profesorId }, select: { fecha_inicio: true, situacion_revista: true } },
      institucion_profesor_cursadas_institucion_id_profesor_idToinstitucion_profesor: { select: { fecha_inicio: true } },
      institucion_profesor_cursadas_institucion_id_profesor_suplente_idToinstitucion_profesor: { select: { fecha_inicio: true } },
    },
  });
  return filas.map((fila) => {
    const datosDocente = fila.cursada_docente[0] ?? null;
    const esTitular = fila.profesor_id === profesorId;
    const vinculoInstitucion = esTitular
      ? fila.institucion_profesor_cursadas_institucion_id_profesor_idToinstitucion_profesor
      : fila.institucion_profesor_cursadas_institucion_id_profesor_suplente_idToinstitucion_profesor;
    return {
      id: fila.id,
      institucion: fila.aulas.instituciones.nombre,
      direccionInstitucion: fila.aulas.instituciones.direccion,
      localidadInstitucion: fila.aulas.instituciones.localidad,
      provinciaInstitucion: fila.aulas.instituciones.provincia,
      fechaIngresoInstitucion: vinculoInstitucion?.fecha_inicio?.toISOString().slice(0, 10) ?? null,
      curso: fila.aulas.nombre,
      materia: fila.materias.nombre,
      anioLectivo: fila.aulas.anio_lectivo,
      horasCatedra: Math.round(fila.horarios.reduce((total, h) => total + (h.hora_fin.getTime() - h.hora_inicio.getTime()) / 2400000, 0) * 100) / 100,
      horarios: fila.horarios.map((h) => ({
        dia: h.dia_semana,
        desde: h.hora_inicio.toISOString().slice(11, 16),
        hasta: h.hora_fin.toISOString().slice(11, 16),
      })),
      fechaInicio: datosDocente?.fecha_inicio?.toISOString().slice(0, 10) ?? null,
      situacionRevista: datosDocente?.situacion_revista ?? (fila.profesor_suplente_id === profesorId ? "suplente" : null),
    };
  });
}

/** GET /docente/perfil */
export async function verPerfil(usuarioId) {
  const perfil = await prisma.profesores.findUnique({ where: { usuario_id: usuarioId }, select: COLUMNAS });
  if (!perfil) throw new ErrorDePerfil("Tu cuenta no tiene perfil de docente");
  return aFormaPublica(perfil, await cargosDelDocente(perfil.id));
}

/** PUT /docente/perfil — reemplaza los datos editables por los que llegan. */
export async function actualizarPerfil(usuarioId, datos) {
  const profesor = await prisma.profesores.findUnique({ where: { usuario_id: usuarioId }, select: { id: true } });
  if (!profesor) throw new ErrorDePerfil("Tu cuenta no tiene perfil de docente");
  const idsCargos = datos.cargos.map((c) => c.id);
  const propios = await prisma.cursadas.findMany({
    where: { id: { in: idsCargos }, OR: [{ profesor_id: profesor.id }, { profesor_suplente_id: profesor.id }] },
    select: { id: true },
  });
  if (propios.length !== idsCargos.length || new Set(idsCargos).size !== idsCargos.length) {
    throw new ErrorDePerfil("No se pudieron guardar los datos de los cursos seleccionados", 400);
  }
  // updateMany por usuario_id (único): si no hay fila, count = 0 y avisamos.
  const { count } = await prisma.$transaction(async (tx) => {
    await Promise.all(datos.cargos.map((cargo) => tx.cursada_docente.upsert({
      where: { cursada_id_profesor_id: { cursada_id: cargo.id, profesor_id: profesor.id } },
      create: {
        cursada_id: cargo.id, profesor_id: profesor.id,
        fecha_inicio: cargo.fechaInicio ? new Date(`${cargo.fechaInicio}T00:00:00.000Z`) : null,
        situacion_revista: cargo.situacionRevista,
      },
      update: {
        fecha_inicio: cargo.fechaInicio ? new Date(`${cargo.fechaInicio}T00:00:00.000Z`) : null,
        situacion_revista: cargo.situacionRevista,
      },
    })));
    return tx.profesores.updateMany({
      where: { usuario_id: usuarioId },
      data: {
        nombre: datos.nombre,
        apellido: datos.apellido,
        telefono: datos.telefono,
        domicilio: datos.domicilio,
        domicilio_numero: datos.domicilioNumero,
        localidad: datos.localidad,
        provincia: datos.provincia,
        numero_empleado: datos.numeroEmpleado,
        titulo: datos.titulo,
        fecha_nacimiento: datos.fechaNacimiento ? new Date(`${datos.fechaNacimiento}T00:00:00.000Z`) : null,
      },
    });
  });
  if (count === 0) throw new ErrorDePerfil("Tu cuenta no tiene perfil de docente");
  return verPerfil(usuarioId);
}
