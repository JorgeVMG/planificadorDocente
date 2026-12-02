/**
 * CONTEXTO DE SESIÓN
 * -----------------------------------------------------------------------------
 * Un único lugar que sabe si hay alguien adentro, quién es, y si hay que
 * revalidar la sesión contra la API. Las pantallas leen de acá; nadie debería
 * leer SecureStore ni llamar a /auth/yo por su cuenta.
 *
 * CÓMO SE MANTIENE VIVA LA SESIÓN
 * No hay refresh token (ver modules/auth/sesion.js): la API emite un único JWT de 8
 * horas. Entonces la sesión no se renueva, se **revalida**. En dos momentos:
 *
 *   1. Al abrir la app: se lee el token del keychain y se consulta /auth/yo.
 *   2. Al volver del segundo plano: se vuelve a consultar /auth/yo.
 *
 * El segundo importa más de lo que parece. El docente cierra la app en el
 * colectivo, se baja en otra parada y la reabre: si el JWT venció justo ahí, la
 * primera pantalla que abra falla con 401 y lo expulsa. Con la revalidación en
 * el `AppState`, esa pantalla ya tiene los datos y ni se entera del renewal.
 *
 * Y sirve para algo más: la API vuelve a leer la base en /auth/yo, así que una
 * cuenta dada de baja por un directivo se detecta en el próximo foreground, no
 * cuando el docente intente hacer algo.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";

import {
  ErrorDeApi,
  ErrorDeRed,
  avisarSiCaducaLaSesion,
  login,
  obtenerUsuarioActual,
} from "../../lib/api.js";
import { cargarTokenGuardado, limpiarSesion } from "./sesion.js";
import { desregistrarDispositivoPush } from "../notificaciones/push.js";

/**
 * Estados posibles. Se nombran en vez de usar tres booleanos sueltos
 * (`cargando`, `autenticado`, `debeCambiar`) porque las combinaciones
 * imposibles aparecen solas: no se puede estar autenticado y sin usuario a la
 * vez, y en vez de defenderse de eso mejor es que el estado no lo permita.
 */
export const ESTADO = {
  REVIVANDO: "REVIVANDO",
  ANONIMO: "ANONIMO",
  AUTENTICADO: "AUTENTICADO",
  DEBE_CAMBIAR_PASSWORD: "DEBE_CAMBIAR_PASSWORD",
};

const ContextoSesion = createContext(null);

export function ProveedorDeSesion({ children }) {
  const [estado, setEstado] = useState(ESTADO.REVIVANDO);
  const [usuario, setUsuario] = useState(null);

  /**
   * Al abrir la app hay que preguntar a la API si el token guardado sigue
   * sirviendo. No alcanza con mirar si el token existe: puede haber vencido,
   * o la cuenta puede haberse dado de baja.
   *
   * `cancelado` evita el error clásico de setear estado en un componente que ya
   * se desarmó: el keychain y la red tardan, y si en el medio el usuario está
   * cerrando la app, el setState explotaría.
   */
  useEffect(() => {
    let cancelado = false;

    (async () => {
      const token = await cargarTokenGuardado();
      if (cancelado) return;

      if (!token) {
        setEstado(ESTADO.ANONIMO);
        return;
      }

      try {
        const usuarioActual = await obtenerUsuarioActual();
        if (cancelado) return;
        setUsuario(usuarioActual);
        setEstado(cuentaEstado(usuarioActual));
      } catch (error) {
        // Un token vencido o una cuenta dada de baja es lo más normal que
        // existe al abrir una app. No se avisa al usuario: se cae al login en
        // silencio.
        //
        // Un error de red NO borra la sesión: si la API está caída el token
        // puede seguir siendo válido, y echar al docente de la app por un
        // problema de red no corresponde. Se degrada a ANONIMO y la próxima
        // revalidación lo arregla.
        if (!(error instanceof ErrorDeRed)) {
          await limpiarSesion();
        }
        if (cancelado) return;
        setUsuario(null);
        setEstado(ESTADO.ANONIMO);
      }
    })();

    return () => {
      cancelado = true;
    };
  }, []);

  /**
   * La API puede dar la sesión por muerta en cualquier momento (el token
   * vencerió, o un usuario fue dado de baja). Esta pantalla se entera sola y
   * vuelve al login.
   */
  useEffect(() => {
    return avisarSiCaducaLaSesion(() => {
      setUsuario(null);
      setEstado(ESTADO.ANONIMO);
    });
  }, []);

  /**
   * Revalidar al volver del segundo plano. Va en un `useEffect` aparte, y no
   * dentro del de arranque, porque es un evento que pasa muchas veces en la
   * vida de la app.
   *
   * La revalidación NO pone la pantalla en REVIVANDO: el docente puede estar
   * mirando la lista de alumnos y, por haber leído una notificación, parpadearía
   * con un spinner sin motivo. Solo cambia el estado si la API dice que la
   * sesión ya no existe.
   */
  const revalidando = useRef(false);

  const revalidarAlVolver = useCallback(async () => {
    try {
      const usuarioActual = await obtenerUsuarioActual();
      setUsuario(usuarioActual);
      setEstado(cuentaEstado(usuarioActual));
    } catch (error) {
      // Un 401 ya bajó a ANONIMO por el aviso de `api.js`. Un error de red no
      // vale la pena interrumpir lo que el usuario está haciendo: se reintenta
      // en el próximo foreground.
      if (error instanceof ErrorDeApi && error.status === 401) return;
    } finally {
      revalidando.current = false;
    }
  }, []);

  useEffect(() => {
    // No hay sesión, o se está restaurando: no hay nada que revalidar. El
    // efecto de arranque se encarga.
    if (estado === ESTADO.ANONIMO || estado === ESTADO.REVIVANDO) return undefined;

    const suscripcion = AppState.addEventListener("change", (siguiente) => {
      // El listener solo dispara en transiciones, así que si llegó `active` es
      // porque la app estaba en `background` o `inactive`. El efecto de
      // arranque no se re-dispara por esto, porque no vuelve a registrarse.
      if (siguiente !== "active") return;
      // Android mata el proceso en background sin avisar, y la app puede volver
      // con la sesión dada de baja hace diez minutos. El `revalidando` evita que
      // dos foregrounds seguidos pisen la misma consulta.
      if (revalidando.current) return;
      revalidando.current = true;
      revalidarAlVolver();
    });

    return () => suscripcion.remove();
  }, [estado, revalidarAlVolver]);

  const entrar = useCallback(async (email, password) => {
    const { usuario: usuarioEntrante } = await login(email, password);
    setUsuario(usuarioEntrante);
    setEstado(cuentaEstado(usuarioEntrante));
    return usuarioEntrante;
  }, []);

  const salir = useCallback(async () => {
    await desregistrarDispositivoPush();
    await limpiarSesion();
    setUsuario(null);
    setEstado(ESTADO.ANONIMO);
  }, []);

  const valor = useMemo(
    () => ({ estado, usuario, entrar, salir, revalidar: revalidarAlVolver }),
    [estado, usuario, entrar, salir, revalidarAlVolver],
  );

  return <ContextoSesion.Provider value={valor}>{children}</ContextoSesion.Provider>;
}

/**
 * Un usuario con `debeCambiarPassword = true` (el que recibió una invitación
 * con contraseña temporal) no puede entrar al panel. La v2 todavía no manda ese
 * campo, así que la regla queda armada y dormida: cuando la API lo incluya, la
 * pantalla de cambio ya escrita empieza a andar sin tocar nada.
 */
function cuentaEstado(usuario) {
  if (!usuario) return ESTADO.ANONIMO;
  return usuario.debeCambiarPassword ? ESTADO.DEBE_CAMBIAR_PASSWORD : ESTADO.AUTENTICADO;
}

export function useSesion() {
  const contexto = useContext(ContextoSesion);
  if (!contexto) {
    throw new Error("useSesion se usó fuera de un ProveedorDeSesion");
  }
  return contexto;
}
