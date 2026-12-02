/**
 * PERÍODO DE LOS AVISOS (año + mes) — funciones puras, sin base de datos
 * -----------------------------------------------------------------------------
 * La sección Avisos muestra un mes por vez para que no se acumule todo en una
 * sola lista. Acá se decide QUÉ mes mostrar y cuántos avisos hay en cada mes
 * (para la fila de meses del frontend).
 *
 * Zona horaria: la base guarda fecha_publicacion en UTC, pero "noviembre" es
 * noviembre en Argentina. Un aviso del 31/12 a las 22 h (AR) ya es 1/1 en UTC
 * y tiene que contar en diciembre. Argentina es UTC-3 todo el año (igual que
 * finDelDiaArgentina en utils/fechas.js).
 *
 * Tests: avisos.periodo.test.js  →  node --test src/modules/avisos/avisos.periodo.test.js
 */

const ZONA_ARGENTINA = "America/Argentina/Buenos_Aires";

const formatoAnioMes = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONA_ARGENTINA,
  year: "numeric",
  month: "2-digit",
});

/** Instante (Date) → { anio, mes } que era en Argentina. mes va de 1 a 12. */
export function anioMesArgentina(instante) {
  const partes = Object.fromEntries(formatoAnioMes.formatToParts(instante).map((p) => [p.type, p.value]));
  return { anio: Number(partes.year), mes: Number(partes.month) };
}

const dosDigitos = (n) => String(n).padStart(2, "0");

/**
 * El mes completo en hora argentina, como instantes para filtrar en la base:
 * fecha_publicacion >= desde  Y  fecha_publicacion < hasta.
 */
export function rangoDelMes(anio, mes) {
  const siguiente = mes === 12 ? { anio: anio + 1, mes: 1 } : { anio, mes: mes + 1 };
  return {
    desde: new Date(`${anio}-${dosDigitos(mes)}-01T00:00:00-03:00`),
    hasta: new Date(`${siguiente.anio}-${dosDigitos(siguiente.mes)}-01T00:00:00-03:00`),
  };
}

/**
 * Decide qué año y mes mostrar y arma el resumen.
 *   filtro  { anio?, mes? } tal como vino en la URL (ya validado)
 *   fechas  fecha_publicacion de TODOS los avisos del usuario (solo esa columna)
 *
 * Reglas:
 *   - sin año → el año actual.
 *   - sin mes → el actual si es el año actual; si es un año anterior, el último
 *     mes que tiene avisos (o diciembre si no tiene ninguno).
 *   - anios: los que tienen avisos + el actual + el elegido, de más nuevo a más viejo.
 */
export function resolverPeriodo(filtro, fechas, ahora = new Date()) {
  const actual = anioMesArgentina(ahora);
  const anio = filtro.anio ?? actual.anio;

  const anios = new Set([actual.anio, anio]);
  const meses = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i + 1, 0]));

  for (const fecha of fechas) {
    const enArgentina = anioMesArgentina(fecha);
    anios.add(enArgentina.anio);
    if (enArgentina.anio === anio) meses[enArgentina.mes] += 1;
  }

  let mes = filtro.mes;
  if (!mes && anio === actual.anio) mes = actual.mes;
  if (!mes) {
    const conAvisos = Object.keys(meses).map(Number).filter((m) => meses[m] > 0);
    mes = conAvisos.length > 0 ? Math.max(...conAvisos) : 12;
  }

  return {
    anio,
    mes,
    resumen: { anios: [...anios].sort((a, b) => b - a), meses },
  };
}
