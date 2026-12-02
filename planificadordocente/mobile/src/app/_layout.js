/**
 * LAYOUT RAÍZ
 * -----------------------------------------------------------------------------
 * Monta los proveedores y el navigator, y aplica las reglas de a quién le
 * corresponde ver cada pantalla.
 *
 * Las reglas están en un único componente (GuardiasDeRuta) en vez de
 * repetidas en cada pantalla. Repetirlas es como se filtran las pantallas: hoy
 * nadie se acuerda de chequear "si soy docente, no mostrar el panel de
 * school's directorio", y el problema aparece en la revisión de la carrera.
 *
 * En el frontend web esto se resuelve con middleware.js; acá el equivalente es
 * este componente, porque Expo Router no tiene middleware de servidor.
 */

import { Stack, usePathname, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ESTADO, ProveedorDeSesion, useSesion } from "../modules/auth/contexto.js";
import { Notifications, registrarDispositivoPush, rutaDeRespuestaPush } from "../modules/notificaciones/push.js";

export default function LayoutRaiz() {
  return (
    <SafeAreaProvider>
      <ProveedorDeSesion>
        <Stack screenOptions={{ headerShown: false, animation: "fade" }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="login" />
          <Stack.Screen name="cambiar-password" />
          <Stack.Screen name="inicio" />
          <Stack.Screen name="(docente)" />
        </Stack>
        <GuardiasDeRuta />
        <RegistroDePush />
        <BarraDeEstado />
      </ProveedorDeSesion>
    </SafeAreaProvider>
  );
}

/** Registra el teléfono con la sesión activa y abre el destino al tocar un aviso. */
function RegistroDePush() {
  const { estado, usuario } = useSesion();
  const router = useRouter();
  const usuarioId = usuario?.id;
  const tipoUsuario = usuario?.tipo;

  useEffect(() => {
    if (
      estado !== ESTADO.AUTENTICADO ||
      !usuarioId ||
      (tipoUsuario !== "profesor" && tipoUsuario !== "institucion")
    ) return undefined;

    let montado = true;
    const abrirAviso = (respuesta) => {
      if (montado) router.push(rutaDeRespuestaPush(respuesta));
    };
    const suscripcion = Notifications.addNotificationResponseReceivedListener(abrirAviso);

    (async () => {
      try {
        const respuestaInicial = await Notifications.getLastNotificationResponseAsync();
        if (montado && respuestaInicial) {
          abrirAviso(respuestaInicial);
          await Notifications.clearLastNotificationResponseAsync();
        }
        await registrarDispositivoPush();
      } catch (error) {
        console.warn("[push] No se pudo preparar el registro de notificaciones:", error?.message);
      }
    })();

    const cambioToken = Notifications.addPushTokenListener((token) => {
      if (montado) {
        registrarDispositivoPush(token).catch((error) =>
          console.warn("[push] No se pudo actualizar el token:", error?.message)
        );
      }
    });

    return () => {
      montado = false;
      suscripcion.remove();
      cambioToken.remove();
    };
  }, [estado, router, tipoUsuario, usuarioId]);

  return null;
}

/**
 * La barra de estado cambia de color según la pantalla: sobre el bloque azul de
 * marca (arranque y login) tiene que ir texto claro, y sobre el fondo gris de
 * las pantallas de sesión, texto oscuro. Con un `style` fijo, una de las dos
 * queda ilegible: barra blanca con texto blanco, o barra azul con texto negro.
 *
 * Son los únicos dos casos que hay hoy. Si se agrega una pantalla con fondo
 * oscuro, hay que sumarla acá.
 */
function BarraDeEstado() {
  const ruta = usePathname();
  const sobreMarca = ruta === "/" || ruta === "/login";
  return <StatusBar style={sobreMarca ? "light" : "dark"} />;
}

/**
 * A dónde tiene que estar cada estado de sesión.
 */
function destinoPara(estado, usuario) {
  switch (estado) {
    case ESTADO.ANONIMO:
      return "/login";
    case ESTADO.DEBE_CAMBIAR_PASSWORD:
      return "/cambiar-password";
    default:
      return usuario?.tipo === "profesor" ? "/docente" : "/inicio";
  }
}

function GuardiasDeRuta() {
  const { estado, usuario } = useSesion();
  const segmentos = useSegments();
  const router = useRouter();

  useEffect(() => {
    // Mientras se recupera la sesión no se redirige a ninguna parte: la
    // pantalla índice es la que muestra el spinner.
    if (estado === ESTADO.REVIVANDO) return;

    const pantalla = segmentos[0];
    const permitidas = pantallaPermitida(estado, usuario);

    if (!permitidas.includes(pantalla)) {
      router.replace(destinoPara(estado, usuario));
    }
  }, [estado, segmentos, router, usuario]);

  return null;
}

/**
 * Qué pantallas puede ver cada estado.
 *
 * `index` NO está en ninguna lista a propósito: es el splash, y el splash solo
 * tiene sentido mientras se decide. En cuanto el estado está resuelto, el
 * guard manda a la pantalla que corresponda. Si `index` quedara permitido, al
 * abrir la app por primera vez (estado ANONIMO sobre la ruta index) no habría
 * redirección y el docente quedaría mirando el spinner para siempre.
 */
function pantallaPermitida(estado, usuario) {
  if (estado === ESTADO.ANONIMO) return ["login"];
  if (estado === ESTADO.DEBE_CAMBIAR_PASSWORD) return ["cambiar-password"];
  return usuario?.tipo === "profesor" ? ["(docente)"] : ["inicio"];
}
