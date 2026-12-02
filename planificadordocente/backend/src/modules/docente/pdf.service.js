/**
 * SERVICIO: PDF DE UN EXAMEN O TRABAJO PRÁCTICO (listo para imprimir)
 * -----------------------------------------------------------------------------
 * GET /docente/evaluaciones/:id/pdf. Una hoja A4 con:
 *   - encabezado: institución, materia, curso, ciclo lectivo y docente;
 *   - tipo y título, fecha (si tiene) y renglones para nombre, curso y nota;
 *   - la consigna, con cada ejercicio separado;
 *   - "Página 1 de 2" al pie.
 * Se arma con pdfkit (npm install pdfkit@0.20.2 en backend). Se importa recién
 * cuando se pide un PDF: si falta instalarlo, el resto de la API anda igual y
 * este pedido avisa qué hacer.
 *
 * Tipografía: se usa Helvetica, que viene con cualquier lector de PDF y no
 * hace falta incluir un archivo de fuente. Cubre todo el castellano (á, ñ, ¿, °,
 * ², ½, ×, ÷...), pero no algunos símbolos matemáticos: esos se escriben con
 * palabras o signos equivalentes (ver REEMPLAZOS) para que nunca salga basura.
 */

import { prisma } from "../../config/prisma.js";
import { obtenerActividad, ErrorDeActividad } from "./actividades.service.js";
import { fechaATexto } from "../../utils/fechas.js";
import { textoParaPdf } from "../../utils/pdf.js"; // compartido con documentos.pdf.js

const NOMBRE_TIPO = { examen: "Examen", trabajo_practico: "Trabajo práctico" };
const TINTA = "#12344d";
const GRIS = "#555555";

const fechaLarga = (texto) => {
  const [anio, mes, dia] = texto.split("-");
  return `${dia}/${mes}/${anio}`;
};

/** Nombre de archivo: "Examen - Prueba de fracciones - 3° B.pdf" sin caracteres problemáticos. */
function nombreDeArchivo(actividad, aula) {
  return `${NOMBRE_TIPO[actividad.tipo]} - ${actividad.titulo} - ${aula}`.replace(/[\\/:*?"<>|]+/g, "-").slice(0, 120) + ".pdf";
}

/** → { buffer, nombreArchivo } */
export async function generarPdf(usuarioId, actividadId) {
  const actividad = await obtenerActividad(usuarioId, actividadId); // comprueba que sea de una materia suya
  if (!NOMBRE_TIPO[actividad.tipo]) {
    throw new ErrorDeActividad("Solo se puede descargar en PDF un examen o un trabajo práctico.", 400);
  }
  const consigna = (actividad.contenido || actividad.descripcion || "").trim();
  if (!consigna) throw new ErrorDeActividad("Este examen o TP no tiene consigna todavía: cargala antes de descargar el PDF.", 400);

  const [cursada, profesor] = await Promise.all([
    prisma.cursadas.findUnique({
      where: { id: Number(actividad.cursadaId) },
      select: {
        materias: { select: { nombre: true } },
        aulas: { select: { nombre: true, anio_lectivo: true, instituciones: { select: { nombre: true } } } },
      },
    }),
    prisma.profesores.findUnique({ where: { usuario_id: usuarioId }, select: { nombre: true, apellido: true } }),
  ]);

  const { default: PDFDocument } = await import("pdfkit").catch(() => {
    throw new ErrorDeActividad("Falta instalar la librería de PDF en el servidor: en la carpeta backend, npm install pdfkit@0.20.2", 503);
  });

  const titulo = `${NOMBRE_TIPO[actividad.tipo]}: ${actividad.titulo}`;
  const documento = new PDFDocument({
    size: "A4",
    margins: { top: 56, bottom: 64, left: 60, right: 60 },
    bufferPages: true, // para poner "Página X de Y" al final
    info: { Title: textoParaPdf(titulo), Author: textoParaPdf(profesor ? `${profesor.nombre} ${profesor.apellido}` : ""), Creator: "Mi Agenda Docente" },
  });
  const partes = [];
  documento.on("data", (parte) => partes.push(parte));
  const terminado = new Promise((resolver, rechazar) => {
    documento.on("end", resolver);
    documento.on("error", rechazar);
  });

  const ancho = documento.page.width - documento.page.margins.left - documento.page.margins.right;
  const izquierda = documento.page.margins.left;
  const linea = () => {
    const y = documento.y + 4;
    documento.moveTo(izquierda, y).lineTo(izquierda + ancho, y).lineWidth(0.6).strokeColor("#b8c4ce").stroke();
    documento.y = y + 10;
  };

  // --- Encabezado ---
  documento.fillColor(TINTA).font("Helvetica-Bold").fontSize(12).text(textoParaPdf(cursada.aulas.instituciones.nombre), { width: ancho });
  documento.fillColor(GRIS).font("Helvetica").fontSize(10)
    .text(textoParaPdf(`${cursada.materias.nombre} · ${cursada.aulas.nombre} · Ciclo lectivo ${cursada.aulas.anio_lectivo}`), { width: ancho });
  if (profesor) documento.text(textoParaPdf(`Docente: ${profesor.nombre} ${profesor.apellido}`), { width: ancho });
  linea();

  documento.fillColor(TINTA).font("Helvetica-Bold").fontSize(16).text(textoParaPdf(titulo), { width: ancho });
  if (actividad.fecha) {
    const etiqueta = actividad.tipo === "examen" ? "Fecha" : "Fecha de entrega";
    documento.moveDown(0.2).fillColor(GRIS).font("Helvetica").fontSize(10)
      .text(`${etiqueta}: ${fechaLarga(fechaATexto(new Date(actividad.fecha)))}`);
  }

  // Renglones para el alumno.
  documento.moveDown(0.8).fillColor("#000000").font("Helvetica").fontSize(10.5)
    .text("Nombre y apellido: _____________________________    Curso: ________    Nota: ______", { width: ancho });
  linea();

  // --- Consigna: cada ejercicio ("1)", "2.") con un poco de aire antes ---
  documento.fillColor("#000000").font("Helvetica").fontSize(11.5);
  for (const renglon of textoParaPdf(consigna).split("\n")) {
    if (/^\s*\d{1,2}\s*[).:-]/.test(renglon)) documento.moveDown(0.8);
    if (renglon.trim() === "") {
      documento.moveDown(0.4);
      continue;
    }
    const total = /^Total:/.test(renglon);
    documento.font(total ? "Helvetica-Bold" : "Helvetica").text(renglon, { width: ancho, lineGap: 2.5 });
  }

  // --- Pie: "Página X de Y" ---
  const paginas = documento.bufferedPageRange();
  for (let i = 0; i < paginas.count; i++) {
    documento.switchToPage(paginas.start + i);
    const margenAbajo = documento.page.margins.bottom;
    documento.page.margins.bottom = 0; // escribir dentro del margen sin que pdfkit agregue otra página
    documento.fillColor(GRIS).font("Helvetica").fontSize(8.5)
      .text(`Página ${i + 1} de ${paginas.count}`, izquierda, documento.page.height - 40, { width: ancho, align: "center" });
    documento.page.margins.bottom = margenAbajo;
  }

  documento.end();
  await terminado;
  return { buffer: Buffer.concat(partes), nombreArchivo: nombreDeArchivo(actividad, cursada.aulas.nombre) };
}
