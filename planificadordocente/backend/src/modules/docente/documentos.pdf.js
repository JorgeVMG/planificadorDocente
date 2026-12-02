/**
 * LOS TRES DOCUMENTOS DEL DOCENTE EN PDF (requisito "generar documentación")
 * -----------------------------------------------------------------------------
 * "El profesor puede exportar a PDF sus planillas, su planificación y sus
 *  datos personales."
 *
 *   pdfPlanilla()         planilla de la materia: una fila por alumno con su
 *                         asistencia (P, A, T, J y %), la nota de cada
 *                         evaluación y el promedio. Hoja apaisada.
 *   pdfPlanificacion()    planificación anual: fundamentación, objetivos,
 *                         criterios, bibliografía y el cronograma de temas,
 *                         exámenes y TP con su fecha y su duración en clases.
 *   pdfDatosPersonales()  datos personales del docente y las materias a cargo.
 *
 * Acá solo se DIBUJA: cada función recibe los datos ya listos y devuelve el
 * Buffer del PDF. Quién puede pedir cada documento y de dónde salen los datos
 * está en documentos.service.js.
 *
 * Privacidad: la planilla NO incluye las anotaciones del docente sobre los
 * alumnos (son privadas y una planilla impresa circula).
 */

import { abrirDocumento, textoParaPdf, fechaLarga, recortar, TINTA, GRIS, RENGLON } from "../../utils/pdf.js";

const NOMBRE_TURNO = { manana: "Turno mañana", tarde: "Turno tarde", noche: "Turno noche" };
const NOMBRE_TIPO = { tema: "Tema", examen: "Examen", trabajo_practico: "Trabajo práctico" };
const FONDO_CABECERA = "#e8eef3";
const FONDO_PAR = "#f6f8fa";

/** 7.5 → "7,5" · 8 → "8" · null → "—" */
const numero = (valor) => (valor === null || valor === undefined ? "—" : String(valor).replace(".", ","));

/** "Matemática · 3° B · Turno mañana · Ciclo lectivo 2026" */
const renglonDeCursada = (c) =>
  [c.materia, c.aula, NOMBRE_TURNO[c.turno], c.anioLectivo ? `Ciclo lectivo ${c.anioLectivo}` : null].filter(Boolean).join(" · ");

/** Encabezado común: institución, materia y curso, docente y el título del documento. */
function encabezado(hoja, { institucion, renglon, docente, titulo }) {
  const { documento, ancho, linea } = hoja;
  if (institucion) documento.fillColor(TINTA).font("Helvetica-Bold").fontSize(12).text(textoParaPdf(institucion), { width: ancho });
  documento.fillColor(GRIS).font("Helvetica").fontSize(10);
  if (renglon) documento.text(textoParaPdf(renglon), { width: ancho });
  if (docente) documento.text(textoParaPdf(`Docente: ${docente}`), { width: ancho });
  linea();
  documento.fillColor(TINTA).font("Helvetica-Bold").fontSize(16).text(textoParaPdf(titulo), { width: ancho });
  documento.moveDown(0.6);
}

/**
 * Dibuja una tabla que sigue en la hoja siguiente si no entra (repitiendo la
 * cabecera).
 *   columnas  [{ titulo, subtitulo?, ancho, alinear? }]
 *   filas     [[texto, texto, ...]]  (una celda por columna)
 *   envolver  índices de las columnas cuyo texto puede ocupar varios renglones
 *             (las demás se recortan con "…")
 */
function tabla(hoja, columnas, filas, { tamanio = 9, envolver = [] } = {}) {
  const { documento, izquierda, fondo } = hoja;
  const anchoTotal = columnas.reduce((suma, c) => suma + c.ancho, 0);
  const relleno = 4;
  const conSubtitulo = columnas.some((c) => c.subtitulo);
  const altoCabecera = conSubtitulo ? 28 : 18;

  const rayaHorizontal = (y) =>
    documento.moveTo(izquierda, y).lineTo(izquierda + anchoTotal, y).lineWidth(0.5).strokeColor(RENGLON).stroke();

  function cabecera() {
    const y = documento.y;
    documento.rect(izquierda, y, anchoTotal, altoCabecera).fill(FONDO_CABECERA);
    let x = izquierda;
    for (const c of columnas) {
      const opciones = { width: c.ancho - relleno * 2, align: c.alinear ?? "left", lineBreak: false };
      documento.fillColor(TINTA).font("Helvetica-Bold").fontSize(tamanio - 0.5);
      documento.text(recortar(documento, c.titulo, opciones.width), x + relleno, y + 5, opciones);
      if (c.subtitulo) {
        documento.fillColor(GRIS).font("Helvetica").fontSize(tamanio - 1.5);
        documento.text(recortar(documento, c.subtitulo, opciones.width), x + relleno, y + 16, opciones);
      }
      x += c.ancho;
    }
    rayaHorizontal(y + altoCabecera);
    documento.y = y + altoCabecera;
  }

  cabecera();
  filas.forEach((fila, indice) => {
    documento.font("Helvetica").fontSize(tamanio);
    // Alto de la fila: el de la celda más alta entre las que envuelven.
    let alto = 16;
    for (const i of envolver) {
      const altoTexto = documento.heightOfString(textoParaPdf(fila[i]) || " ", { width: columnas[i].ancho - relleno * 2, lineGap: 1.5 });
      alto = Math.max(alto, altoTexto + 8);
    }
    if (documento.y + alto > fondo) {
      documento.addPage();
      cabecera();
      documento.font("Helvetica").fontSize(tamanio);
    }
    const y = documento.y;
    if (indice % 2 === 1) documento.rect(izquierda, y, anchoTotal, alto).fill(FONDO_PAR);
    let x = izquierda;
    columnas.forEach((c, i) => {
      const anchoCelda = c.ancho - relleno * 2;
      documento.fillColor("#000000").font(c.negrita ? "Helvetica-Bold" : "Helvetica").fontSize(tamanio);
      if (envolver.includes(i)) {
        documento.text(textoParaPdf(fila[i]), x + relleno, y + 4, { width: anchoCelda, align: c.alinear ?? "left", lineGap: 1.5 });
      } else {
        documento.text(recortar(documento, fila[i], anchoCelda), x + relleno, y + 4, { width: anchoCelda, align: c.alinear ?? "left", lineBreak: false });
      }
      x += c.ancho;
    });
    rayaHorizontal(y + alto);
    documento.y = y + alto;
  });
  documento.x = izquierda;
}

// -----------------------------------------------------------------------------
// 1. PLANILLA DE LA MATERIA
// -----------------------------------------------------------------------------

const EVALUACIONES_POR_TABLA = 8; // si hay más, la planilla sigue en otra tabla

/**
 * datos = lo que devuelve verPlanilla() + { docente, hoy }:
 *   { cursada, evaluaciones: [{ clave, tipoEvaluacion, fecha }], alumnos: [{ apellido, nombre,
 *     asistencia: { presente, ausente, tarde, justificado, total, porcentaje }, notas: { clave: valor }, promedio }] }
 */
export async function pdfPlanilla({ cursada, docente, evaluaciones, alumnos, hoy }) {
  const hoja = await abrirDocumento({
    titulo: `Planilla - ${cursada.materia} - ${cursada.aula}`,
    autor: docente,
    horizontal: true,
    pie: `Generado el ${fechaLarga(hoy)} · Mi Agenda Docente`,
  });
  const { documento, ancho } = hoja;

  encabezado(hoja, { institucion: cursada.institucion, renglon: renglonDeCursada(cursada), docente, titulo: "Planilla de alumnos" });

  if (alumnos.length === 0) {
    documento.fillColor(GRIS).font("Helvetica").fontSize(11).text("Todavía no hay alumnos cargados en el curso.", { width: ancho });
    return hoja.terminar();
  }

  // Las evaluaciones de a 8 por tabla. Siempre hay al menos una tabla (aunque no haya notas).
  const grupos = [];
  for (let i = 0; i < evaluaciones.length; i += EVALUACIONES_POR_TABLA) grupos.push(evaluaciones.slice(i, i + EVALUACIONES_POR_TABLA));
  if (grupos.length === 0) grupos.push([]);

  grupos.forEach((grupo, g) => {
    const primera = g === 0;
    const ultima = g === grupos.length - 1;
    if (!primera) {
      documento.addPage();
      documento.fillColor(TINTA).font("Helvetica-Bold").fontSize(12).text("Planilla de alumnos (continuación)", { width: ancho });
      documento.moveDown(0.5);
    }

    const fijas = [
      { titulo: "N°", ancho: 26, alinear: "right" },
      { titulo: "Apellido y nombre", ancho: 0 }, // se calcula abajo
    ];
    const deAsistencia = primera
      ? [
          { titulo: "P", ancho: 24, alinear: "center" },
          { titulo: "A", ancho: 24, alinear: "center" },
          { titulo: "T", ancho: 24, alinear: "center" },
          { titulo: "J", ancho: 24, alinear: "center" },
          { titulo: "Asist.", ancho: 42, alinear: "center" },
        ]
      : [];
    const deNotas = grupo.map((e) => ({ titulo: e.tipoEvaluacion, subtitulo: fechaLarga(e.fecha).slice(0, 5), ancho: 0, alinear: "center" }));
    const dePromedio = ultima ? [{ titulo: "Promedio", ancho: 54, alinear: "center", negrita: true }] : [];

    // El nombre ocupa entre 150 y 230; lo que sobra se reparte entre las notas (hasta 70 cada una).
    const ocupado = [...fijas, ...deAsistencia, ...dePromedio].reduce((s, c) => s + c.ancho, 0);
    const anchoNota = grupo.length ? Math.min(70, (ancho - ocupado - 150) / grupo.length) : 0;
    deNotas.forEach((c) => (c.ancho = anchoNota));
    fijas[1].ancho = Math.min(230, ancho - ocupado - anchoNota * grupo.length);

    const filas = alumnos.map((a, i) => [
      String(i + 1),
      `${a.apellido}, ${a.nombre}`,
      ...(primera
        ? [
            String(a.asistencia.presente),
            String(a.asistencia.ausente),
            String(a.asistencia.tarde),
            String(a.asistencia.justificado),
            a.asistencia.porcentaje === null ? "—" : `${a.asistencia.porcentaje} %`,
          ]
        : []),
      ...grupo.map((e) => numero(a.notas[e.clave])),
      ...(ultima ? [numero(a.promedio)] : []),
    ]);

    tabla(hoja, [...fijas, ...deAsistencia, ...deNotas, ...dePromedio], filas);
  });

  documento.moveDown(0.8).fillColor(GRIS).font("Helvetica").fontSize(8.5).text(
    "P: presente · A: ausente · T: tarde · J: ausente justificado. Asist. = clases a las que vino (P + T) sobre las clases en que se tomó asistencia.",
    hoja.izquierda,
    undefined,
    { width: ancho }
  );

  return hoja.terminar();
}

// -----------------------------------------------------------------------------
// 2. PLANIFICACIÓN ANUAL
// -----------------------------------------------------------------------------

const SECCIONES = [
  ["fundamentacion", "Fundamentación"],
  ["objetivos", "Objetivos"],
  ["criteriosAcreditacion", "Criterios de evaluación y acreditación"],
  ["bibliografia", "Bibliografía"],
];

/**
 * datos = { cursada: { institucion, materia, aula, turno, anioLectivo }, docente, hoy,
 *   planificacion: { fundamentacion, objetivos, criteriosAcreditacion, bibliografia } | null,
 *   actividades: [{ tipo, titulo, fecha: "AAAA-MM-DD" | null, duracionClases: n | null }] }  (sin variantes de IA)
 */
export async function pdfPlanificacion({ cursada, docente, planificacion, actividades, hoy }) {
  const hoja = await abrirDocumento({
    titulo: `Planificación - ${cursada.materia} - ${cursada.aula}`,
    autor: docente,
    pie: `Generado el ${fechaLarga(hoy)} · Mi Agenda Docente`,
  });
  const { documento, ancho, izquierda, fondo } = hoja;

  encabezado(hoja, { institucion: cursada.institucion, renglon: renglonDeCursada(cursada), docente, titulo: "Planificación anual" });

  const subtitulo = (texto) => {
    if (documento.y + 60 > fondo) documento.addPage(); // que el título no quede solo al pie de la hoja
    documento.moveDown(0.6).fillColor(TINTA).font("Helvetica-Bold").fontSize(12).text(texto, izquierda, undefined, { width: ancho });
    documento.moveDown(0.3);
  };

  let algo = false;
  for (const [campo, titulo] of SECCIONES) {
    const texto = (planificacion?.[campo] ?? "").trim();
    if (!texto) continue;
    algo = true;
    subtitulo(titulo);
    documento.fillColor("#000000").font("Helvetica").fontSize(10.5).text(textoParaPdf(texto), { width: ancho, lineGap: 2.5, align: "left" });
  }

  if (actividades.length > 0) {
    algo = true;
    subtitulo("Cronograma");
    const columnas = [
      { titulo: "N°", ancho: 28, alinear: "right" },
      { titulo: "Tipo", ancho: 92 },
      { titulo: "Tema o evaluación", ancho: ancho - 28 - 92 - 70 - 50 },
      { titulo: "Fecha", ancho: 70, alinear: "center" },
      { titulo: "Clases", ancho: 50, alinear: "center" },
    ];
    const filas = actividades.map((a, i) => [
      String(i + 1),
      NOMBRE_TIPO[a.tipo] ?? a.tipo,
      a.titulo,
      a.fecha ? fechaLarga(a.fecha) : "—",
      a.duracionClases ? String(a.duracionClases) : "—",
    ]);
    tabla(hoja, columnas, filas, { tamanio: 9.5, envolver: [2] });

    const totalClases = actividades.reduce((suma, a) => suma + (a.duracionClases ?? 0), 0);
    if (totalClases > 0) {
      documento.moveDown(0.5).fillColor(GRIS).font("Helvetica").fontSize(9.5)
        .text(`Total: ${totalClases} ${totalClases === 1 ? "clase planificada" : "clases planificadas"}.`, izquierda, undefined, { width: ancho });
    }
  }

  if (!algo) {
    documento.fillColor(GRIS).font("Helvetica").fontSize(11).text("La planificación de esta materia todavía no se cargó.", { width: ancho });
  }

  return hoja.terminar();
}

// -----------------------------------------------------------------------------
// 3. DATOS PERSONALES
// -----------------------------------------------------------------------------

/**
 * datos = { perfil: lo que devuelve verPerfil(), hoy,
 *   cursadas: [{ institucion, curso, materia, horasCatedra, fechaInicio, situacionRevista }] }
 */
export async function pdfDatosPersonales({ perfil, cursadas, hoy }) {
  const nombreCompleto = `${perfil.apellido}, ${perfil.nombre}`;
  const hoja = await abrirDocumento({
    titulo: `Declaración jurada de cargos y actividades - ${nombreCompleto}`,
    autor: `${perfil.nombre} ${perfil.apellido}`,
    tamano: "Legal",
    pie: `Mi Agenda Docente · Generado el ${fechaLarga(hoy)}`,
  });
  const { documento, ancho, izquierda } = hoja;
  const negro = "#111111";
  const textoPequeno = (s, x, y, w, h, { size = 7.5, bold = false, align = "left" } = {}) => {
    documento.fillColor(negro).font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(size)
      .text(textoParaPdf(s), x + 4, y + 3, { width: w - 8, height: h - 6, align, ellipsis: true, lineGap: 0 });
  };
  const rectangulo = (x, y, w, h) => documento.lineWidth(0.65).strokeColor(negro).rect(x, y, w, h).stroke();
  const campo = (label, value, x, y, w, h, { valueSize = 9, align = "left" } = {}) => {
    rectangulo(x, y, w, h);
    documento.fillColor(negro).font("Helvetica").fontSize(7).text(textoParaPdf(label), x + 4, y + 3, { width: w - 8, lineBreak: false });
    documento.fillColor(negro).font("Helvetica-Bold").fontSize(valueSize)
      .text(textoParaPdf(value || ""), x + 4, y + 13, { width: w - 8, height: h - 15, align, ellipsis: true });
  };
  const lineaTitulo = (label, y) => {
    documento.fillColor(negro).font("Helvetica-Bold").fontSize(8.5).text(textoParaPdf(label.toUpperCase()), izquierda, y, { width: ancho });
    documento.moveTo(izquierda, y + 12).lineTo(izquierda + ancho, y + 12).lineWidth(0.5).strokeColor(negro).stroke();
  };
  const nombreRevista = { titular: "Titular", interino: "Interino/a", suplente: "Suplente" };

  // Encabezado de identidad y domicilio, en el orden del formulario de referencia.
  let y = documento.y;
  const anchoCabecera = 205;
  const provinciaCabecera = perfil.provincia
    ? (perfil.provincia.trim().toLowerCase() === "neuquén" ? "PROVINCIA DEL NEUQUÉN" : `PROVINCIA DE ${perfil.provincia}`)
    : "DECLARACIÓN JURADA";
  documento.fillColor(negro).font("Helvetica-Bold").fontSize(10).text(textoParaPdf(provinciaCabecera.toUpperCase()), izquierda, y + 22, { width: anchoCabecera, align: "center" });
  documento.font("Helvetica-Bold").fontSize(9).text("DECLARACIÓN JURADA DE CARGOS\nY ACTIVIDADES", izquierda + 8, y + 44, { width: anchoCabecera - 16, align: "center" });
  const idX = izquierda + anchoCabecera;
  const idW = ancho - anchoCabecera;
  const anchoMatricula = idW * 0.46;
  const anchoDM = idW * 0.12;
  const anchoNacimiento = idW - anchoMatricula - anchoDM;
  campo("1 · L.C. / L.E. / D.N.I.", perfil.dni, idX, y, idW * 0.42, 28, { valueSize: 8 });
  campo("Matrícula Nº", perfil.numeroEmpleado, idX + idW * 0.42, y, anchoMatricula, 28, { valueSize: 8 });
  campo("D.M.", "", idX + idW * 0.42 + anchoMatricula, y, anchoDM, 28, { valueSize: 8, align: "center" });

  const altoCeldula = 26;
  const yCedula = y + 28;
  campo("Cédula de identidad Nº", "", idX, yCedula, idW - anchoNacimiento, altoCeldula, { valueSize: 8 });
  campo("Fecha de nacimiento", perfil.fechaNacimiento ? fechaLarga(perfil.fechaNacimiento) : "", idX + idW - anchoNacimiento, yCedula, anchoNacimiento, altoCeldula * 2, { valueSize: 8 });
  campo("Expedida por", "", idX, yCedula + altoCeldula, idW - anchoNacimiento, altoCeldula, { valueSize: 8 });
  y += 28 + altoCeldula * 2;

  campo("2 · APELLIDO", perfil.apellido, izquierda, y, ancho * 0.48, 36, { valueSize: 9 });
  campo("NOMBRE (todos, sin abreviar)", perfil.nombre, izquierda + ancho * 0.48, y, ancho * 0.52, 36, { valueSize: 9 });
  y += 36;
  const anchosDomicilio = [ancho * 0.38, ancho * 0.12, ancho * 0.28, ancho * 0.22];
  const valoresDomicilio = [perfil.domicilio, perfil.domicilioNumero, perfil.localidad, perfil.provincia];
  const etiquetasDomicilio = ["3 · Domicilio / calle", "Número", "Localidad", "Provincia"];
  let x = izquierda;
  for (let i = 0; i < anchosDomicilio.length; i++) {
    campo(etiquetasDomicilio[i], valoresDomicilio[i], x, y, anchosDomicilio[i], 36, { valueSize: 8 });
    x += anchosDomicilio[i];
  }
  y += 47;

  lineaTitulo("Datos relacionados con las funciones, cargos y ocupaciones", y);
  y += 22;
  const grupos = new Map();
  for (const cargo of cursadas) {
    const lista = grupos.get(cargo.institucion) ?? [];
    lista.push(cargo);
    grupos.set(cargo.institucion, lista);
  }
  const institucionesDDJJ = [...grupos.entries()].slice(0, 3);
  const gruposVisibles = [0, 1, 2].map((indice) => institucionesDDJJ[indice] ?? ["", []]);

  const maximoCursosEnBloque = Math.max(1, ...gruposVisibles.map(([, cargos]) => cargos.length));
  const altoFuncion = 22 + maximoCursosEnBloque * 16;
  const altoInstitucion = 34 + altoFuncion + 24 + 19 + 20;

  const dibujarInstitucion = (institucion, cargos, indice) => {
    const alto = altoInstitucion;
    if (y + alto + 22 > hoja.fondo) {
      documento.addPage();
      y = documento.y;
      documento.fillColor(negro).font("Helvetica-Bold").fontSize(9)
        .text("DECLARACIÓN JURADA DE CARGOS Y ACTIVIDADES · CONTINUACIÓN", izquierda, y, { width: ancho });
      y += 20;
    }
    documento.fillColor(indice ? negro : GRIS).font(indice ? "Helvetica-Bold" : "Helvetica").fontSize(7.5)
      .text(indice ? "EN OTRA REPARTICIÓN NACIONAL, PROVINCIAL Y/O MUNICIPAL" : "Repartición donde presta servicios", izquierda, y, { width: ancho });
    y += 12;

    const numeroSeccion = String(4 + indice);
    const numW = 22;
    const panelW = (ancho - numW) * 0.48;
    rectangulo(izquierda, y, numW, alto);
    textoPequeno(numeroSeccion, izquierda, y + alto / 2 - 7, numW, 16, { size: 8, bold: true, align: "center" });
    rectangulo(izquierda + numW, y, panelW, alto);
    rectangulo(izquierda + numW + panelW, y, ancho - numW - panelW, alto);

    const labels = [
      ["Ministerio / Secretaría de Estado, etc.", "Ministerio de Educación y Cultura"],
      ["Repartición", "Consejo Provincial de Educación"],
      ["Dependencia / oficina / facultad", institucion],
      ["Cumple horario", ""],
      ["Sueldo o retribución", ""],
      ["Imputación presupuestaria", ""],
    ];
    const rowH = alto / labels.length;
    labels.forEach(([label, value], row) => {
      const ry = y + row * rowH;
      if (row) documento.moveTo(izquierda + numW, ry).lineTo(izquierda + numW + panelW, ry).lineWidth(0.5).strokeColor(negro).stroke();
      documento.fillColor(negro).font("Helvetica").fontSize(6.7).text(label, izquierda + numW + 4, ry + 2, { width: panelW - 8, lineBreak: false });
      if (value) documento.fillColor(negro).font("Helvetica-Bold").fontSize(7).text(textoParaPdf(value), izquierda + numW + 4, ry + 10, { width: panelW - 8, height: rowH - 11, ellipsis: true });
    });

    const rightX = izquierda + numW + panelW;
    const rightW = ancho - numW - panelW;
    const institucionModelo = cargos[0] ?? {};
    const direccionCompleta = String(institucionModelo.direccionInstitucion ?? "").trim();
    const partesDireccion = direccionCompleta.match(/^(.*\S)\s+(?:N[º°.]?\s*)?(\d+[A-Za-z]?(?:\s*[-/]\s*\d+)?)$/i);
    const calle = partesDireccion?.[1] ?? direccionCompleta;
    const numeroInstitucion = partesDireccion?.[2] ?? "";
    const filasDerecha = [34, altoFuncion, 24, 19, 20];
    let ry = y;
    documento.fillColor(negro).font("Helvetica").fontSize(6.7)
      .text("Lugar donde desempeña sus funciones", rightX + 4, ry + 2, { width: rightW - 8, lineBreak: false });
    const direccionCampos = [
      ["Calle", calle], ["Nº", numeroInstitucion], ["Localidad", institucionModelo.localidadInstitucion ?? ""], ["Prov.", institucionModelo.provinciaInstitucion ?? ""],
    ];
    direccionCampos.forEach(([label, value], i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const cellW = (rightW - 8) / 2;
      const cellX = rightX + 4 + col * cellW;
      const cellY = ry + 11 + row * 10;
      documento.fillColor(negro).font("Helvetica").fontSize(6.5)
        .text(`${label}: ${value}`, cellX, cellY, { width: cellW - 3, height: 9, lineBreak: false, ellipsis: true });
    });
    ry += filasDerecha[0];

    documento.moveTo(rightX, ry).lineTo(rightX + rightW, ry).lineWidth(0.5).strokeColor(negro).stroke();
    documento.fillColor(negro).font("Helvetica").fontSize(6.7)
      .text("Función que desempeña", rightX + 4, ry + 2, { width: rightW - 8, lineBreak: false });
    const funciones = cargos.map((c) => `Año/división ${c.curso} · ${c.materia} · ${nombreRevista[c.situacionRevista] ?? "Sin informar"} · ${numero(c.horasCatedra > 0 ? c.horasCatedra : null)} hs cát. · primera clase ${c.fechaInicio ? fechaLarga(c.fechaInicio) : "Sin informar"}`).join("\n");
    if (funciones) documento.fillColor(negro).font("Helvetica").fontSize(6.7)
      .text(textoParaPdf(funciones), rightX + 4, ry + 11, { width: rightW - 8, height: filasDerecha[1] - 13, ellipsis: true, lineGap: 0 });
    ry += filasDerecha[1];

    documento.moveTo(rightX, ry).lineTo(rightX + rightW, ry).lineWidth(0.5).strokeColor(negro).stroke();
    documento.fillColor(negro).font("Helvetica").fontSize(6.7)
      .text("Ingreso a la institución", rightX + 4, ry + 2, { width: rightW - 8, lineBreak: false });
    const fechaIngreso = institucionModelo.fechaIngresoInstitucion;
    if (fechaIngreso) documento.fillColor(negro).font("Helvetica").fontSize(7)
      .text(fechaLarga(fechaIngreso), rightX + 4, ry + 11, { width: rightW - 8, height: 10, lineBreak: false });
    ry += filasDerecha[2];

    documento.moveTo(rightX, ry).lineTo(rightX + rightW, ry).lineWidth(0.5).strokeColor(negro).stroke();
    documento.fillColor(negro).font("Helvetica").fontSize(6.4)
      .text("Certifico que los datos consignados precedentemente son exactos y correctos", rightX + 4, ry + 4, { width: rightW - 8, height: 12, lineBreak: false, ellipsis: true });
    ry += filasDerecha[3];

    documento.moveTo(rightX, ry).lineTo(rightX + rightW, ry).lineWidth(0.5).strokeColor(negro).stroke();
    documento.fillColor(negro).font("Helvetica").fontSize(6.7)
      .text("Lugar: ___________________________       Fecha: ______________", rightX + 4, ry + 5, { width: rightW - 8, height: 12, lineBreak: false, ellipsis: true });
    y += alto + 8;
  };

  gruposVisibles.forEach(([institucion, cargos], indice) => dibujarInstitucion(institucion, cargos, indice));

  const bloqueVacio = (titulo, numeroBloque, tipo) => {
    const filas = tipo === "actividades" ? 3 : 1;
    const alto = tipo === "actividades" ? 63 : 36;
    if (y + alto > hoja.fondo) {
      documento.addPage();
      y = documento.y;
    }
    documento.fillColor(negro).font("Helvetica-Bold").fontSize(7.5).text(titulo, izquierda, y, { width: ancho });
    y += 12;
    rectangulo(izquierda, y, 22, alto);
    textoPequeno(String(numeroBloque), izquierda, y + 2, 22, 16, { size: 7, bold: true, align: "center" });
    rectangulo(izquierda + 22, y, ancho - 22, alto);
    if (tipo === "actividades") {
      const mitad = (ancho - 22) / 2;
      for (let i = 0; i < filas; i++) {
        const ry = y + i * 21;
        if (i) documento.moveTo(izquierda + 22, ry).lineTo(izquierda + ancho, ry).lineWidth(0.45).strokeColor(negro).stroke();
        documento.moveTo(izquierda + 22 + mitad, ry).lineTo(izquierda + 22 + mitad, ry + 21).lineWidth(0.45).strokeColor(negro).stroke();
      }
      const etiquetas = [["Empleador", "Lugar donde presta servicio"], ["Sueldo o retribución", "Funciones que desempeña"], ["Horario que cumple", "Ingreso"]];
      etiquetas.forEach((fila, i) => fila.forEach((label, col) => textoPequeno(label, izquierda + 24 + col * mitad, y + i * 21, mitad - 2, 18, { size: 7 })));
    } else {
      const colW = (ancho - 22) / 3;
      ["Régimen", "Causa", "Institución o caja que abona"].forEach((label, i) => {
        if (i) documento.moveTo(izquierda + 22 + i * colW, y).lineTo(izquierda + 22 + i * colW, y + alto).lineWidth(0.45).strokeColor(negro).stroke();
        textoPequeno(label, izquierda + 24 + i * colW, y + 2, colW - 2, alto - 4, { size: 7 });
      });
    }
    y += alto + 4;
  };
  bloqueVacio("EN TAREAS O ACTIVIDADES NO OFICIALES", 7, "actividades");
  bloqueVacio("PERCEPCIÓN DE PASIVIDADES (JUBILACIONES, PENSIONES, RETIROS, ETC.)", 8, "pasividades");

  // Segunda página: cuadro semanal y declaraciones / certificaciones.
  documento.addPage();
  y = documento.y;
  documento.fillColor(negro).font("Helvetica-Bold").fontSize(10)
    .text("CUADRO DEMOSTRATIVO DEL CUMPLIMIENTO DE LOS HORARIOS\nPARA LOS CARGOS Y ACTIVIDADES", izquierda, y, { width: ancho, align: "center" });
  y += 34;
  const dias = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
  const letrasDia = { domingo: "D", lunes: "L", martes: "M", miercoles: "M", jueves: "J", viernes: "V", sabado: "S" };
  const anchoNumero = 24;
  const anchoDependencia = 165;
  const anchoDia = (ancho - anchoNumero - anchoDependencia) / dias.length;
  const columnas = [
    { titulo: "", ancho: anchoNumero },
    { titulo: "DEPENDENCIA Y CARGO", ancho: anchoDependencia },
    ...dias.map((d) => ({ titulo: letrasDia[d], ancho: anchoDia })),
  ];
  const dibujarFila = (valores, alto, encabezado = false) => {
    let xFila = izquierda;
    columnas.forEach((col, i) => {
      rectangulo(xFila, y, col.ancho, alto);
      const valor = encabezado ? col.titulo : valores[i];
      textoPequeno(valor ?? "", xFila, y, col.ancho, alto, { size: encabezado ? 7 : 6.7, bold: encabezado, align: i === 1 || i === 0 ? "center" : "center" });
      xFila += col.ancho;
    });
    y += alto;
  };
  dibujarFila([], 30, true);
  const filasDeCargos = [
    ...gruposVisibles.map(([institucion, cargos]) => ({ institucion, cargos })),
    { institucion: "", cargos: [] },
    { institucion: "", cargos: [] },
  ];
  filasDeCargos.forEach(({ institucion, cargos }, i) => {
    const maxHorarios = Math.max(0, ...dias.map((dia) => cargos.reduce((total, c) => total + (c.horarios ?? []).filter((h) => h.dia === dia).length, 0)));
    const alto = Math.max(44, 20 + maxHorarios * 13);
    if (y + alto > hoja.fondo) {
      documento.addPage();
      y = documento.y;
      dibujarFila([], 30, true);
    }
    const porDia = Object.fromEntries(dias.map((dia) => [dia, []]));
    for (const cargo of cargos) {
      for (const horario of cargo.horarios ?? []) porDia[horario.dia]?.push(`${horario.desde} a ${horario.hasta}`);
    }
    dibujarFila([
      String(4 + i),
      institucion ? `${institucion}\n${cargos.map((c) => `${c.materia} · ${c.curso}`).join("\n")}` : "",
      ...dias.map((dia) => porDia[dia].join("\n")),
    ], alto);
  });

  const verificaEspacio = (alto) => {
    if (y + alto > hoja.fondo) {
      documento.addPage();
      y = documento.y;
    }
  };
  verificaEspacio(240);
  y += 10;
  documento.fillColor(negro).font("Helvetica").fontSize(8)
    .text("Lugar y fecha: __________________________________________________________________________________", izquierda, y, { width: ancho });
  y += 25;
  documento.fillColor(negro).font("Helvetica").fontSize(8)
    .text("Declaro bajo juramento que todos los datos consignados son veraces y exactos, de acuerdo con mi leal saber y entender. Asimismo, manifiesto conocer que cualquier falsedad, ocultamiento u omisión puede dar lugar a las sanciones correspondientes.", izquierda, y, { width: ancho, align: "justify" });
  y += 44;
  documento.moveTo(izquierda + ancho * 0.54, y + 16).lineTo(izquierda + ancho - 8, y + 16).lineWidth(0.6).strokeColor(negro).stroke();
  textoPequeno("FIRMA DEL/DE LA DECLARANTE", izquierda + ancho * 0.54, y + 18, ancho * 0.46, 16, { size: 7, bold: true, align: "center" });
  y += 44;
  documento.fillColor(negro).font("Helvetica").fontSize(7.5)
    .text("Certifico la exactitud de las informaciones consignadas y la autenticidad de la firma del/de la declarante.", izquierda, y, { width: ancho });
  y += 28;
  campo("Consignar compatible o incompatible", "", izquierda, y, ancho * 0.54, 34, { valueSize: 8 });
  documento.moveTo(izquierda + ancho * 0.62, y + 22).lineTo(izquierda + ancho, y + 22).lineWidth(0.6).strokeColor(negro).stroke();
  textoPequeno("FIRMA DEL JEFE DE LA DEPENDENCIA", izquierda + ancho * 0.62, y + 24, ancho * 0.38, 16, { size: 7, bold: true, align: "center" });
  y += 48;
  documento.fillColor(negro).font("Helvetica").fontSize(7.2)
    .text("Con la constancia de quedar en poder de este servicio el original de la presente declaración jurada, remítase al organismo que corresponda junto con la planilla de haberes.", izquierda, y, { width: ancho, align: "justify" });
  y += 34;
  campo("Consignar compatible o incompatible", "", izquierda, y, ancho * 0.54, 30, { valueSize: 8 });
  documento.moveTo(izquierda + ancho * 0.62, y + 19).lineTo(izquierda + ancho, y + 19).lineWidth(0.6).strokeColor(negro).stroke();
  textoPequeno("FIRMA DE AUTORIDAD ADMINISTRATIVA", izquierda + ancho * 0.62, y + 21, ancho * 0.38, 16, { size: 7, bold: true, align: "center" });
  y += 44;
  documento.fillColor(negro).font("Helvetica").fontSize(7.5).text("Lugar y fecha: ____________________________     TRIBUNAL DE CUENTAS: ____________________________", izquierda, y, { width: ancho });

  return hoja.terminar();
}
