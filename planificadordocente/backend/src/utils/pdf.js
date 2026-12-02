/**
 * AYUDANTES PARA ARMAR PDF (pdfkit) — compartidos por todos los documentos
 * -----------------------------------------------------------------------------
 * Lo usan modules/docente/pdf.service.js (exámenes y TP) y
 * modules/docente/documentos.pdf.js (planilla, planificación y datos
 * personales: requisito "generar documentación").
 *
 * Este archivo NO toca la base de datos: recibe textos y devuelve un PDF. Así
 * se puede probar solo, sin MariaDB.
 *
 * Tipografía: Helvetica, que viene con cualquier lector de PDF y no hace falta
 * incluir un archivo de fuente. Cubre todo el castellano (á, ñ, ¿, °, ², ½...),
 * pero no algunos símbolos matemáticos: esos se escriben con palabras o signos
 * equivalentes (ver REEMPLAZOS) para que nunca salga basura.
 */

export const TINTA = "#12344d";
export const GRIS = "#555555";
export const RENGLON = "#b8c4ce";

/** Error para mostrarle al usuario. status = el HTTP con el que responde la API. */
export class ErrorDePdf extends Error {
  constructor(mensaje, status = 400) {
    super(mensaje);
    this.name = "ErrorDePdf";
    this.status = status;
  }
}

// Símbolos que Helvetica (codificación WinAnsi) no tiene → su equivalente.
const REEMPLAZOS = {
  "√": "raíz de ", "∛": "raíz cúbica de ", "π": "pi", "≤": "<=", "≥": ">=", "≠": " distinto de ",
  "≈": "aprox. ", "∞": "infinito", "→": "->", "←": "<-", "⇒": "=>", "∈": " pertenece a ", "∑": "sumatoria ",
  "α": "alfa", "β": "beta", "γ": "gamma", "Δ": "delta ", "θ": "theta", "λ": "lambda", "µ": "µ", "Ω": "ohm",
  "⁴": "^4", "⁵": "^5", "⁶": "^6", "⁷": "^7", "⁸": "^8", "⁹": "^9", "⁰": "^0", "ⁿ": "^n",
  "₀": "0", "₁": "1", "₂": "2", "₃": "3", "₄": "4", "−": "-", "⋅": "·", "∙": "·", "\t": "    ",
};
// Lo que sí está en WinAnsi: ASCII, Latin-1 y unos pocos signos tipográficos.
const WINANSI = /[\x20-\x7e\xa0-\xff\n€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/;

/** Texto seguro para Helvetica: reemplaza lo que no tiene y saca lo irrepresentable (emojis, etc.). */
export function textoParaPdf(texto) {
  return Array.from(String(texto ?? "").replace(/\r\n?/g, "\n"))
    .map((c) => REEMPLAZOS[c] ?? (WINANSI.test(c) ? c : ""))
    .join("");
}

/** "2026-11-14" → "14/11/2026" (o "" si no hay fecha). */
export const fechaLarga = (texto) => (texto ? texto.split("-").reverse().join("/") : "");

/** Nombre de archivo sin los caracteres que Windows no acepta, terminado en .pdf. */
export const nombreDeArchivoPdf = (texto) =>
  String(texto).replace(/[\\/:*?"<>|\r\n]+/g, "-").replace(/\s+/g, " ").trim().slice(0, 120) + ".pdf";

/**
 * Cabeceras HTTP de una descarga de PDF.
 * filename = versión ASCII para navegadores viejos; filename* = el nombre real con tildes.
 */
export function cabecerasDePdf(nombreArchivo) {
  const ascii = nombreArchivo.normalize("NFD").replace(/[^\x20-\x7e]/g, "").replace(/"/g, "");
  return {
    "Content-Type": "application/pdf",
    "Content-Disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(nombreArchivo)}`,
    "Cache-Control": "private, no-store",
  };
}

/**
 * Abre un documento A4 y devuelve con qué escribirlo y cómo cerrarlo:
 *   documento   el PDFDocument de pdfkit
 *   izquierda   x del margen izquierdo
 *   ancho       ancho útil (entre márgenes)
 *   fondo       y hasta donde se puede escribir (arriba del margen inferior)
 *   linea()     una raya horizontal fina
 *   terminar()  agrega el pie "Página X de Y" (+ `pie`, si se pasó) y
 *               devuelve una promesa con el Buffer del PDF
 *
 * pdfkit se importa recién acá: si falta instalarlo, el resto de la API anda
 * igual y solo este pedido avisa qué hacer.
 */
export async function abrirDocumento({ titulo, autor = "", horizontal = false, tamano = "A4", pie = "" }) {
  const { default: PDFDocument } = await import("pdfkit").catch(() => {
    throw new ErrorDePdf("Falta instalar la librería de PDF en el servidor: en la carpeta backend, npm install", 503);
  });

  const documento = new PDFDocument({
    size: tamano,
    layout: horizontal ? "landscape" : "portrait",
    margins: tamano === "Legal"
      ? { top: 34, bottom: 48, left: 36, right: 36 }
      : horizontal ? { top: 40, bottom: 52, left: 40, right: 40 } : { top: 56, bottom: 64, left: 60, right: 60 },
    bufferPages: true, // para poner "Página X de Y" al final
    info: { Title: textoParaPdf(titulo), Author: textoParaPdf(autor), Creator: "Mi Agenda Docente" },
  });
  const partes = [];
  documento.on("data", (parte) => partes.push(parte));
  const terminado = new Promise((resolver, rechazar) => {
    documento.on("end", resolver);
    documento.on("error", rechazar);
  });

  const izquierda = documento.page.margins.left;
  const ancho = documento.page.width - documento.page.margins.left - documento.page.margins.right;
  const fondo = documento.page.height - documento.page.margins.bottom;

  const linea = () => {
    const y = documento.y + 4;
    documento.moveTo(izquierda, y).lineTo(izquierda + ancho, y).lineWidth(0.6).strokeColor(RENGLON).stroke();
    documento.y = y + 10;
  };

  async function terminar() {
    const paginas = documento.bufferedPageRange();
    const textoPie = textoParaPdf(pie);
    for (let i = 0; i < paginas.count; i++) {
      documento.switchToPage(paginas.start + i);
      const margenAbajo = documento.page.margins.bottom;
      documento.page.margins.bottom = 0; // escribir dentro del margen sin que pdfkit agregue otra página
      const y = documento.page.height - 34;
      documento.fillColor(GRIS).font("Helvetica").fontSize(8.5);
      if (textoPie) documento.text(textoPie, izquierda, y, { width: ancho, align: "left", lineBreak: false });
      documento.text(`Página ${i + 1} de ${paginas.count}`, izquierda, y, { width: ancho, align: textoPie ? "right" : "center", lineBreak: false });
      documento.page.margins.bottom = margenAbajo;
    }
    documento.end();
    await terminado;
    return Buffer.concat(partes);
  }

  return { documento, izquierda, ancho, fondo, linea, terminar };
}

/** Recorta un texto con "…" para que entre en `ancho` con la fuente que esté puesta en ese momento. */
export function recortar(documento, texto, ancho) {
  let t = textoParaPdf(texto).replace(/\n/g, " ");
  if (documento.widthOfString(t) <= ancho) return t;
  while (t.length > 1 && documento.widthOfString(`${t}…`) > ancho) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}
