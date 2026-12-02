/**
 * SERVICIO DE INVITACIONES (lado institución)
 * -----------------------------------------------------------------------------
 * El camino inverso al link: la INSTITUCIÓN elige al docente para una materia
 * y el DOCENTE confirma (o rechaza) desde su Inicio.
 *
 * Una invitación es una fila de solicitudes_cursada con origen = "institucion".
 * Usar la misma tabla tiene una ventaja: el UNIQUE(cursada_id, profesor_id)
 * sigue valiendo, así que nunca hay un pedido Y una invitación del mismo
 * docente para la misma materia al mismo tiempo.
 *
 * ¿A quién se puede invitar?
 *   A cualquier docente registrado con la cuenta activa, trabaje o no en la
 *   institución. Se lo elige en el autocompletado de "Invitar docente"
 *   (GET /institucion/docentes/buscar), que manda su profesorId. Por
 *   compatibilidad (por ejemplo, la app móvil) también se acepta el DNI exacto.
 *
 * Reglas:
 *   - La materia tiene que estar libre (sin titular).
 *   - Una sola invitación pendiente por materia: si la escuela quiere invitar a
 *     otro, primero cancela la anterior. Así nunca hay dos docentes con una
 *     invitación "válida" a la misma materia.
 */

import { prisma } from "../../config/prisma.js";
import { avisarADocente } from "../notificaciones/avisar.js";
import { ErrorDeInstitucion } from "./institucion.service.js";

const nombreCompleto = (p) => `${p.nombre} ${p.apellido}`;

/** Busca al docente invitado según cómo lo eligió la institución. */
async function docenteInvitado({ profesorId, dni }) {
  if (profesorId) {
    // Elegido en el autocompletado: cualquier docente con la cuenta activa.
    // (Si trabaja en otra institución, al aceptar queda vinculado también a esta.)
    const profesor = await prisma.profesores.findFirst({
      where: { id: profesorId, usuarios: { activo: true } },
      select: { id: true, nombre: true, apellido: true },
    });
    if (!profesor) {
      throw new ErrorDeInstitucion("Ese docente no existe o su cuenta está inactiva", { campo: "profesorId", status: 404 });
    }
    return profesor;
  }

  // Por DNI: cualquier docente registrado con la cuenta activa.
  const profesor = await prisma.profesores.findFirst({
    where: { dni, usuarios: { activo: true } },
    select: { id: true, nombre: true, apellido: true },
  });
  if (!profesor) {
    throw new ErrorDeInstitucion(
      "No hay ningún docente registrado con ese DNI. Pasale el link de la materia para que se registre.",
      { campo: "dni", status: 404 }
    );
  }
  return profesor;
}

/** POST /institucion/invitaciones  { cursadaId, profesorId } o { cursadaId, dni } */
export async function invitarDocente(institucionId, { cursadaId, profesorId, dni }) {
  const cursada = await prisma.cursadas.findFirst({
    where: { id: cursadaId, institucion_id: institucionId },
    select: {
      id: true,
      profesor_id: true,
      // ¿Ya hay una invitación esperando respuesta en esta materia?
      solicitudes_cursada: {
        where: { origen: "institucion", estado: "pendiente" },
        select: { profesores: { select: { nombre: true, apellido: true } } },
      },
    },
  });
  if (!cursada) throw new ErrorDeInstitucion("La materia no existe", { status: 404 });
  if (cursada.profesor_id !== null) throw new ErrorDeInstitucion("Esta materia ya tiene un docente asignado");
  if (cursada.solicitudes_cursada.length > 0) {
    const invitado = nombreCompleto(cursada.solicitudes_cursada[0].profesores);
    throw new ErrorDeInstitucion(`Ya invitaste a ${invitado} a esta materia. Cancelá esa invitación para invitar a otra persona.`);
  }

  const profesor = await docenteInvitado({ profesorId, dni });

  // ¿Hay una fila previa de este docente para esta materia?
  const anterior = await prisma.solicitudes_cursada.findUnique({
    where: { cursada_id_profesor_id_tipo: { cursada_id: cursada.id, profesor_id: profesor.id, tipo: "titular" } },
    select: { estado: true, origen: true },
  });
  if (anterior?.estado === "pendiente" && anterior.origen === "docente") {
    // Él ya la pidió: no hace falta invitarlo, alcanza con aceptar su pedido.
    throw new ErrorDeInstitucion(
      `${nombreCompleto(profesor)} ya pidió esta materia: aceptalo desde Solicitudes.`,
      { campo: profesorId ? "profesorId" : "dni" }
    );
  }

  // UNIQUE(cursada_id, profesor_id, tipo): una fila por par y tipo (una
  // invitación es siempre para titular). Si había una vieja
  // (rechazada, o aceptada de cuando dictaba la materia antes), se reutiliza.
  await prisma.solicitudes_cursada.upsert({
    where: { cursada_id_profesor_id_tipo: { cursada_id: cursada.id, profesor_id: profesor.id, tipo: "titular" } },
    create: { cursada_id: cursada.id, profesor_id: profesor.id, origen: "institucion", tipo: "titular" },
    update: {
      origen: "institucion",
      estado: "pendiente",
      mensaje: null,
      fecha_solicitud: new Date(),
      fecha_respuesta: null,
      respondida_por: null,
    },
  });

  // Aviso importante al docente: tiene que aceptar o rechazar la invitación.
  await avisarADocente({
    cursadaId: cursada.id,
    profesorId: profesor.id,
    tipo: "invitacion",
    importancia: "alta",
    titulo: ({ materia }) => `Te invitaron a dar ${materia}`,
    mensaje: "Aceptá o rechazá la invitación desde tu Inicio.",
    enlace: "/docente",
  });

  return { docente: nombreCompleto(profesor) };
}

/**
 * DELETE /institucion/invitaciones/:id
 * Cancela una invitación pendiente o descarta una que el docente rechazó.
 * Se BORRA la fila (no se marca): para el docente es como si nunca hubiera
 * existido, y la materia vuelve a poder invitarse.
 */
export async function cancelarInvitacion(institucionId, solicitudId) {
  const { count } = await prisma.solicitudes_cursada.deleteMany({
    where: {
      id: solicitudId,
      origen: "institucion",
      estado: { in: ["pendiente", "rechazada"] },
      cursadas: { institucion_id: institucionId },
    },
  });
  if (count === 0) throw new ErrorDeInstitucion("La invitación no existe o ya fue aceptada", { status: 404 });
}
