/**
 * FERIADOS NACIONALES → calendario de instituciones y docentes
 * -----------------------------------------------------------------------------
 * Los feriados se guardan como eventos de ámbito NACIONAL (tabla eventos, tipo
 * "feriado"). Los ven todas las instituciones en su Calendario y todos los
 * docentes en su Agenda, con el día marcado.
 *
 * FUENTE: https://www.argentina.gob.ar/feriados (Jefatura de Gabinete).
 * La lista de cada año se copia a mano en FERIADOS (abajo) cuando el sitio la
 * publica. Última revisión de 2026: 15/11/2026 (incluye el Decreto 1103/2026).
 *
 * Qué se carga y qué no:
 *   SÍ  feriados inamovibles y trasladables (con la fecha a la que se trasladan)
 *   SÍ  días no laborables con fines turísticos ("puentes")
 *   NO  días no laborables de una religión o comunidad (Pascua judía, Ramadán,
 *       24 de abril...): rigen solo para quienes la profesan
 *   NO  feriados locales (de una provincia o ciudad)
 *
 * CARGA AUTOMÁTICA: server.js llama a asegurarFeriados() al arrancar. Si la
 * base no tiene exactamente la lista de FERIADOS de cada año, la reemplaza.
 * Así, para agregar o corregir un feriado alcanza con editar esta lista: al
 * reiniciar el backend (nodemon lo hace solo al guardar) queda actualizado.
 * También se puede forzar a mano: node script/cargar-feriados.js [año]
 *
 * PARA AGREGAR UN AÑO: copiar el bloque de 2026, cambiar el año y las fechas
 * según el sitio oficial. Nunca toca los eventos de las instituciones ni los
 * personales de los docentes.
 */

import { prisma } from "../config/prisma.js";
import { instanteArgentina, finDelDiaArgentina, diaEnArgentina } from "./fechas.js";

// clase: lo que dice el sitio oficial de cada fecha (va en la descripción).
const INAMOVIBLE = "Feriado inamovible";
const TRASLADABLE = "Feriado trasladable";
const TURISTICO = "Día no laborable con fines turísticos";

export const FERIADOS = {
  2026: [
    { fecha: "2026-01-01", titulo: "Año Nuevo", clase: INAMOVIBLE },
    { fecha: "2026-02-16", hasta: "2026-02-17", titulo: "Carnaval", clase: INAMOVIBLE },
    { fecha: "2026-03-23", titulo: "Día no laborable con fines turísticos", clase: TURISTICO },
    { fecha: "2026-03-24", titulo: "Día Nacional de la Memoria por la Verdad y la Justicia", clase: INAMOVIBLE },
    { fecha: "2026-04-02", titulo: "Día del Veterano y de los Caídos en la Guerra de Malvinas", clase: INAMOVIBLE, nota: "Coincide con Jueves Santo (día no laborable)." },
    { fecha: "2026-04-03", titulo: "Viernes Santo", clase: INAMOVIBLE },
    { fecha: "2026-05-01", titulo: "Día del Trabajador", clase: INAMOVIBLE },
    { fecha: "2026-05-25", titulo: "Día de la Revolución de Mayo", clase: INAMOVIBLE },
    { fecha: "2026-06-15", titulo: "Paso a la Inmortalidad del Gral. Don Martín Miguel de Güemes", clase: TRASLADABLE, nota: "Se traslada del 17/6." },
    { fecha: "2026-06-20", titulo: "Paso a la Inmortalidad del Gral. Manuel Belgrano", clase: INAMOVIBLE },
    { fecha: "2026-07-09", titulo: "Día de la Independencia", clase: INAMOVIBLE },
    { fecha: "2026-07-10", titulo: "Día no laborable con fines turísticos", clase: TURISTICO },
    { fecha: "2026-08-17", titulo: "Paso a la Inmortalidad del Gral. José de San Martín", clase: TRASLADABLE },
    { fecha: "2026-10-12", titulo: "Día de la Raza", clase: TRASLADABLE },
    // Decreto 1103/2026. El 10/11 (Córdoba y CABA) y el 11/11 (Prov. de Buenos Aires) fueron feriados locales: no se cargan.
    { fecha: "2026-11-09", titulo: "Visita de Su Santidad el Papa León XIV", clase: "Feriado nacional", nota: "Decreto 1103/2026." },
    { fecha: "2026-11-23", titulo: "Día de la Soberanía Nacional", clase: TRASLADABLE, nota: "Se traslada del 20/11." },
    { fecha: "2026-12-07", titulo: "Día no laborable con fines turísticos", clase: TURISTICO },
    { fecha: "2026-12-08", titulo: "Inmaculada Concepción de María", clase: INAMOVIBLE },
    { fecha: "2026-12-25", titulo: "Navidad", clase: INAMOVIBLE },
  ],
};

/** Lo que debería haber en la base para un año: las filas de la tabla eventos. */
function filasDelAnio(anio) {
  const lista = FERIADOS[anio];
  if (!lista) throw new Error(`No hay feriados cargados para ${anio}. Años disponibles: ${Object.keys(FERIADOS).join(", ")}`);
  return lista.map((f) => {
    if (!f.fecha.startsWith(`${anio}-`)) throw new Error(`"${f.titulo}" tiene una fecha que no es de ${anio}: ${f.fecha}`);
    return {
      ambito: "nacional",
      institucion_id: null, // el trigger de la tabla lo exige para el ámbito nacional
      profesor_id: null,
      tipo: "feriado",
      titulo: f.titulo,
      descripcion: [f.clase, f.nota].filter(Boolean).join(". ").replace(/\.\.$/, "."),
      // Todo el día (de 00:00 a 23:59:59, hora argentina); Carnaval dura dos días.
      fecha_inicio: instanteArgentina(f.fecha, "00:00"),
      fecha_fin: finDelDiaArgentina(f.hasta ?? f.fecha),
    };
  });
}

/** Condición "feriados nacionales de ese año" para las consultas. */
const delAnio = (anio) => ({
  ambito: "nacional",
  tipo: "feriado",
  fecha_inicio: { gte: instanteArgentina(`${anio}-01-01`, "00:00"), lte: finDelDiaArgentina(`${anio}-12-31`) },
});

/** "2026-02-16|Carnaval|..." de cada fila, ordenado: para saber si la base ya está al día. */
const firma = (filas) =>
  filas
    .map((f) => [diaEnArgentina(f.fecha_inicio), diaEnArgentina(f.fecha_fin), f.titulo, f.descripcion ?? ""].join("|"))
    .sort()
    .join("\n");

/** Reemplaza los feriados nacionales de `anio` por la lista. Todo o nada. Devuelve { borrados, cargados }. */
export async function cargarFeriados(anio) {
  const filas = filasDelAnio(anio);
  const [borrados, cargados] = await prisma.$transaction([
    prisma.eventos.deleteMany({ where: delAnio(anio) }),
    prisma.eventos.createMany({ data: filas }),
  ]);
  return { borrados: borrados.count, cargados: cargados.count };
}

/**
 * Al arrancar el backend: para cada año de FERIADOS, si la base no tiene
 * exactamente esa lista, la carga. Si ya está al día, no escribe nada.
 * Nunca tira: registra el error y la API sigue funcionando.
 */
export async function asegurarFeriados() {
  for (const anio of Object.keys(FERIADOS).map(Number)) {
    try {
      const esperadas = filasDelAnio(anio);
      const actuales = await prisma.eventos.findMany({
        where: delAnio(anio),
        select: { titulo: true, descripcion: true, fecha_inicio: true, fecha_fin: true },
      });
      if (firma(actuales) === firma(esperadas)) continue;
      const { cargados } = await cargarFeriados(anio);
      console.log(`[feriados] ${anio}: ${cargados} feriados nacionales cargados en el calendario`);
    } catch (error) {
      console.error(`[feriados] no se pudieron cargar los de ${anio}:`, error.message);
    }
  }
}
