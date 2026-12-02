/**
 * CUENTAS CON HORARIOS (funciones puras, sin React)
 * -----------------------------------------------------------------------------
 * La API manda las horas como texto "HH:MM". Para dibujar una grilla o sumar
 * horas conviene pasarlas a MINUTOS desde las 00:00: "08:20" → 500.
 *
 * Son funciones puras (misma entrada → misma salida, sin efectos): fáciles de
 * probar y se pueden usar tanto en el servidor como en el navegador.
 */

/** "08:20" → 500 */
export function aMinutos(hhmm) {
  const [horas, minutos] = hhmm.split(":").map(Number);
  return horas * 60 + minutos;
}

/** 500 → "08:20" */
export function aHora(minutos) {
  const hh = String(Math.floor(minutos / 60)).padStart(2, "0");
  const mm = String(minutos % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

/** 160 → "2 h 40 min" · 120 → "2 h" · 40 → "40 min" */
export function formatoDuracion(minutos) {
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (horas === 0) return `${resto} min`;
  return resto === 0 ? `${horas} h` : `${horas} h ${resto} min`;
}

/**
 * Ubica los bloques de UN día en "carriles" para que, si dos se superponen,
 * se dibujen uno al lado del otro en vez de uno encima del otro.
 *
 * Recibe [{ inicio, fin, ... }] (en minutos) y devuelve los mismos bloques con
 * `carril` (0, 1, 2...) y `superpuesto` (true si choca con otro), más el total
 * de carriles que necesita ese día.
 */
export function ubicarEnCarriles(bloques) {
  const ordenados = [...bloques].sort((a, b) => a.inicio - b.inicio || a.fin - b.fin);
  const finDeCarril = []; // finDeCarril[i] = minuto en que se libera el carril i

  const ubicados = ordenados.map((bloque) => {
    // El primer carril que ya esté libre cuando empieza este bloque.
    let carril = finDeCarril.findIndex((fin) => fin <= bloque.inicio);
    if (carril === -1) carril = finDeCarril.length; // ninguno libre: carril nuevo
    finDeCarril[carril] = bloque.fin;
    return { ...bloque, carril };
  });

  // Dos bloques chocan si uno empieza antes de que el otro termine.
  for (const a of ubicados) {
    a.superpuesto = ubicados.some((b) => b !== a && a.inicio < b.fin && b.inicio < a.fin);
  }

  return { bloques: ubicados, carriles: Math.max(1, finDeCarril.length) };
}