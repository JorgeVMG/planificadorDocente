/**
 * CLIENTE DE BASE DE DATOS
 * -----------------------------------------------------------------------------
 * Este archivo crea UNA sola instancia de PrismaClient para toda la aplicación
 * y la exporta. Todos los servicios importan esta misma instancia.
 *
 * ¿Por qué una sola? Cada `new PrismaClient()` abre su propio pool de conexiones
 * contra MariaDB. Si cada módulo creara la suya, con nodemon reiniciando a cada
 * guardado terminaríamos con decenas de pools abiertos y la base rechazando
 * conexiones ("Too many connections").
 *
 * El cliente se genera con `npx prisma generate` a partir de prisma/schema.prisma,
 * y ese schema NO se escribe a mano: sale de `npx prisma db pull`, que lee la
 * estructura real de la base. La fuente de verdad es docs/schema-mysql.sql.
 */

import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient({
  // "query" agregaría cada SELECT a la consola: útil para depurar algo puntual,
  // insoportable en el día a día. Se activa temporalmente cuando hace falta.
  log: ["warn", "error"],
});
