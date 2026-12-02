/**
 * SERVICIO DE SOLICITUDES (lado institución)
 * -----------------------------------------------------------------------------
 * La institución ve quién pidió acceso a cada materia y decide.
 *
 * Desde la migración 003 cada fila tiene un ORIGEN:
 *   - "docente":     el docente pidió la materia → responde la institución (este archivo).
 *   - "institucion": la institución invitó al docente → responde el docente
 *                    (ver invitaciones.service.js y docente.service.js).
 * Acá solo se listan y se responden las de origen "docente": la institución no
 * puede "aceptar" su propia invitación.
 *
 * Desde la migración 011 cada pedido tiene un TIPO:
 *   - "titular":  quiere dar la materia. Si la materia todavía tiene docente,
 *                 es un pedido "a futuro" (enEspera): se ve en la lista, pero
 *                 recién se puede aceptar cuando la materia quede libre.
 *   - "suplente": se ofrece para cubrirla. Aceptarlo lo vincula con la
 *                 institución (así aparece al resolver una licencia) y, si la
 *                 materia no tenía, lo deja como suplente fijo
 *                 (cursadas.profesor_suplente_id). Ver confirmarSuplente().
 *
 * Aceptar a un TITULAR hace CUATRO cosas que tienen que pasar todas juntas o
 * ninguna, por eso van dentro de una transacción:
 *   1. Vincular al docente con la institución (institucion_profesor).
 *   2. Asignarlo como titular de la cursada (cursadas.profesor_id).
 *   3. Marcar la solicitud como aceptada.
 *   4. Rechazar las OTRAS solicitudes de titular pendientes de esa materia (y
 *      un ofrecimiento suyo como suplente, que ya no tiene sentido). Los
 *      ofrecimientos de suplente de otros docentes siguen en pie.
 *
 * cursadas tiene una FK compuesta
 * (institucion_id, profesor_id) → institucion_profesor. MariaDB no deja poner
 * un profesor en la cursada si antes no está vinculado a esa institución.
 *
 * todo se filtra por institucion_id, a través de la cursada.
 */

import { prisma } from "../../config/prisma.js";
import { avisarADocente } from "../notificaciones/avisar.js";
import { ErrorDeInstitucion } from "./institucion.service.js";
import { hoyArgentina, textoAFecha } from "../../utils/fechas.js";
import { choqueAlAsignar, cuandoEsElChoque, dondeEsElChoque } from "../../utils/choques.js";

const NO_EXISTE = () => new ErrorDeInstitucion("La solicitud no existe", { status: 404 });

/**
 * Lo que pasa cuando un docente queda asignado a una materia, venga de donde
 * venga el "sí" (la institución acepta un pedido o el docente acepta una
 * invitación). Se llama SIEMPRE dentro de un $transaction (recibe `tx`).
 *
 * Devuelve null si la materia ya tenía docente: cada lado lanza su propio
 * error (ErrorDeInstitucion o ErrorDeDocente) y la transacción se deshace.
 */
export async function confirmarAsignacion(tx, { institucionId, solicitud, usuarioId }) {
  const ahora = new Date();

  // 1) Vínculo docente ↔ institución. upsert: si ya trabaja ahí por otra
  //    materia, la fila existe y no se toca.
  await tx.institucion_profesor.upsert({
    where: {
      institucion_id_profesor_id: { institucion_id: institucionId, profesor_id: solicitud.profesor_id },
    },
    create: { institucion_id: institucionId, profesor_id: solicitud.profesor_id, fecha_inicio: textoAFecha(hoyArgentina()) },
    update: {},
  });

  // 2) Titular de la cursada. El "profesor_id: null" del where es la
  //    protección contra dos aceptaciones simultáneas: solo una encuentra la
  //    materia libre; la otra actualiza 0 filas.
  const { count } = await tx.cursadas.updateMany({
    where: { id: solicitud.cursada_id, institucion_id: institucionId, profesor_id: null },
    data: { profesor_id: solicitud.profesor_id },
  });
  if (count === 0) return null; // quien llamó lanza el error y se deshace el paso 1

  // 3) La solicitud aceptada.
  await tx.solicitudes_cursada.update({
    where: { id: solicitud.id },
    data: { estado: "aceptada", fecha_respuesta: ahora, respondida_por: usuarioId },
  });

  // 4) Los demás pedidos de TITULAR pendientes de la misma materia (de otros
  //    docentes o una invitación a otro docente) ya no tienen sentido; tampoco
  //    su propio ofrecimiento como suplente. Los de suplente de otros quedan.
  const { count: rechazadas } = await tx.solicitudes_cursada.updateMany({
    where: {
      cursada_id: solicitud.cursada_id,
      estado: "pendiente",
      OR: [{ tipo: "titular" }, { profesor_id: solicitud.profesor_id }],
    },
    data: { estado: "rechazada", fecha_respuesta: ahora, respondida_por: usuarioId },
  });

  return { rechazadasAutomaticamente: rechazadas };
}

/**
 * La institución acepta a un docente como SUPLENTE de una materia. Siempre
 * dentro de un $transaction:
 *   1. Vincularlo con la institución (institucion_profesor): así aparece en el
 *      buscador de suplentes al resolver una licencia.
 *   2. Si la materia no tiene suplente fijo, queda él. El "profesor_suplente_id:
 *      null" del where protege de dos aceptaciones simultáneas.
 *   3. Marcar el pedido como aceptado.
 * Devuelve { suplenteFijo } para armar el aviso al docente.
 */
async function confirmarSuplente(tx, { institucionId, solicitud, usuarioId }) {
  const cursada = await tx.cursadas.findFirst({
    where: { id: solicitud.cursada_id, institucion_id: institucionId },
    select: { profesor_id: true },
  });
  if (cursada?.profesor_id === solicitud.profesor_id) {
    throw new ErrorDeInstitucion("Ese docente ahora es el titular de la materia: no puede ser su propio suplente");
  }

  await tx.institucion_profesor.upsert({
    where: {
      institucion_id_profesor_id: { institucion_id: institucionId, profesor_id: solicitud.profesor_id },
    },
    create: { institucion_id: institucionId, profesor_id: solicitud.profesor_id, fecha_inicio: textoAFecha(hoyArgentina()) },
    update: {},
  });

  const { count } = await tx.cursadas.updateMany({
    where: { id: solicitud.cursada_id, institucion_id: institucionId, profesor_suplente_id: null },
    data: { profesor_suplente_id: solicitud.profesor_id },
  });

  await tx.solicitudes_cursada.update({
    where: { id: solicitud.id },
    data: { estado: "aceptada", fecha_respuesta: new Date(), respondida_por: usuarioId },
  });
  return { suplenteFijo: count > 0, rechazadasAutomaticamente: 0 };
}

/**
 * GET /institucion/solicitudes — los pedidos pendientes, del más viejo al más nuevo.
 * Cada uno trae su `tipo` y, para los de titular, `enEspera` (la materia
 * todavía tiene docente: no se puede aceptar hasta que quede libre).
 */
export async function listarSolicitudes(institucionId) {
  const filas = await prisma.solicitudes_cursada.findMany({
    where: { estado: "pendiente", origen: "docente", cursadas: { institucion_id: institucionId } },
    select: {
      id: true,
      tipo: true,
      mensaje: true,
      fecha_solicitud: true,
      profesores: {
        select: { nombre: true, apellido: true, dni: true, usuarios: { select: { email: true } } },
      },
      cursadas: {
        select: {
          id: true,
          profesor_id: true,
          profesor_suplente_id: true,
          materias: { select: { nombre: true } },
          aulas: { select: { nombre: true, turno: true, anio_lectivo: true } },
        },
      },
    },
    // La más vieja primero: es la que lleva más tiempo esperando.
    orderBy: { fecha_solicitud: "asc" },
  });

  return filas.map((s) => ({
    id: s.id,
    tipo: s.tipo,
    enEspera: s.tipo === "titular" && s.cursadas.profesor_id !== null,
    fecha: s.fecha_solicitud,
    mensaje: s.mensaje,
    docente: {
      nombre: `${s.profesores.nombre} ${s.profesores.apellido}`,
      dni: s.profesores.dni,
      email: s.profesores.usuarios.email,
    },
    cursada: {
      id: s.cursadas.id,
      materia: s.cursadas.materias.nombre,
      aula: s.cursadas.aulas.nombre,
      turno: s.cursadas.aulas.turno,
      anioLectivo: s.cursadas.aulas.anio_lectivo,
      tieneSuplenteFijo: s.cursadas.profesor_suplente_id !== null,
    },
  }));
}

/**
 * Trae el pedido SOLO si es de esta institución, lo inició un docente y sigue
 * pendiente. Una invitación propia (origen "institucion") da 404: esa la
 * contesta el docente.
 */
async function solicitudPendiente(cliente, institucionId, solicitudId) {
  const solicitud = await cliente.solicitudes_cursada.findFirst({
    where: { id: solicitudId, origen: "docente", cursadas: { institucion_id: institucionId } },
    select: {
      id: true,
      estado: true,
      tipo: true,
      cursada_id: true,
      profesor_id: true,
      cursadas: { select: { profesor_id: true } },
    },
  });
  if (!solicitud) throw NO_EXISTE();
  if (solicitud.estado !== "pendiente") {
    throw new ErrorDeInstitucion("Esta solicitud ya fue respondida");
  }
  return solicitud;
}

/** POST /institucion/solicitudes/:id/aceptar */
export async function aceptarSolicitud(institucionId, usuarioId, solicitudId) {
  let aceptada = null;
  const resultado = await prisma.$transaction(async (tx) => {
    const solicitud = await solicitudPendiente(tx, institucionId, solicitudId);
    aceptada = solicitud;

    if (solicitud.tipo === "suplente") return confirmarSuplente(tx, { institucionId, solicitud, usuarioId });

    // Pedido "a futuro": la materia todavía tiene titular.
    if (solicitud.cursadas.profesor_id !== null) {
      throw new ErrorDeInstitucion(
        "Esta materia todavía tiene docente. El pedido queda en espera: lo vas a poder aceptar cuando la materia quede libre."
      );
    }

    // Los horarios de la materia no pueden pisarse con otra clase del docente.
    const ocupado = await choqueAlAsignar(tx, { cursadaId: solicitud.cursada_id, profesorId: solicitud.profesor_id });
    if (ocupado) {
      throw new ErrorDeInstitucion(
        `No se puede asignar: el horario de esta materia se superpone con ${dondeEsElChoque(ocupado, institucionId)}, ` +
          `que el docente da ${cuandoEsElChoque(ocupado)}. Cambiá el horario de la materia o asignala a otro docente.`
      );
    }

    const resultado = await confirmarAsignacion(tx, { institucionId, solicitud, usuarioId });
    // Lanzar dentro de $transaction deshace todo lo anterior.
    if (!resultado) throw new ErrorDeInstitucion("Esta materia ya tiene un docente asignado");
    return resultado;
  });

  // Aviso importante al docente, recién con la asignación confirmada.
  const comoSuplente = aceptada.tipo === "suplente";
  await avisarADocente({
    cursadaId: aceptada.cursada_id,
    profesorId: aceptada.profesor_id,
    actorId: usuarioId,
    tipo: "solicitud",
    importancia: "alta",
    titulo: comoSuplente
      ? ({ materia }) => `Te aceptaron como suplente de ${materia}`
      : ({ materia }) => `Te aceptaron en ${materia}`,
    mensaje: comoSuplente
      ? resultado.suplenteFijo
        ? "Quedaste como suplente fijo: cuando el titular pida una licencia, la institución te puede asignar."
        : "La institución te va a poder asignar cuando el titular pida una licencia."
      : "Ya podés trabajar en el aula desde Mis aulas.",
    enlace: comoSuplente ? "/docente/cursadas?vista=postulaciones" : "/docente/cursadas",
  });
  return resultado;
}

/** POST /institucion/solicitudes/:id/rechazar */
export async function rechazarSolicitud(institucionId, usuarioId, solicitudId) {
  // Primero: ¿existe y es de esta institución? (para responder 404 si no).
  const solicitud = await solicitudPendiente(prisma, institucionId, solicitudId);

  // Después, el cambio CON la condición "sigue pendiente" en el where. Si entre
  // la lectura y esta línea alguien la aceptó, se actualizan 0 filas y avisamos,
  // en vez de pisar una aceptación con un rechazo.
  const { count } = await prisma.solicitudes_cursada.updateMany({
    where: { id: solicitud.id, estado: "pendiente" },
    data: { estado: "rechazada", fecha_respuesta: new Date(), respondida_por: usuarioId },
  });
  if (count === 0) throw new ErrorDeInstitucion("Esta solicitud ya fue respondida");

  await avisarADocente({
    cursadaId: solicitud.cursada_id,
    profesorId: solicitud.profesor_id,
    actorId: usuarioId,
    tipo: "solicitud",
    importancia: "alta",
    titulo:
      solicitud.tipo === "suplente"
        ? ({ materia }) => `La institución no aceptó tu ofrecimiento como suplente de ${materia}`
        : ({ materia }) => `La institución rechazó tu pedido para ${materia}`,
    enlace: "/docente/cursadas?vista=postulaciones",
  });
}
