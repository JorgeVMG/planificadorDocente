/**
 * CUENTAS CON HORARIOS (funciones puras, sin React)
 * -----------------------------------------------------------------------------
 * La API manda las horas como texto "HH:MM". Para comparar o sumar horas
 * conviene pasarlas a MINUTOS desde las 00:00: "08:20" → 500.
 * (El calendario de "Mis horarios" lo dibuja FullCalendar: ver lib/calendario.js.)
 *
 * Son funciones puras (misma entrada → misma salida, sin efectos): fáciles de
 * probar y se pueden usar tanto en el servidor como en el navegador.
 */

/** "08:20" → 500 */
export function aMinutos(hhmm) {
  const [horas, minutos] = hhmm.split(":").map(Number);
  return horas * 60 + minutos;
}

/** 160 → "2 h 40 min" · 120 → "2 h" · 40 → "40 min" */
export function formatoDuracion(minutos) {
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (horas === 0) return `${resto} min`;
  return resto === 0 ? `${horas} h` : `${horas} h ${resto} min`;
}

