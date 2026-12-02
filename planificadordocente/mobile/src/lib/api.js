/**
 * CLIENTE HTTP
 * -----------------------------------------------------------------------------
 * Un solo lugar por el que salen todos los pedidos a la API. Concentrarlo acá
 * evita el error clásico del proyecto: mandar el token a mano en cada pantalla
 * y que se olvide en alguna.
 *
 * LA FORMA DE LA RESPUESTA SE NORMALIZA ACÁ
 * La API devuelve el usuario crudo: `{ id, email, tipo, perfil }`, con el nombre
 * adentro de `perfil` y el tipo como `profesor|institucion|superadmin`. Las
 * pantallas consumen una forma normalizada con `nombre` al tope y los roles ya
 * en español. Que la API cambie su contrato no debería obligar a tocar cada
 * pantalla: el punto exacto donde se absorbe esa diferencia es este archivo.
 */

import { API_URL } from "./config.js";
import { guardarToken, leerToken, limpiarSesion } from "../modules/auth/sesion.js";

/**
 * ERROR DE API
 * -----------------------------------------------------------------------------
 * `fetch` no lanza error cuando el servidor responde 401 o 500: solo lanza
 * cuando no hubo respuesta (API apagada, sin wifi, DNS roto). Mezclar las dos
 * cosas en un solo error obliga a las pantallas a mirar `error.status` o
 * `error.esRed`, que es frágil.
 *
 * Con esta clase se separan de entrada:
 *   - los errores HTTP, que traen el mensaje del backend ya en español
 *   - los errores de red, que son un problema del dispositivo
 */
export class ErrorDeApi extends Error {
  constructor(mensaje, { status = null, cuerpo = null } = {}) {
    super(mensaje);
    this.name = "ErrorDeApi";
    this.status = status;
    this.cuerpo = cuerpo;
    this.esRed = false;
  }
}

export class ErrorDeRed extends Error {
  constructor(mensaje, causa) {
    super(mensaje);
    this.name = "ErrorDeRed";
    this.esRed = true;
    this.causa = causa;
  }
}

/**
 * AVISO DE SESIÓN CADUCADA
 * -----------------------------------------------------------------------------
 * Cuando la API responde 401 no hay nada que reintentar: la API emite un único
 * JWT, sin refresh token, así que no existe la operación de renovarla. Este
 * cliente no sabe de pantallas, entonces avisa por acá y el contexto de sesión
 * (que sí sabe de pantallas) baja a ANONIMO.
 */
let alCaducarLaSesion = null;

export function avisarSiCaducaLaSesion(fn) {
  alCaducarLaSesion = fn;
  return () => {
    alCaducarLaSesion = null;
  };
}

/**
 * PEDIDO CRUDO
 * -----------------------------------------------------------------------------
 * Habla con la API sin saber nada de sesión. Sirve para el login, que va sin
 * `Authorization`, y para todo lo demás, que va con el token.
 */
async function pedirCrudo(ruta, { metodo = "GET", cuerpo = null, token = null } = {}) {
  const cabeceras = { Accept: "application/json" };
  if (cuerpo !== null) cabeceras["Content-Type"] = "application/json";
  if (token) cabeceras.Authorization = `Bearer ${token}`;

  let respuesta;
  try {
    respuesta = await fetch(`${API_URL}${ruta}`, {
      method: metodo,
      headers: cabeceras,
      body: cuerpo === null ? undefined : JSON.stringify(cuerpo),
    });
  } catch (error) {
    // No hubo respuesta. Casi siempre es la API apagada o el celular sin datos,
    // así que el mensaje ayuda a diagnosticar sin culpar al usuario por su
    // contraseña.
    throw new ErrorDeRed(
      "No se pudo conectar con el servidor. Revisá que la API esté encendida y que el celular tenga conexión.",
      error,
    );
  }

  // Un 204 o un error sin cuerpo no es JSON: JSON.parse tiraría y perderíamos el
  // status, que es lo interesante.
  const texto = await respuesta.text();
  let cuerpoRespuesta = null;
  if (texto) {
    try {
      cuerpoRespuesta = JSON.parse(texto);
    } catch {
      cuerpoRespuesta = { error: texto };
    }
  }

  if (!respuesta.ok) {
    // El backend responde siempre `{ ok: false, error: "..." }` (ver app.js y
    // auth.routes.js), pero el middleware de errores de Express puede devolver
    // algo distinto si algo se rompe antes, así que el fallback no es de sobra.
    throw new ErrorDeApi(cuerpoRespuesta?.error ?? `Error ${respuesta.status}`, {
      status: respuesta.status,
      cuerpo: cuerpoRespuesta,
    });
  }

  return cuerpoRespuesta;
}

/**
 * PEDIDO CON AUTENTICACIÓN
 * -----------------------------------------------------------------------------
 * Al recibir 401 NO reintenta. No hay refresh token contra el cuál reintentar, y
 * un reintento con el mismo token vencido solo suma latencia antes de fallar.
 * Lo que hace es limpiar la sesión y avisarle al contexto, que es quien puede
 * reaccionar mostrando el login.
 *
 * Un error de red NO se propaga como sesión caída: si el docente está en el
 * campo sin señal, no tiene sentido echarlo de la app. Se deja pasar y cada
 * pantalla decide qué mostrar.
 */
export async function apiRequest(ruta, opciones = {}) {
  const { metodo = "GET", cuerpo = null, requiereAuth = true } = opciones;

  try {
    return await pedirCrudo(ruta, {
      metodo,
      cuerpo,
      token: requiereAuth ? leerToken() : null,
    });
  } catch (error) {
    const caducar = error instanceof ErrorDeApi && error.status === 401;

    if (!requiereAuth || !caducar) throw error;

    // El token venció, fue revocado, o la cuenta se dio de baja. Se borra y se
    // avisa: la próxima pantalla va a ver ANONIMO.
    await limpiarSesion();
    alCaducarLaSesion?.();
    throw error;
  }
}

/**
 * NORMALIZAR EL USUARIO
 * -----------------------------------------------------------------------------
 * Traduce la respuesta del backend a la forma que usan las pantallas.
 *
 * Lo que llega:
 *   { id, email, tipo, perfil }
 *   perfil = { profesorId, nombre: "Ana Gómez" }   → profesor
 *   perfil = { institucionId, nombre: "Escuela 12" } → institucion
 *   perfil = { nombre: "Superadministrador" }        → superadmin
 *   perfil = null                                     → cuenta sin perfil
 *
 * Lo que sale:
 *   { id, email, nombre, tipo, etiquetaTipo, debeCambiarPassword }
 *
 * El nombre va en `perfil.nombre` porque el backend ya lo trae concatenado
 * ("Ana Gómez"). No se lo parte en nombres y apellidos: el dato de la v2 es una
 * sola columna y fingir una separación sería inventar precisión que no está.
 */
export function normalizarUsuario(crudo) {
  if (!crudo) return null;

  return {
    id: crudo.id,
    email: crudo.email ?? null,
    // `perfil.nombre`, con el nombre del superadmin como respaldo si el perfil
    // viniera vacío. Un usuario sin perfil no es un error de la API: la tabla
    // simplemente todavía no tiene fila.
    nombre: crudo.perfil?.nombre ?? NOMBRE_SIN_PERFIL[crudo.tipo] ?? null,
    tipo: crudo.tipo ?? null,
    etiquetaTipo: ETIQUETAS_DE_TIPO[crudo.tipo] ?? "Cuenta",
    /**
     * La regla de negocio dice que una cuenta invitationada con contraseña
     * temporal va primero a cambiarla. La v2 todavía no manda este campo, así
     * que queda siempre en false y el estado DEBE_CAMBIAR_PASSWORD no se
     * dispara. Cuando la API lo incluya, la pantalla de cambio ya está
     * escrita y empieza a andar sola: el nombre del campo no se va a tocar.
     */
    debeCambiarPassword: crudo.debe_cambiar_password === true,
  };
}

/** Cómo se lee cada tipo de cuenta en la interfaz. */
export const ETIQUETAS_DE_TIPO = {
  profesor: "Docente",
  institucion: "Institución",
  superadmin: "Superadministración",
};

const NOMBRE_SIN_PERFIL = {
  superadmin: "Superadministrador",
};

/**
 * LOGIN
 * -----------------------------------------------------------------------------
 * La API responde `{ ok: true, token, usuario }`. El token es un JWT único de
 * `JWT_EXPIRA` (8h por defecto), no un access token corto: se guarda tal cual.
 */
export async function login(email, password) {
  const datos = await pedirCrudo("/auth/login", {
    metodo: "POST",
    cuerpo: { email, password },
  });

  if (!datos?.token) {
    // Si la API contestara 200 sin token, mandarlo a la app dejaría al docente
    // en una pantalla que parece cargada pero no tiene sesión. Mejor fallar acá.
    throw new ErrorDeApi("La respuesta del servidor no vino con token", { status: 500 });
  }

  await guardarToken(datos.token);

  return { usuario: normalizarUsuario(datos.usuario) };
}

/**
 * USUARIO ACTUAL
 * -----------------------------------------------------------------------------
 * `GET /auth/yo` es la operación que reemplaza al refresh token: es lo que
 * permite recuperar la sesión al abrir la app y revalidarla al volver del
 * segundo plano. El backend vuelve a leer la base, así que también sirve para
 * enterarse de que la cuenta se dio de baja.
 */
export async function obtenerUsuarioActual() {
  const datos = await apiRequest("/auth/yo", { requiereAuth: true });
  return normalizarUsuario(datos?.usuario);
}
