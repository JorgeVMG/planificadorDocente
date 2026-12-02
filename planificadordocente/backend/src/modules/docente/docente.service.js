/**
 * SERVICIO DEL DOCENTE: invitaciones, solicitudes y sus materias
 * -----------------------------------------------------------------------------
 * Tres caminos para que un docente quede a cargo de una materia:
 *
 *   A) Link + aprobación
 *      1. La institución comparte el link /unirse/<codigo> de una materia.
 *      2. El docente lo abre: verInvitacion() le muestra qué materia es.
 *      3. Pide acceso: solicitarCursada() crea una fila en solicitudes_cursada.
 *      4. La institución acepta o rechaza (ver institucion/solicitudes.service.js).
 *
 *   B) "Mis aulas → Explorar instituciones" (sin link)
 *      El docente busca la institución (buscarInstituciones), ve sus cursos y
 *      materias libres (cursosDeInstitucion) y se postula a una
 *      (solicitarCursadaPorId). Desde ahí sigue igual que A.4.
 *
 *   C) Invitación de la institución
 *      La institución lo elige desde Cursos (origen = "institucion") y él
 *      confirma o rechaza: listarPropuestas / aceptarPropuesta / rechazarPropuesta.
 *
 * Desde la migración 011 cada pedido tiene un TIPO (ver postulaciones.js):
 *   - "titular": quiere dar la materia. Si la materia tiene docente, el pedido
 *     queda "a futuro" (en espera) hasta que quede libre.
 *   - "suplente": se ofrece para cubrirla cuando el titular falte.
 * Desde "Mis postulaciones" el docente puede retirar un pedido (retirarSolicitud).
 *
 * OJO con los ids: req.usuario.id es el id de la tabla USUARIOS. Las cursadas y
 * las solicitudes apuntan a PROFESORES.id. Por eso todo empieza buscando el
 * perfil del profesor a partir del usuario.
 */

import { avisarAInstitucion } from "../notificaciones/avisar.js";
import { prisma } from "../../config/prisma.js";
import { filtroCursadasDelDocente } from "./acceso.js";
import { hoyArgentina } from "../../utils/fechas.js";
import { confirmarAsignacion } from "../institucion/solicitudes.service.js";
import { choqueAlAsignar, cuandoEsElChoque } from "../../utils/choques.js";
import { situacionTitular, situacionSuplente, filaDeTipo, cumpleFiltros } from "./postulaciones.js";

export class ErrorDeDocente extends Error {
  constructor(mensaje, { status = 409, campo = null } = {}) {
    super(mensaje);
    this.name = "ErrorDeDocente";
    this.status = status;
    this.campo = campo;
  }
}

const LINK_INVALIDO = "El link no es válido o la materia ya no existe";

// Igual que en el módulo institución: TIME llega como Date del 1/1/1970 UTC.
const dateAHora = (fecha) => fecha.toISOString().slice(11, 16);

/** Devuelve el id de PROFESORES que corresponde a este usuario. */
async function idDeProfesor(usuarioId) {
  const profesor = await prisma.profesores.findUnique({
    where: { usuario_id: usuarioId },
    select: { id: true },
  });
  // Un usuario "profesor" sin fila en profesores sería un dato roto: 403.
  if (!profesor) throw new ErrorDeDocente("Tu cuenta no tiene perfil de docente", { status: 403 });
  return profesor.id;
}

// Columnas de una cursada que se muestran al docente (invitación y "mis materias").
const SELECCION_CURSADA = {
  id: true,
  profesor_id: true,
  profesor_suplente_id: true, // para saber si puede ofrecerse como suplente
  materias: { select: { nombre: true } },
  aulas: {
    select: {
      nombre: true,
      turno: true,
      anio_lectivo: true,
      instituciones: { select: { id: true, nombre: true, direccion: true, nivel: true, estado: true } },
    },
  },
  horarios: {
    select: { id: true, dia_semana: true, hora_inicio: true, hora_fin: true },
    orderBy: [{ dia_semana: "asc" }, { hora_inicio: "asc" }],
  },
};

function aFormaCursada(fila) {
  return {
    cursadaId: fila.id,
    materia: fila.materias.nombre,
    aula: fila.aulas.nombre,
    turno: fila.aulas.turno,
    anioLectivo: fila.aulas.anio_lectivo,
    institucion: fila.aulas.instituciones.nombre,
    // Para agrupar "Mis aulas" por institución (dos escuelas pueden llamarse igual).
    institucionId: fila.aulas.instituciones.id,
    institucionDireccion: fila.aulas.instituciones.direccion ?? null,
    institucionNivel: fila.aulas.instituciones.nivel ?? null,
    horarios: fila.horarios.map((h) => ({
      id: h.id,
      dia: h.dia_semana,
      horaInicio: dateAHora(h.hora_inicio),
      horaFin: dateAHora(h.hora_fin),
    })),
  };
}

/**
 * Busca la cursada de un link. Si la institución no está aprobada, el link se
 * trata como inválido: una escuela deshabilitada no recibe docentes nuevos.
 */
async function cursadaDelCodigo(codigo) {
  const cursada = await prisma.cursadas.findUnique({
    where: { codigo_invitacion: codigo },
    select: SELECCION_CURSADA,
  });
  if (!cursada || cursada.aulas.instituciones.estado !== "aprobada") {
    throw new ErrorDeDocente(LINK_INVALIDO, { status: 404 });
  }
  return cursada;
}

/** Igual que cursadaDelCodigo, pero por id (camino B, Mis aulas → Explorar). */
async function cursadaPorId(cursadaId) {
  const cursada = await prisma.cursadas.findUnique({
    where: { id: cursadaId },
    select: SELECCION_CURSADA,
  });
  if (!cursada || cursada.aulas.instituciones.estado !== "aprobada") {
    throw new ErrorDeDocente("La materia no existe", { status: 404 });
  }
  return cursada;
}

/**
 * En qué situación está ESTE docente frente a ESTA cursada como TITULAR. Lo
 * usan /unirse y "Explorar" para decidir qué mostrar (botón, aviso, etc.).
 * La lógica vive en postulaciones.js, que tiene sus propias pruebas.
 */
const situacion = situacionTitular;

/** Su fila de ese tipo para esa cursada (o null). UNIQUE(cursada, profesor, tipo). */
function filaDelDocente(cursadaId, profesorId, tipo = "titular") {
  return prisma.solicitudes_cursada.findUnique({
    where: { cursada_id_profesor_id_tipo: { cursada_id: cursadaId, profesor_id: profesorId, tipo } },
    select: { id: true, estado: true, origen: true },
  });
}

/** GET /docente/invitaciones/:codigo */
export async function verInvitacion(usuarioId, codigo) {
  const profesorId = await idDeProfesor(usuarioId);
  const cursada = await cursadaDelCodigo(codigo);
  const solicitud = await filaDelDocente(cursada.id, profesorId);
  const estado = situacion(cursada, profesorId, solicitud);
  return {
    ...aFormaCursada(cursada),
    situacion: estado,
    // Si la institución ya lo invitó, la página puede ofrecerle aceptar ahí mismo.
    propuestaId: estado === "invitado" ? solicitud.id : null,
  };
}

/** Por qué no puede pedir la materia como TITULAR (o null si puede). */
const NO_PUEDE_TITULAR = {
  asignada: "Ya sos el docente de esta materia",
  pendiente: "Ya pediste acceso: la institución todavía no respondió",
  en_espera: "Ya estás anotado para dar esta materia cuando quede libre",
  invitado: "La institución ya te invitó a esta materia: aceptá la invitación desde tu Inicio",
};

/** Por qué no puede ofrecerse como SUPLENTE (o null si puede). */
function noPuedeSuplente(estado, cursada, profesorId) {
  if (estado === "no_aplica") {
    return cursada.profesor_id === profesorId
      ? "Sos el titular de esta materia: no podés ser tu propio suplente"
      : "Esta materia todavía no tiene titular: postulate para darla";
  }
  if (estado === "fijo") return "Ya sos el suplente fijo de esta materia";
  if (estado === "aceptado") return "La institución ya te aceptó como suplente de esta materia";
  if (estado === "pendiente") return "Ya te ofreciste como suplente: la institución todavía no respondió";
  return null;
}

/**
 * Lo común a los caminos A y B: validar y crear (o reabrir) el pedido.
 * tipo "titular" sobre una materia con docente = pedido "a futuro".
 */
async function pedirCursada(profesorId, cursada, mensaje, tipo = "titular") {
  const anterior = await filaDelDocente(cursada.id, profesorId, tipo);

  let enEspera = false;
  if (tipo === "suplente") {
    const motivo = noPuedeSuplente(situacionSuplente(cursada, profesorId, anterior), cursada, profesorId);
    if (motivo) throw new ErrorDeDocente(motivo);
  } else {
    const estado = situacion(cursada, profesorId, anterior);
    if (NO_PUEDE_TITULAR[estado]) throw new ErrorDeDocente(NO_PUEDE_TITULAR[estado]);
    enEspera = estado === "ocupada"; // la da otro docente: queda anotado a futuro
  }

  // UNIQUE(cursada_id, profesor_id, tipo): hay UNA fila por par y tipo.
  // Si antes lo rechazaron (o él rechazó una invitación), se reutiliza esa
  // fila: vuelve a "pendiente" y ahora la inició él (origen "docente").
  await prisma.solicitudes_cursada.upsert({
    where: { cursada_id_profesor_id_tipo: { cursada_id: cursada.id, profesor_id: profesorId, tipo } },
    create: { cursada_id: cursada.id, profesor_id: profesorId, origen: "docente", tipo, mensaje: mensaje ?? null },
    update: {
      origen: "docente",
      estado: "pendiente",
      mensaje: mensaje ?? null,
      fecha_solicitud: new Date(),
      fecha_respuesta: null,
      respondida_por: null,
    },
  });

  // Aviso a la institución. Pedir una materia libre es urgente (hay alumnos
  // sin docente): mail inmediato. Anotarse a futuro u ofrecerse de suplente
  // puede esperar al resumen diario.
  const titulo =
    tipo === "suplente"
      ? ({ docente, materia }) => `${docente} se ofrece como suplente de ${materia}`
      : enEspera
        ? ({ docente, materia }) => `${docente} se anotó para dar ${materia} cuando quede libre`
        : ({ docente, materia }) => `${docente} pidió entrar a ${materia}`;
  await avisarAInstitucion({
    cursadaId: cursada.id,
    profesorId,
    tipo: "solicitud",
    importancia: tipo === "titular" && !enEspera ? "alta" : "normal",
    titulo,
    mensaje: mensaje ? `Mensaje del docente: ${mensaje}` : null,
    enlace: "/institucion/solicitudes",
  });
  return { ...aFormaCursada(cursada), tipo, situacion: tipo === "suplente" ? "pendiente" : enEspera ? "en_espera" : "pendiente" };
}

/** POST /docente/invitaciones/:codigo/solicitud — camino A (link). */
export async function solicitarCursada(usuarioId, codigo, mensaje) {
  const profesorId = await idDeProfesor(usuarioId);
  return pedirCursada(profesorId, await cursadaDelCodigo(codigo), mensaje);
}

/** POST /docente/cursadas/:id/solicitud — camino B ("Mis aulas → Explorar"). */
export async function solicitarCursadaPorId(usuarioId, cursadaId, mensaje, tipo = "titular") {
  const profesorId = await idDeProfesor(usuarioId);
  return pedirCursada(profesorId, await cursadaPorId(cursadaId), mensaje, tipo);
}

/**
 * DELETE /docente/solicitudes/:id — retira un pedido propio que sigue
 * pendiente, o descarta uno rechazado de su lista. Se BORRA la fila: para la
 * institución es como si nunca lo hubiera pedido. Las invitaciones de la
 * institución (origen "institucion") no se tocan acá: se rechazan.
 */
export async function retirarSolicitud(usuarioId, solicitudId) {
  const profesorId = await idDeProfesor(usuarioId);
  const { count } = await prisma.solicitudes_cursada.deleteMany({
    where: { id: solicitudId, profesor_id: profesorId, origen: "docente", estado: { in: ["pendiente", "rechazada"] } },
  });
  if (count === 0) throw new ErrorDeDocente("El pedido no existe o ya fue respondido", { status: 404 });
}

// ---------------------------------------------------------------------------
// CAMINO B: "Mis aulas → Explorar" — buscar institución → ver cursos → postularse
// ---------------------------------------------------------------------------

/** El año lectivo actual en Argentina (el 31/12 a las 22 h todavía no es el año siguiente). */
function anioActual() {
  return Number(
    new Intl.DateTimeFormat("en-CA", { year: "numeric", timeZone: "America/Argentina/Buenos_Aires" }).format(new Date())
  );
}

/** Máximo de resultados de una búsqueda (lo que muestra el autocompletado). */
const MAXIMO_RESULTADOS = 10;

/**
 * GET /docente/instituciones[?buscar=texto&nivel=tecnico&libres=1] — instituciones habilitadas.
 *   - Sin texto: TODAS, para que el docente vea dónde puede postularse.
 *   - Con texto: las que coinciden, hasta 10 (autocompletado y búsqueda).
 *   - nivel: solo las de ese nivel (primario, secundario, tecnico, superior, universitario).
 *   - libres: solo las que tienen al menos una materia sin docente.
 * Cada una trae cuántos cursos tiene este año (o siguientes), cuántas materias
 * en total y cuántas siguen sin docente, que es lo que le interesa a quien se postula.
 */
export async function buscarInstituciones(texto, { nivel, libres = false } = {}) {
  const anio = anioActual();
  const desdeEsteAnio = { aulas: { anio_lectivo: { gte: anio } } };

  const [instituciones, totales, sinDocente] = await Promise.all([
    prisma.instituciones.findMany({
      // contains = LIKE '%texto%'. En MariaDB la intercalación por defecto no
      // distingue mayúsculas ni tildes: "epet" encuentra "EPET N° 20".
      where: {
        estado: "aprobada",
        ...(texto ? { nombre: { contains: texto } } : {}),
        ...(nivel ? { nivel } : {}),
      },
      select: {
        id: true,
        nombre: true,
        nivel: true,
        direccion: true,
        localidad: true,
        // _count con where: cuenta solo los cursos de este año lectivo en adelante.
        _count: { select: { aulas: { where: { anio_lectivo: { gte: anio } } } } },
      },
      orderBy: { nombre: "asc" },
    }),
    // Materias por institución (todas y sin docente): un GROUP BY para cada una.
    prisma.cursadas.groupBy({ by: ["institucion_id"], where: desdeEsteAnio, _count: { _all: true } }),
    prisma.cursadas.groupBy({ by: ["institucion_id"], where: { profesor_id: null, ...desdeEsteAnio }, _count: { _all: true } }),
  ]);

  const contar = (filas) => new Map(filas.map((fila) => [fila.institucion_id, fila._count._all]));
  const materiasPorInstitucion = contar(totales);
  const libresPorInstitucion = contar(sinDocente);

  const resultado = instituciones
    .map((i) => ({
      id: i.id,
      nombre: i.nombre,
      nivel: i.nivel,
      direccion: i.direccion,
      localidad: i.localidad ?? null,
      cursos: i._count.aulas,
      materias: materiasPorInstitucion.get(i.id) ?? 0,
      materiasLibres: libresPorInstitucion.get(i.id) ?? 0,
    }))
    // "Solo con materias libres" se filtra acá, después de contar.
    .filter((i) => cumpleFiltros(i, { libres }));
  return texto ? resultado.slice(0, MAXIMO_RESULTADOS) : resultado;
}

/**
 * GET /docente/instituciones/:id/cursos
 * Los cursos del año lectivo actual (y siguientes) con sus materias, y para
 * cada materia la situación de ESTE docente (disponible, pendiente, ocupada...).
 */
export async function cursosDeInstitucion(usuarioId, institucionId) {
  const profesorId = await idDeProfesor(usuarioId);
  const institucion = await prisma.instituciones.findFirst({
    where: { id: institucionId, estado: "aprobada" },
    select: { id: true, nombre: true, nivel: true, direccion: true, localidad: true },
  });
  if (!institucion) throw new ErrorDeDocente("La institución no existe", { status: 404 });

  const aulas = await prisma.aulas.findMany({
    where: { institucion_id: institucionId, anio_lectivo: { gte: anioActual() } },
    orderBy: [{ anio_lectivo: "asc" }, { nombre: "asc" }, { turno: "asc" }],
    select: {
      id: true,
      nombre: true,
      turno: true,
      nivel: true,
      anio_lectivo: true,
      cursadas: {
        orderBy: { materias: { nombre: "asc" } },
        select: {
          id: true,
          profesor_id: true, // solo para calcular la situación: no se manda quién es
          profesor_suplente_id: true,
          materias: { select: { nombre: true } },
          horarios: {
            select: { id: true, dia_semana: true, hora_inicio: true, hora_fin: true },
            orderBy: [{ dia_semana: "asc" }, { hora_inicio: "asc" }],
          },
          // Solo SUS filas (a lo sumo una por tipo, por el UNIQUE).
          solicitudes_cursada: {
            where: { profesor_id: profesorId },
            select: { id: true, estado: true, origen: true, tipo: true },
          },
        },
      },
    },
  });

  return {
    institucion,
    cursos: aulas.map((a) => ({
      id: a.id,
      nombre: a.nombre,
      turno: a.turno,
      nivel: a.nivel,
      anioLectivo: a.anio_lectivo,
      materias: a.cursadas.map((c) => {
        const fila = filaDeTipo(c.solicitudes_cursada, "titular");
        const filaSuplente = filaDeTipo(c.solicitudes_cursada, "suplente");
        const estado = situacion(c, profesorId, fila);
        const estadoSuplente = situacionSuplente(c, profesorId, filaSuplente);
        return {
          cursadaId: c.id,
          materia: c.materias.nombre,
          horarios: c.horarios.map((h) => ({
            id: h.id,
            dia: h.dia_semana,
            horaInicio: dateAHora(h.hora_inicio),
            horaFin: dateAHora(h.hora_fin),
          })),
          situacion: estado,
          propuestaId: estado === "invitado" ? fila.id : null,
          situacionSuplente: estadoSuplente,
          // Para "Retirar" sin salir de la lista: sus pedidos que siguen esperando.
          pedidoId: ["pendiente", "en_espera"].includes(estado) ? fila.id : null,
          pedidoSuplenteId: estadoSuplente === "pendiente" ? filaSuplente.id : null,
        };
      }),
    })),
  };
}

// ---------------------------------------------------------------------------
// CAMINO C: invitaciones que le hizo una institución
// (en la API se llaman "propuestas" para no confundirlas con el link
//  /invitaciones/:codigo, que es otra cosa)
// ---------------------------------------------------------------------------

/** GET /docente/propuestas — invitaciones esperando su respuesta. */
export async function listarPropuestas(usuarioId) {
  const profesorId = await idDeProfesor(usuarioId);
  const filas = await prisma.solicitudes_cursada.findMany({
    where: {
      profesor_id: profesorId,
      origen: "institucion",
      estado: "pendiente",
      // Si la escuela fue deshabilitada mientras tanto, la invitación no se muestra.
      cursadas: { aulas: { instituciones: { estado: "aprobada" } } },
    },
    select: { id: true, fecha_solicitud: true, cursadas: { select: SELECCION_CURSADA } },
    orderBy: { fecha_solicitud: "asc" },
  });
  return filas.map((s) => ({ id: s.id, fecha: s.fecha_solicitud, ...aFormaCursada(s.cursadas) }));
}

/** Trae la invitación SOLO si es para este docente y la inició la institución. */
async function propuestaPendiente(cliente, profesorId, solicitudId) {
  const solicitud = await cliente.solicitudes_cursada.findFirst({
    where: { id: solicitudId, profesor_id: profesorId, origen: "institucion" },
    select: {
      id: true,
      estado: true,
      cursada_id: true,
      profesor_id: true,
      cursadas: { select: { institucion_id: true, aulas: { select: { instituciones: { select: { estado: true } } } } } },
    },
  });
  if (!solicitud || solicitud.cursadas.aulas.instituciones.estado !== "aprobada") {
    throw new ErrorDeDocente("La invitación no existe", { status: 404 });
  }
  if (solicitud.estado !== "pendiente") throw new ErrorDeDocente("Esta invitación ya fue respondida");
  return solicitud;
}

/** POST /docente/propuestas/:id/aceptar — queda como titular de la materia. */
export async function aceptarPropuesta(usuarioId, solicitudId) {
  const profesorId = await idDeProfesor(usuarioId);
  let cursadaId = null;
  const resultado = await prisma.$transaction(async (tx) => {
    const solicitud = await propuestaPendiente(tx, profesorId, solicitudId);
    cursadaId = solicitud.cursada_id;

    // Los horarios de la materia no pueden pisarse con otra clase suya. (Acá sí
    // se nombra la otra materia y la escuela: son datos del propio docente.)
    const ocupado = await choqueAlAsignar(tx, { cursadaId: solicitud.cursada_id, profesorId });
    if (ocupado) {
      throw new ErrorDeDocente(
        `No podés aceptar todavía: el horario de esta materia se superpone con ${ocupado.materia} en ${ocupado.curso} ` +
          `(${ocupado.institucion}), que das ${cuandoEsElChoque(ocupado)}. Pedile a la institución que cambie el horario.`
      );
    }

    // Los mismos 4 pasos que cuando la institución acepta un pedido.
    const resultado = await confirmarAsignacion(tx, {
      institucionId: solicitud.cursadas.institucion_id,
      solicitud,
      usuarioId, // queda registrado que respondió el docente
    });
    if (!resultado) throw new ErrorDeDocente("Esta materia ya tiene un docente asignado");
    return resultado;
  });

  // Recién con la asignación confirmada (fuera de la transacción).
  await avisarAInstitucion({
    cursadaId,
    profesorId,
    actorId: usuarioId,
    tipo: "invitacion",
    importancia: "alta",
    titulo: ({ docente, materia }) => `${docente} aceptó la invitación a ${materia}`,
    enlace: "/institucion/solicitudes",
  });
  return resultado;
}

/** POST /docente/propuestas/:id/rechazar */
export async function rechazarPropuesta(usuarioId, solicitudId) {
  const profesorId = await idDeProfesor(usuarioId);
  const solicitud = await propuestaPendiente(prisma, profesorId, solicitudId);

  // Misma protección que en solicitudes.service: solo si SIGUE pendiente.
  const { count } = await prisma.solicitudes_cursada.updateMany({
    where: { id: solicitud.id, estado: "pendiente" },
    data: { estado: "rechazada", fecha_respuesta: new Date(), respondida_por: usuarioId },
  });
  if (count === 0) throw new ErrorDeDocente("Esta invitación ya fue respondida");

  await avisarAInstitucion({
    cursadaId: solicitud.cursada_id,
    profesorId,
    actorId: usuarioId,
    tipo: "invitacion",
    importancia: "alta",
    titulo: ({ docente, materia }) => `${docente} rechazó la invitación a ${materia}`,
    enlace: "/institucion/solicitudes",
  });
}

/**
 * GET /docente/cursadas — las materias que el docente dicta como titular y las
 * que CUBRE HOY como suplente de una licencia (cubre: true; desaparecen solas
 * cuando termina la licencia).
 */
export async function listarMisCursadas(usuarioId, hoy = hoyArgentina()) {
  const profesorId = await idDeProfesor(usuarioId);
  const [, , deLicencia] = filtroCursadasDelDocente(profesorId, hoy).OR;
  const filas = await prisma.cursadas.findMany({
    where: { OR: [{ profesor_id: profesorId }, deLicencia] },
    select: SELECCION_CURSADA,
    orderBy: [{ aulas: { anio_lectivo: "desc" } }, { aulas: { nombre: "asc" } }],
  });
  return filas.map((fila) => ({ ...aFormaCursada(fila), cubre: fila.profesor_id !== profesorId }));
}

/**
 * GET /docente/solicitudes — "Mis postulaciones": sus pedidos (titular o
 * suplente) que esperan respuesta o fueron rechazados, y los ofrecimientos de
 * suplente que la institución aceptó. Cada uno trae su `situacion`, calculada
 * igual que en Explorar (pendiente, en_espera, rechazada, aceptado, fijo...).
 */
export async function listarMisSolicitudes(usuarioId) {
  const profesorId = await idDeProfesor(usuarioId);
  const filas = await prisma.solicitudes_cursada.findMany({
    // Solo SUS pedidos: las invitaciones de las instituciones van por /propuestas.
    where: {
      profesor_id: profesorId,
      origen: "docente",
      OR: [{ estado: { in: ["pendiente", "rechazada"] } }, { tipo: "suplente", estado: "aceptada" }],
    },
    select: {
      id: true,
      estado: true,
      origen: true,
      tipo: true,
      mensaje: true,
      fecha_solicitud: true,
      fecha_respuesta: true,
      cursadas: { select: SELECCION_CURSADA },
    },
    orderBy: { fecha_solicitud: "desc" },
  });
  return filas.map((s) => ({
    id: s.id,
    estado: s.estado,
    tipo: s.tipo,
    situacion: s.tipo === "suplente" ? situacionSuplente(s.cursadas, profesorId, s) : situacion(s.cursadas, profesorId, s),
    mensaje: s.mensaje,
    fecha: s.fecha_solicitud,
    fechaRespuesta: s.fecha_respuesta,
    ...aFormaCursada(s.cursadas),
  }));
}

/**
 * GET /docente/horarios?dia=lunes — aporte de Jorge.
 * Lista plana de los bloques horarios del docente (titular o suplente),
 * ordenada por día y hora. Con ?dia= filtra un solo día. Pensado para la app
 * móvil ("¿qué clases tengo hoy?").
 */
export async function listarHorariosDocente(usuarioId, dia = undefined) {
  const profesor = await prisma.profesores.findUnique({
    where: {
      usuario_id: usuarioId,
    },
    select: {
      id: true,
      nombre: true,
      apellido: true,
    },
  });

  if (!profesor) {
    throw new ErrorDeDocente(
      "No se encontró el perfil de docente asociado a tu cuenta",
      { status: 404 }
    );
  }
  const cursadas = await prisma.cursadas.findMany({
    where: {
      ...filtroCursadasDelDocente(profesor.id),

      ...(dia
        ? {
            horarios: {
              some: {
                dia_semana: dia,
              },
            },
          }
        : {}),
    },

    select: {
      id: true,
      profesor_id: true,
      profesor_suplente_id: true,

      materias: {
        select: {
          nombre: true,
        },
      },

      aulas: {
        select: {
          id: true,
          nombre: true,
          turno: true,
          anio_lectivo: true,

          instituciones: {
            select: {
              id: true,
              nombre: true,
            },
          },
        },
      },

      horarios: {
        where: dia
          ? {
              dia_semana: dia,
            }
          : undefined,

        select: {
          id: true,
          dia_semana: true,
          hora_inicio: true,
          hora_fin: true,
        },

        orderBy: [
          {
            dia_semana: "asc",
          },
          {
            hora_inicio: "asc",
          },
        ],
      },
    },
  });
  const horarios = [];

  for (const cursada of cursadas) {
    const tipoDocente =
      cursada.profesor_id === profesor.id
        ? "titular"
        : "suplente";

    for (const horario of cursada.horarios) {
      horarios.push({
        id: horario.id,
        dia: horario.dia_semana,
        horaInicio: dateAHora(horario.hora_inicio),
        horaFin: dateAHora(horario.hora_fin),
        materia: cursada.materias.nombre,
        aula: cursada.aulas.nombre,
        turno: cursada.aulas.turno,
        anioLectivo: cursada.aulas.anio_lectivo,
        institucion: {
          id: cursada.aulas.instituciones.id,
          nombre: cursada.aulas.instituciones.nombre,
        },
        tipoDocente,
      });
    }
  }
  const ordenDias = {
    lunes: 1,
    martes: 2,
    miercoles: 3,
    jueves: 4,
    viernes: 5,
    sabado: 6,
  };

  horarios.sort((a, b) => {
    const diferenciaDia = ordenDias[a.dia] - ordenDias[b.dia];

    if (diferenciaDia !== 0) {
      return diferenciaDia;
    }

    return a.horaInicio.localeCompare(b.horaInicio);
  });

  return {
    profesor: {
      id: profesor.id,
      nombre: `${profesor.nombre} ${profesor.apellido}`,
    },
    horarios,
  };
}
