/**
 * PUNTO DE ENTRADA DEL BACKEND
 * -----------------------------------------------------------------------------
 * Único archivo que abre el puerto. Toma la app ya configurada en app.js y la
 * pone a escuchar.
 *
 * Se arranca con:
 *   npm run dev    → con nodemon, reinicia solo al guardar (desarrollo)
 *   npm start      → node a secas (producción)
 */

// Carga las variables de backend/.env en process.env. Tiene que ejecutarse
// ANTES que cualquier import que las use: los imports de ESM se resuelven en
// orden, y config/prisma.js necesita DATABASE_URL ya cargada.
import "dotenv/config";

import app from "./app.js";
import { procesarRecordatorios } from "./modules/docente/recordatorios.service.js";
import { asegurarFeriados } from "./utils/feriados.js";

// Sin clave para firmar tokens, el login respondería 500 recién cuando alguien
// intente entrar. Mejor cortar al arrancar, con un mensaje que diga qué falta.
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.startsWith("pegá")) {
  console.error(
    "[config] Falta JWT_SECRET en backend/.env. Generá una con:\n" +
      "  node -e \"console.log(require('crypto').randomBytes(48).toString('hex'))\""
  );
  process.exit(1);
}

// El puerto sale del .env. El 4000 es el respaldo por si la variable falta;
// 3000 está ocupado por el frontend de Next.
const PORT = process.env.PORT ?? 4000;

app.listen(PORT, () => {
  console.log(`API escuchando en http://localhost:${PORT}`);

  // Feriados nacionales en el calendario: si la base no tiene la lista de
  // src/utils/feriados.js, se carga ahora. Si ya está al día, no hace nada.
  asegurarFeriados();

  // Recordatorios de contenidos a preparar (requisito "personalizar
  // notificaciones"): una pasada al arrancar y después cada hora. Cada pasada
  // es segura de repetir: el índice único de la base evita duplicados.
  // RECORDATORIOS_MINUTOS=0 en el .env los apaga (por ejemplo, para pruebas).
  const minutos = Number(process.env.RECORDATORIOS_MINUTOS ?? 60);
  if (minutos > 0) {
    procesarRecordatorios();
    setInterval(procesarRecordatorios, minutos * 60 * 1000);
  }
});
