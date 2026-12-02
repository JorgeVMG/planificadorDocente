/**
 * SIMILITUD ENTRE EJERCICIOS — para no repetir exámenes de un año a otro
 * -----------------------------------------------------------------------------
 * El asistente de IA recibe el historial de exámenes y TP de la materia y tiene
 * la instrucción de no repetirlos, pero la IA puede equivocarse. Por eso además
 * se compara cada ejercicio propuesto con los ejercicios del historial, acá, sin
 * IA: es una cuenta y siempre da lo mismo.
 *
 * Cómo se compara (índice de Jaccard sobre pares de palabras):
 *   1. Se normaliza: minúsculas, sin tildes, y TODO número pasa a ser "0". Así
 *      "Sumá 1/2 + 1/3" y "Sumá 3/4 + 2/5" cuentan como el mismo ejercicio
 *      con otros números, que es justamente lo que se quiere detectar.
 *   2. Se arman los pares de palabras seguidas ("suma 0", "0 0"...).
 *   3. Similitud = pares en común / pares distintos entre los dos (0 a 1).
 */

/** "Sumá 1/2 + 1/3" → ["suma", "0", "0", "0", "0"] */
function palabras(texto) {
  return String(texto ?? "")
    .toLowerCase()
    .replace(/^\s*\d{1,2}\s*[).:-]/, " ") // la numeración del ejercicio ("1)") no es contenido
    .replace(/\(\s*\d+([.,]\d+)?\s*puntos?\s*\)/g, " ") // ni el puntaje
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // tildes
    .replace(/\d+([.,]\d+)?/g, " 0 ")
    .replace(/[^a-zñ0]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
}

function pares(texto) {
  const lista = palabras(texto);
  if (lista.length < 2) return new Set(lista);
  const resultado = new Set();
  for (let i = 0; i < lista.length - 1; i++) resultado.add(`${lista[i]} ${lista[i + 1]}`);
  return resultado;
}

/** 0 (nada en común) a 1 (iguales salvo números, tildes y signos). */
export function similitud(a, b) {
  const pa = pares(a);
  const pb = pares(b);
  if (pa.size === 0 || pb.size === 0) return 0;
  let comunes = 0;
  for (const par of pa) if (pb.has(par)) comunes++;
  return comunes / (pa.size + pb.size - comunes);
}

/**
 * Separa una consigna en ejercicios: cada línea que empieza con un número
 * ("1)", "2.", "3-") abre un ejercicio nuevo. Lo que va antes del primero
 * (indicaciones generales: "Leé atentamente...") no se compara: se repite en
 * todos los exámenes y daría falsos parecidos. Si no hay numeración, la consigna
 * entera cuenta como un solo ejercicio.
 */
export function separarEjercicios(consigna) {
  const esInicio = (linea) => /^\s*\d{1,2}\s*[).:-]/.test(linea);
  const lineas = String(consigna ?? "").split(/\r?\n/);
  const numerada = lineas.some(esInicio);
  const ejercicios = [];
  for (const linea of lineas) {
    if (esInicio(linea)) ejercicios.push(linea);
    else if (ejercicios.length > 0) ejercicios[ejercicios.length - 1] += `\n${linea}`;
    else if (!numerada) ejercicios.push(linea);
  }
  return ejercicios.map((e) => e.trim()).filter((e) => palabras(e).length >= 3);
}

/** A partir de este valor se avisa al docente. Probado con ejercicios reales: 0.45 ya es "el mismo con otros datos". */
export const UMBRAL_PARECIDO = 0.45;

/**
 * Para cada ejercicio nuevo, el más parecido del historial (si supera el umbral).
 *   ejercicios  ["texto", ...]
 *   historial   [{ id, titulo, fecha, consigna }]
 * → [{ indice, actividadId, titulo, fecha, similitud }] (similitud en %)
 */
export function buscarParecidos(ejercicios, historial) {
  const anteriores = historial.flatMap((h) => separarEjercicios(h.consigna).map((texto) => ({ ...h, texto })));
  const parecidos = [];
  ejercicios.forEach((ejercicio, indice) => {
    let mejor = null;
    for (const anterior of anteriores) {
      const valor = similitud(ejercicio, anterior.texto);
      if (valor >= UMBRAL_PARECIDO && (!mejor || valor > mejor.valor)) mejor = { ...anterior, valor };
    }
    if (mejor) {
      parecidos.push({
        indice,
        actividadId: mejor.id,
        titulo: mejor.titulo,
        fecha: mejor.fecha,
        ejercicio: mejor.texto.slice(0, 300),
        similitud: Math.round(mejor.valor * 100),
      });
    }
  });
  return parecidos;
}
