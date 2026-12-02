/**
 * INTELIGENCIA ARTIFICIAL: un solo lugar para hablar con el proveedor
 * -----------------------------------------------------------------------------
 * El resto del código llama a generarJson() y no sabe qué IA hay detrás. Para
 * cambiar de proveedor se toca solo este archivo.
 *
 * Variables del .env (ver .env.example):
 *   IA_PROVEEDOR   "gemini" (por defecto) o "simulado"
 *   GEMINI_API_KEY clave de Google AI Studio (https://aistudio.google.com/apikey)
 *   GEMINI_MODEL   modelo; por defecto gemini-3.5-flash-lite (el más económico)
 *
 * "simulado" no llama a ninguna IA: devuelve un resultado de ejemplo marcado
 * como tal. Sirve para probar el flujo completo sin clave (por ejemplo, el
 * resto del grupo o la defensa del TP sin internet).
 *
 * Gemini: POST /v1beta/models/{modelo}:generateContent con
 * generationConfig.responseMimeType = "application/json" y responseJsonSchema:
 * la respuesta viene como texto JSON que respeta el esquema.
 */

const URL_GEMINI = "https://generativelanguage.googleapis.com/v1beta/models";
const MODELO_POR_DEFECTO = "gemini-3.5-flash-lite";
const TIEMPO_MAXIMO_MS = 45_000;

/** Error para mostrarle al docente. status = el HTTP con el que responde la API. */
export class ErrorDeIA extends Error {
  constructor(mensaje, status = 502) {
    super(mensaje);
    this.name = "ErrorDeIA";
    this.status = status;
  }
}

const proveedor = () => (process.env.IA_PROVEEDOR || "gemini").toLowerCase();

/** ¿Hay una IA configurada? (Si no, la pantalla lo avisa en vez de fallar.) */
export function iaDisponible() {
  return proveedor() === "simulado" || (proveedor() === "gemini" && Boolean(process.env.GEMINI_API_KEY));
}

export const nombreDelProveedor = () => (proveedor() === "simulado" ? "Modo de prueba (sin IA)" : "Google Gemini");

// -----------------------------------------------------------------------------
// Límite de uso por docente, para cuidar la cuota de la clave de IA. Cada
// herramienta tiene su propio cupo (`tipo`): el chat necesita más pedidos que
// "variar" o "revisar".
// -----------------------------------------------------------------------------
const VENTANA_MS = 10 * 60 * 1000;
const pedidosRecientes = new Map(); // "tipo:usuarioId" → [instantes]

export function controlarLimite(tipo, usuarioId, maximo) {
  const clave = `${tipo}:${usuarioId}`;
  const ahora = Date.now();
  const recientes = (pedidosRecientes.get(clave) ?? []).filter((t) => ahora - t < VENTANA_MS);
  if (recientes.length >= maximo) {
    throw new ErrorDeIA("Hiciste muchos pedidos seguidos. Esperá unos minutos y probá de nuevo.", 429);
  }
  recientes.push(ahora);
  pedidosRecientes.set(clave, recientes);
}

/**
 * Pide a la IA una respuesta JSON que cumpla `esquema` (JSON Schema).
 *   instrucciones → el rol y las reglas (systemInstruction)
 *   pedido        → el caso concreto: un texto, o una conversación
 *                   [{ rol: "docente" | "asistente", texto }] (el chat)
 *   simulado      → función que arma la respuesta en modo "simulado"
 *   temperatura   → 0 = más predecible, 1 = más variado. Variar exámenes usa
 *                   0.9 (queremos versiones distintas); revisar una consigna,
 *                   0.3 (queremos correcciones, no creatividad).
 */
export async function generarJson({ instrucciones, pedido, esquema, simulado, temperatura = 0.9 }) {
  if (!iaDisponible()) {
    throw new ErrorDeIA("La IA no está configurada en el servidor (falta GEMINI_API_KEY en el .env)", 503);
  }
  if (proveedor() === "simulado") return simulado();
  return pedirAGemini({ instrucciones, pedido, esquema, temperatura });
}

/** El pedido en el formato de Gemini: "user" = el docente, "model" = la IA. */
function aContenidos(pedido) {
  if (typeof pedido === "string") return [{ role: "user", parts: [{ text: pedido }] }];
  return pedido.map((m) => ({ role: m.rol === "asistente" ? "model" : "user", parts: [{ text: m.texto }] }));
}

async function pedirAGemini({ instrucciones, pedido, esquema, temperatura }) {
  const modelo = process.env.GEMINI_MODEL || MODELO_POR_DEFECTO;
  let respuesta;
  try {
    respuesta = await fetch(`${URL_GEMINI}/${encodeURIComponent(modelo)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: instrucciones }] },
        contents: aContenidos(pedido),
        generationConfig: { responseMimeType: "application/json", responseJsonSchema: esquema, temperature: temperatura },
      }),
      signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
    });
  } catch (error) {
    const tardo = error.name === "TimeoutError" || error.name === "AbortError";
    throw new ErrorDeIA(tardo ? "La IA tardó demasiado en responder. Probá de nuevo." : "No se pudo conectar con el servicio de IA.", 503);
  }

  if (!respuesta.ok) {
    const detalle = await respuesta.text().catch(() => "");
    console.error(`[ia] Gemini respondió ${respuesta.status}:`, detalle.slice(0, 500));
    if (respuesta.status === 429) throw new ErrorDeIA("Se alcanzó el límite de uso de la IA. Probá de nuevo en unos minutos.", 429);
    // 402: la cuenta de Google AI Studio se quedó sin crédito prepago. Reintentar
    // no sirve: hay que cargar saldo o cambiar de clave/proyecto.
    if (respuesta.status === 402) {
      throw new ErrorDeIA("El servicio de IA no tiene crédito disponible. Avisale al administrador del sistema.", 503);
    }
    if (respuesta.status === 400 || respuesta.status === 403 || respuesta.status === 404) {
      throw new ErrorDeIA("El servicio de IA rechazó el pedido. Revisá GEMINI_API_KEY y GEMINI_MODEL en el .env.", 502);
    }
    throw new ErrorDeIA("El servicio de IA no está respondiendo. Probá de nuevo en un rato.", 502);
  }

  const datos = await respuesta.json().catch(() => ({}));
  if (datos.promptFeedback?.blockReason) {
    throw new ErrorDeIA("La IA no respondió ese pedido por sus filtros de contenido. Revisá la consigna.", 422);
  }
  const candidato = datos.candidates?.[0];
  // Los modelos que "piensan" pueden agregar partes de razonamiento (thought): se descartan.
  const texto = (candidato?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? "").join("").trim();
  if (!texto) {
    const porque = candidato?.finishReason === "MAX_TOKENS" ? " (la respuesta quedó cortada)" : "";
    throw new ErrorDeIA(`La IA no devolvió ninguna respuesta${porque}. Probá de nuevo.`, 502);
  }
  try {
    return JSON.parse(texto);
  } catch {
    throw new ErrorDeIA("La IA devolvió una respuesta con formato inválido. Probá de nuevo.", 502);
  }
}
