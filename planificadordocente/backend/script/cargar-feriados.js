/**
 * CARGAR FERIADOS NACIONALES A MANO
 * -----------------------------------------------------------------------------
 * Normalmente NO hace falta: el backend los carga solo al arrancar (ver
 * src/utils/feriados.js, donde está la lista y la fuente). Este script sirve
 * para forzar la carga sin levantar la API.
 *
 * CÓMO USARLO (parado en backend/, con XAMPP prendido)
 *   node script/cargar-feriados.js          → todos los años de la lista
 *   node script/cargar-feriados.js 2026     → solo ese año
 */

import "dotenv/config"; // carga DATABASE_URL antes de importar Prisma
import { prisma } from "../src/config/prisma.js";
import { FERIADOS, cargarFeriados } from "../src/utils/feriados.js";

async function main() {
  const pedido = process.argv[2];
  if (pedido && !/^\d{4}$/.test(pedido)) throw new Error("El año tiene que tener cuatro cifras. Ejemplo: node script/cargar-feriados.js 2026");
  const anios = pedido ? [Number(pedido)] : Object.keys(FERIADOS).map(Number);

  for (const anio of anios) {
    const { borrados, cargados } = await cargarFeriados(anio);
    console.log(`Feriados ${anio}: ${cargados} cargados${borrados ? ` (reemplazaron a ${borrados} que había)` : ""}.`);
  }
  console.log("Listo. Se ven en el Calendario de cada institución y en la Agenda de cada docente.");
}

main()
  .catch((error) => {
    console.error("No se pudieron cargar los feriados:", error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
