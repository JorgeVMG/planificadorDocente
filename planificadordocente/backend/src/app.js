import express from "express";
import cors from "cors";
import { prisma } from "./config/prisma.js";
import authRouter from "./modules/auth/auth.routes.js";
import plataformaRouter from "./modules/plataforma/plataforma.routes.js";
import institucionRouter from "./modules/institucion/institucion.routes.js";
import solicitudesRouter from "./modules/institucion/solicitudes.routes.js";
import docenteRouter from "./modules/docente/docente.routes.js";
import docentesRouter from "./modules/institucion/docentes.routes.js";
import perfilRouter from "./modules/docente/perfil.routes.js";
import invitacionesRouter from "./modules/institucion/invitaciones.routes.js";
import calendarioInstitucionRouter from "./modules/institucion/calendario.routes.js";
import cursadaRouter from "./modules/docente/cursada.routes.js";
import adjuntosRouter from "./modules/docente/adjuntos.routes.js";
import actividadesRouter from "./modules/docente/actividades.routes.js";
import planillaRouter from "./modules/docente/planilla.routes.js";
import planificacionRouter from "./modules/docente/planificacion.routes.js";
import agendaRouter from "./modules/docente/agenda.routes.js";
import variantesRouter from "./modules/docente/variantes.routes.js";
import evaluacionesRouter from "./modules/docente/evaluaciones.routes.js";
import asistenteRouter from "./modules/docente/asistente.routes.js";
import documentosRouter from "./modules/docente/documentos.routes.js";
import coincidenciasRouter from "./modules/docente/coincidencias.routes.js";
import notificacionesRouter from "./modules/docente/notificaciones.routes.js";
import notificacionesGeneralRouter from "./modules/notificaciones/notificaciones.routes.js";
import muralPublicoRouter from "./modules/publico/mural.routes.js";
import licenciasDocenteRouter from "./modules/licencias/licencias.docente.routes.js";
import licenciasInstitucionRouter from "./modules/licencias/licencias.institucion.routes.js";
import avisosRouter from "./modules/avisos/avisos.routes.js";
BigInt.prototype.toJSON = function () {
  return this.toString();
};

const app = express();

// CORS: permite que un navegador en otra dirección (la app de Expo en modo
// web, por ejemplo) le pegue a esta API. Sin esto el navegador bloquea las
// respuestas.
// En desarrollo queda abierto a cualquiera. En producción hay que poner en el
// .env CORS_ORIGENES con los sitios propios, separados por coma:
//   CORS_ORIGENES="https://miagenda.com.ar,https://app.miagenda.com.ar"
const origenesPermitidos = (process.env.CORS_ORIGENES ?? "")
  .split(",")
  .map((origen) => origen.trim().replace(/\/+$/, ""))
  .filter(Boolean);
app.use(cors(origenesPermitidos.length > 0 ? { origin: origenesPermitidos } : undefined));
app.use(express.json());

app.get("/api/v1/salud", (req, res) => {
  res.json({
    ok: true,
    servicio: "planificador-docente-api",
    hora: new Date().toISOString(),
  });
});

app.get("/api/v1/salud/db", async (req, res, next) => {
  try {
    const [usuarios, instituciones, materias, feriados] = await Promise.all([
      prisma.usuarios.count(),
      prisma.instituciones.count(),
      prisma.materias.count(),
      prisma.eventos.count({ where: { ambito: "nacional", tipo: "feriado" } }),
    ]);

    res.json({ ok: true, conteos: { usuarios, instituciones, materias, feriados } });
  } catch (error) {
    // next(error) delega al middleware de errores. Nunca hay que responder el
    // error crudo al cliente: puede filtrar la estructura de la base.
    next(error);
  }
});

/**
 * MÓDULOS DE LA API
 * Cada módulo exporta un Router con sus propias rutas; acá solo decidimos en
 * qué prefijo se monta. "/login" dentro del router termina siendo
 * "/api/v1/auth/login" hacia afuera.
 */
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/plataforma", plataformaRouter); // solo superadmin (los guards están en el router)
app.use("/api/v1/institucion/solicitudes", solicitudesRouter);
app.use("/api/v1/institucion/docentes", docentesRouter);
app.use("/api/v1/institucion/invitaciones", invitacionesRouter);
app.use("/api/v1/institucion/licencias", licenciasInstitucionRouter); // licencias de sus docentes: suplentes, suspensiones y justificación
app.use("/api/v1/institucion/calendario", calendarioInstitucionRouter); // calendario de la escuela: eventos propios + lo que cargan los docentes
app.use("/api/v1/institucion", institucionRouter); // solo instituciones habilitadas
app.use("/api/v1/docente", coincidenciasRouter); // aviso de exámenes el mismo día en el curso (sugerencia de fechas)
app.use("/api/v1/docente", documentosRouter); // PDF de planilla, planificación y datos personales (requisito 100%)
app.use("/api/v1/docente/perfil", perfilRouter);
app.use("/api/v1/notificaciones", notificacionesGeneralRouter); // campanita en vivo (SSE), bandeja y preferencias: docente e institución
app.use("/api/v1/docente/notificaciones", notificacionesRouter); // del docente: la usa la app móvil (requisito 75%)
app.use("/api/v1/docente/licencias", licenciasDocenteRouter); // licencias del docente (reemplazan a "ausencias", requisito 50%)
app.use("/api/v1/docente/cursadas", planillaRouter); // alumnos, asistencia, notas y planilla completa de una materia (requisito 50%)
app.use("/api/v1/docente/cursadas", planificacionRouter); // encabezado de la planificación anual (requisito 50%)
app.use("/api/v1/docente", adjuntosRouter);
app.use("/api/v1/docente", docenteRouter); // solo cuentas de tipo profesor
app.use("/api/v1/docente/cursadas", cursadaRouter);
app.use("/api/v1/docente", actividadesRouter);
app.use("/api/v1/docente", agendaRouter); // agenda: eventos personales, exámenes y ausencias por semana (requisito 25%)
app.use("/api/v1/docente", variantesRouter); // asistente de IA: variar y revisar exámenes y TP (requisito 75%)
app.use("/api/v1/docente", evaluacionesRouter); // sección "Exámenes y TP": todos los exámenes y TP del docente, y su PDF
app.use("/api/v1/docente", asistenteRouter); // chat del asistente de IA: crear exámenes y TP con control del docente
app.use("/api/v1/publico", muralPublicoRouter); // SIN login: búsqueda y mural público del curso (requisito 75%)
app.use("/api/v1/avisos", avisosRouter); // avisos y mural del curso: institución y docente (requisito 50%)
/**
 * RUTA NO ENCONTRADA (404)
 * Si ninguna ruta anterior respondió, llegamos acá. Sin esto, Express devuelve
 * una página HTML, y el frontend espera siempre JSON.
 */
app.use((req, res) => {
  res
    .status(404)
    .json({ ok: false, error: `No existe la ruta ${req.method} ${req.originalUrl}` });
});

/**
 * MANEJADOR DE ERRORES
 * Express reconoce que es el manejador de errores por sus CUATRO parámetros
 * (err, req, res, next). Si se le saca uno, deja de funcionar como tal.
 * Va siempre al final, después de todas las rutas.
 *
 * Más adelante esto se muda a src/middlewares/errores.js.
 */
app.use((err, req, res, next) => {
  // express.json() lanza este error cuando el body no es un JSON válido
  // (por ejemplo, falta una llave). Es culpa del cliente: 400, no 500.
  if (err.type === "entity.parse.failed") {
    return res
      .status(400)
      .json({ ok: false, error: "El cuerpo de la petición no es un JSON válido" });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({
      ok: false,
      error: "El archivo supera el límite permitido de 10 MB",
    });
  }
  console.error("[error]", err);
  res.status(500).json({ ok: false, error: "Error interno del servidor" });
});

export default app;