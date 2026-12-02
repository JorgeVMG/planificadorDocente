/**
 * AYUDAS DE "LICENCIAS" PARA EL FRONTEND (funciones puras, sin "server-only":
 * las usan páginas y componentes de cliente).
 */

import { NOMBRES_MES } from "@/lib/formatos";

const DIA_POR_NUMERO = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
const DIA_CORTO = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

const diaDe = (texto) => new Date(`${texto}T00:00:00Z`);

/** Agrupa (ya ordenadas) por el mes de su fecha "desde": [{ clave, titulo, licencias }]. */
export function agruparPorMes(licencias) {
  const grupos = [];
  for (const licencia of licencias) {
    const clave = licencia.desde.slice(0, 7);
    let grupo = grupos.find((g) => g.clave === clave);
    if (!grupo) {
      grupo = { clave, titulo: NOMBRES_MES[Number(clave.slice(5, 7)) - 1], licencias: [] };
      grupos.push(grupo);
    }
    grupo.licencias.push(licencia);
  }
  return grupos;
}

/** "26" y debajo "al vie 28/11" (o el día de la semana si es un solo día). */
export function partesDeFecha(desde, hasta) {
  const dia = desde.slice(8, 10);
  if (desde === hasta) return { dia, resto: DIA_CORTO[diaDe(desde).getUTCDay()] };
  return { dia, resto: `al ${DIA_CORTO[diaDe(hasta).getUTCDay()]} ${hasta.slice(8, 10)}/${hasta.slice(5, 7)}` };
}

/** "20/11" a partir de un instante ISO (fecha de solicitud). */
export const diaMesDeInstante = (iso) => {
  const texto = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date(iso));
  return `${texto.slice(8, 10)}/${texto.slice(5, 7)}`;
};

/**
 * Resumen en vivo del formulario: cuántas clases toca la licencia según los
 * horarios de los cursos elegidos (aproximado: no descuenta feriados).
 */
export function contarClases(cursadas, desde, hasta) {
  if (!desde || !hasta || hasta < desde) return 0;
  let total = 0;
  for (const c of cursadas) {
    const dias = new Set(c.horarios.map((h) => h.dia));
    for (let d = diaDe(desde); d <= diaDe(hasta); d.setUTCDate(d.getUTCDate() + 1)) {
      if (c.anioLectivo && d.getUTCFullYear() !== c.anioLectivo) continue;
      if (dias.has(DIA_POR_NUMERO[d.getUTCDay()])) total += 1;
    }
  }
  return total;
}
