/**
 * SERVIDOR DE PRUEBA PARA LA APP MÓVIL
 * -----------------------------------------------------------------------------
 * Levanta una API falsa con la FORMA EXACTA de la v2 (backend/src/modules/auth/),
 * para ver la app funcionando sin depender de la base de datos.
 *
 * Por qué sigue existiendo aunque el backend ya tenga auth: porque en la PC de
 * la facultad, `npm start` en `backend/` necesita que Prisma llegue a MariaDB, y
 * si el XAMPP no está prendido no hay login. Con esto los dos pueden avanzar
 * juntos sin depender de la base.
 *
 * ⚠️ NO es parte de la aplicación. No se importa desde src/, no va a producción
 * y no reemplaza al backend. Cuando se pueda probar contra el backend real
 * (levantar XAMPP, `npx prisma generate`, `node script/crear-superadmin.js`),
 * este archivo se borra.
 *
 * Uso:
 *   node mock-server.mjs
 *   PORT=5000 node mock-server.mjs
 *
 * El 4001 es a propósito: el 4000 lo ocupa el backend real, y si este proceso
 * lo tomara no se podría levantar ninguno de los dos. Para usar el mock hay que
 * apuntar la app al 4001 en el .env:
 *
 *   EXPO_PUBLIC_API_URL="http://localhost:4001/api/v1"
 *
 * En un celu físico: EXPO_PUBLIC_API_URL="http://<IP-de-tu-PC>:4001/api/v1"
 */

import { createServer } from "node:http";
import { createHmac, randomUUID } from "node:crypto";

const PUERTO = Number(process.env.PORT ?? 4001);
const PREFIJO = "/api/v1";

/**
 * Vida del token, en milisegundos. Sale MUY corta a propósito (30s) para poder
 * ver el comportamiento que importa ahora que ya no hay refresh token: al
 * vencer, la app NO se renueva sola, sino que la próxima revalidación con
 * GET /auth/yo vuelve a caer en 401 y el docente va al login.
 *
 * Subilo a 8 * 60 * 60 * 1000 (el valor real, `JWT_EXPIRA`) para el caso normal.
 */
const VIDA_TOKEN_MS = Number(process.env.TOKEN_MS ?? 30_000);

/**
 * Cuentas de prueba, con la forma del enum `usuarios_tipo_usuario` de la v2.
 * La contraseña "temporal" activa `debe_cambiar_password`, para ver la pantalla
 * que bloquea el acceso. La v2 real todavía no manda ese campo: el mock sí, y
 * por lo tanto la app responde a algo que en producción todavía no llega.
 */
const CUENTAS = {
  "docente@escuela.edu.ar": {
    id: 1,
    email: "docente@escuela.edu.ar",
    password: "1234",
    tipo: "profesor",
    nombre: "Julián Tolosa",
    debe_cambiar_password: false,
  },
  "recien@escuela.edu.ar": {
    id: 2,
    email: "recien@escuela.edu.ar",
    password: "temporal",
    tipo: "profesor",
    nombre: "Marina Quiroga",
    debe_cambiar_password: true,
  },
  "institucion@escuela.edu.ar": {
    id: 3,
    email: "institucion@escuela.edu.ar",
    password: "1234",
    tipo: "institucion",
    nombre: "Escuela N.º 803",
    debe_cambiar_password: false,
  },
  "superadmin@agenda.edu.ar": {
    id: 4,
    email: "superadmin@agenda.edu.ar",
    password: "1234",
    tipo: "superadmin",
    nombre: "Superadministrador",
    debe_cambiar_password: false,
  },
};

/**
 * Token firmado, con la misma forma que un JWT: tres partes separadas por
 * puntos, la tercera siendo el HMAC de las dos primeras. No es un JWT real
 * (no hay base64url ni `alg`), pero tiene la misma estructura y la misma
 * expiración, así que la app lo maneja sin saber que es un mock.
 *
 * El objetivo no es criptografía: es que el servidor sea el único que puede
 * decidir si un token sigue vivo, que es lo que define a un JWT.
 */
const SECRETO = "mock-no-es-el-secreto-real";

function firmar(datos) {
  const cuerpo = Buffer.from(JSON.stringify(datos)).toString("base64url");
  const firma = createHmac("sha256", SECRETO).update(cuerpo).digest("base64url");
  return `${cuerpo}.${firma}`;
}

function verificar(token) {
  const partes = String(token ?? "").split(".");
  if (partes.length !== 2) return null;

  const esperado = createHmac("sha256", SECRETO).update(partes[0]).digest("base64url");
  if (esperado !== partes[1]) return null;

  try {
    const datos = JSON.parse(Buffer.from(partes[0], "base64url").toString("utf8"));
    if (datos.exp < Date.now()) return null;
    return datos;
  } catch {
    return null;
  }
}

function leerCuerpo(req) {
  return new Promise((resolve, reject) => {
    let crudo = "";
    req.on("data", (trozo) => {
      crudo += trozo;
      if (crudo.length > 10_000) {
        reject(new Error("cuerpo demasiado grande"));
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        resolve(crudo ? JSON.parse(crudo) : {});
      } catch {
        reject(new Error("JSON inválido"));
      }
    });
    req.on("error", reject);
  });
}

function responder(res, status, cuerpo) {
  const texto = JSON.stringify(cuerpo);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(texto),
    "Access-Control-Allow-Origin": "*",
  });
  res.end(texto);
}

/**
 * El usuario crudo, idéntico al que arma `armarUsuarioPublico` en
 * `auth.service.js`: `{ id, email, tipo, perfil }`, con el nombre adentro de
 * `perfil` y el perfil según el tipo.
 *
 * ÚNICA diferencia con el backend real: se agrega `debe_cambiar_password`, que
 * la v2 todavía no manda. Sin esto la pantalla de cambio de contraseña sería
 * imposible de probar desde el mock, porque el campo nunca llegaría. Cuando la
 * API real lo incluya, esta línea pasa a ser redundante y se puede borrar.
 */
function usuarioPublico(cuenta) {
  const base = {
    id: cuenta.id,
    email: cuenta.email,
    tipo: cuenta.tipo,
    debe_cambiar_password: cuenta.debe_cambiar_password,
  };

  if (cuenta.tipo === "profesor") {
    return { ...base, perfil: { profesorId: cuenta.id * 10, nombre: cuenta.nombre } };
  }
  if (cuenta.tipo === "institucion") {
    return { ...base, perfil: { institucionId: cuenta.id * 10, nombre: cuenta.nombre } };
  }
  return { ...base, perfil: { nombre: cuenta.nombre } };
}

const servidor = createServer((req, res) => {
  // Un pedido mal formado no puede tumbar el servidor: si el proceso muere se
  // cae la sesión de la app en medio de una prueba y no se entiende por qué.
  manejar(req, res).catch((error) => {
    console.error("[mock] error no controlado:", error);
    if (!res.headersSent) {
      responder(res, 500, { ok: false, error: "Error interno del servidor" });
    }
  });
});

async function manejar(req, res) {
  const { pathname } = new URL(req.url, `http://localhost:${PUERTO}`);
  const metodo = req.method;

  if (metodo === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type,Authorization",
    });
    res.end();
    return;
  }

  if (metodo === "GET" && pathname === `${PREFIJO}/salud`) {
    responder(res, 200, { ok: true, servicio: "MOCK (no es el backend real)" });
    return;
  }

  if (metodo === "POST" && pathname === `${PREFIJO}/auth/login`) {
    const { email, password } = await leerCuerpo(req);

    // La API real valida con Zod y devuelve 400 con el detalle de qué campo
    // falló. El mock lo repite para que se pueda ver ese camino también.
    const faltantes = [];
    if (typeof email !== "string" || !email) faltantes.push({ campo: "email", mensaje: "Ingresá un email válido" });
    if (typeof password !== "string" || !password) faltantes.push({ campo: "password", mensaje: "Ingresá la contraseña" });
    if (faltantes.length > 0) {
      responder(res, 400, { ok: false, error: "Datos inválidos", campos: faltantes });
      return;
    }

    const cuenta = CUENTAS[email.toLowerCase()];

    // Mismo mensaje para "no existe" y "clave incorrecta", igual que la API
    // real: no se confirma a nadie qué correos tienen cuenta.
    if (!cuenta || cuenta.password !== password) {
      responder(res, 401, { ok: false, error: "Email o contraseña incorrectos" });
      return;
    }

    const token = firmar({
      jti: randomUUID(),
      sub: cuenta.id,
      tipo: cuenta.tipo,
      exp: Date.now() + VIDA_TOKEN_MS,
    });

    console.log(`[mock] login de ${email} (${cuenta.tipo})`);
    responder(res, 200, { ok: true, token, usuario: usuarioPublico(cuenta) });
    return;
  }

  if (metodo === "GET" && pathname === `${PREFIJO}/auth/yo`) {
    const [, token] = (req.headers.authorization ?? "").split(" ");
    const datos = verificar(token);

    if (!datos) {
      responder(res, 401, { ok: false, error: "Token inválido o vencido" });
      return;
    }

    const cuenta = Object.values(CUENTAS).find((c) => c.id === datos.sub);
    if (!cuenta) {
      responder(res, 401, { ok: false, error: "La cuenta no existe o está inactiva" });
      return;
    }

    console.log(`[mock] GET /auth/yo de ${cuenta.email}`);
    responder(res, 200, { ok: true, usuario: usuarioPublico(cuenta) });
    return;
  }

  responder(res, 404, { ok: false, error: `No existe la ruta ${metodo} ${pathname}` });
}

servidor.listen(PUERTO, () => {
  console.log(`[mock] escuchando en http://localhost:${PUERTO}${PREFIJO}`);
  console.log(`[mock] el token expira en ${VIDA_TOKEN_MS / 1000}s (no hay refresh token)`);
  console.log("[mock] cuentas:");
  for (const cuenta of Object.values(CUENTAS)) {
    const marca = cuenta.debe_cambiar_password ? "  (bloquea el acceso)" : "";
    console.log(`[mock]   ${cuenta.email} / ${cuenta.password}  [${cuenta.tipo}]${marca}`);
  }
});
