/**
 * PANTALLA DE LOGIN
 * -----------------------------------------------------------------------------
 * Único punto de entrada a la app. No hay registro público: en este proyecto
 * ninguna cuenta se crea sola, el superadmin o una cuenta de institución dan de
 * alta a los docentes. Por eso esta pantalla no tiene link de "crear cuenta".
 *
 * Estructura visual, de arriba hacia abajo:
 *
 *   Bloque de marca   → de qué app es, en el único lugar con color saturado.
 *   Tarjeta           → la acción, sobre superficie blanca elevada.
 *   Pie               → dónde se está: versión y entorno.
 *
 * Un bloque de color arriba y gris en el resto no es decoración: dirige la
 * mirada al nombre de la app primero y al formulario después, que es el orden
 * en que se lee una pantalla de login. Y hace que un error de validación se
 * note, porque lo rojo aparece en el único lugar de la pantalla que es
 * blanco.
 *
 * Lo que hay que mirar acá:
 *   - la validación corre en el dispositivo, para no gastar un pedido ni un
 *     rate limit del backend con un formulario vacío
 *   - los errores se distinguen por tipo, porque "no pudimos conectarnos" y
 *     "tu contraseña está mal" llevan a acciones opuestas
 *   - el teclado tapa los campos, y el botón de entrar queda debajo
 *   - los dos campos se encadenan con refs, así que "next" del teclado salta
 *     del correo a la contraseña sin que el usuario tenga que apuntar
 */

import { useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Aviso from "../../../components/Aviso.js";
import Boton from "../../../components/Boton.js";
import Campo from "../../../components/Campo.js";
import Logo from "../../../components/Logo.js";
import { IconoAlerta, IconoCandado, IconoCorreo, IconoInfo } from "../../../components/Icono.js";
import { ErrorDeApi, ErrorDeRed } from "../../../lib/api.js";
import { useSesion } from "../contexto.js";
import { colores, espaciado, radio, sombra, tipografia } from "../../../lib/tema.js";
import Constants from "expo-constants";

export default function PantallaDeLogin() {
  const { entrar } = useSesion();
  const insets = useSafeAreaInsets();
  const refContrasena = useRef(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [aviso, setAviso] = useState(null);

  /**
   * Validación local. Sale temprano con el primer error, como una regla sola:
   * no tiene sentido mostrar cuatro errores de los cinco que puede ser.
   */
  function validar() {
    if (!email.trim()) {
      return { email: "Escribí tu correo." };
    }
    if (!email.includes("@") || !email.split("@")[1]?.includes(".")) {
      return { email: "El correo no parece válido." };
    }
    if (!password) {
      return { password: "Escribí tu contraseña." };
    }
    return {};
  }

  async function enviar() {
    if (cargando) return;

    setErrorGeneral(null);
    setAviso(null);

    const encontrados = validar();
    setErrores(encontrados);
    if (Object.keys(encontrados).length > 0) return;

    setCargando(true);
    try {
      await entrar(email.trim().toLowerCase(), password);
      // No hace falta navegar: GuardiasDeRuta ve el cambio de estado y
      // dirige al docente a su panel.
    } catch (error) {
      setErrorGeneral(mensajePara(error));
    } finally {
      setCargando(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        // En Android, sin esto, al subir y bajar el ScrollView con el teclado
        // abierto el contenido queda a medio camino y hay que arrastrar dos
        // veces para llegar al botón.
        keyboardDismissMode="on-drag"
      >
        {/* ------------------------------------------------ bloque de marca */}
        <View style={[styles.marca, { paddingTop: insets.top + espaciado.xxl }]}>
          <View style={styles.logoContenedor}>
            <Logo tamano={44} />
          </View>
          <Text style={styles.nombreMarca}>Mi Agenda</Text>
          <Text style={styles.describirMarca}>Planificador Docente</Text>
        </View>

        {/* ------------------------------------------------------- tarjeta */}
        <View style={styles.tarjeta}>
          <Text style={styles.tarjetaTitulo}>Ingresá a tu cuenta</Text>
          <Text style={styles.tarjetaSubtitulo}>
            Usá el correo y la contraseña que te entregó tu escuela.
          </Text>

          <Aviso texto={aviso} tipo="info" icono={IconoInfo} estilo={styles.avisoArriba} />
          <Aviso texto={errorGeneral} icono={IconoAlerta} />

          <Campo
            etiqueta="Correo electrónico"
            placeholder="nombre@escuela.edu.ar"
            icono={IconoCorreo}
            tipo="email"
            value={email}
            onChangeText={(texto) => {
              setEmail(texto);
              if (errores.email) setErrores((e) => ({ ...e, email: undefined }));
            }}
            autoComplete="email"
            error={errores.email}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => refContrasena.current?.focus()}
          />

          <Campo
            ref={refContrasena}
            etiqueta="Contraseña"
            placeholder="Tu contraseña"
            icono={IconoCandado}
            tipo="contrasena"
            value={password}
            onChangeText={(texto) => {
              setPassword(texto);
              if (errores.password) setErrores((e) => ({ ...e, password: undefined }));
            }}
            autoComplete="current-password"
            error={errores.password}
            returnKeyType="go"
            submitBehavior="blurAndSubmit"
            onSubmitEditing={enviar}
          />

          <Boton
            titulo="Ingresar"
            onPress={enviar}
            cargando={cargando}
            accessibilityHint="Entra con tu correo y contraseña"
          />

          <Pressable
            onPress={() =>
              setAviso(
                "La recuperación de contraseña es por correo y todavía no está implementada. Hablá con el directivo de tu escuela.",
              )
            }
            style={({ pressed }) => [styles.ayuda, pressed && styles.ayudaPresionada]}
            accessibilityRole="button"
            accessibilityLabel="Olvidé mi contraseña"
          >
            <Text style={styles.ayudaTexto}>¿Olvidaste tu contraseña?</Text>
          </Pressable>
        </View>

        {/* --------------------------------------------------------- pie */}
        <View style={[styles.pie, { paddingBottom: insets.bottom + espaciado.xl }]}>
          <Text style={styles.pieTexto}>
            {Constants.expoConfig?.version ?? "1.0.0"} · {ambiente()}
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/**
 * Traduce el error técnico a algo que el docente pueda resolver. El backend
 * manda sus propios mensajes en español, así que si hay mensaje del servidor se
 * respeta; acá solo se decide qué mostrar cuando no lo hay o cuando el problema
 * no fue del servidor.
 */
function mensajePara(error) {
  if (error instanceof ErrorDeRed) {
    return error.message;
  }

  if (error instanceof ErrorDeApi) {
    switch (error.status) {
      case 401:
        // No se distingue "usuario inexistente" de "contraseña incorrecta": con
        // el mensaje exacto se puede enumerar qué correos tienen cuenta.
        return "El correo o la contraseña no son correctos.";
      case 403:
        return error.cuerpo?.error ?? "Tu cuenta no tiene acceso a la aplicación.";
      default:
        return error.message;
    }
  }

  return "Ocurrió un error inesperado. Intentá de nuevo.";
}

/**
 * Muestra contra qué API está hablando la app. Aparece en el login, que es la
 * única pantalla que se ve siempre, sin sesión: es donde más fácil sale pensar
 * que "no funciona" cuando en realidad el .env apunta al puerto equivocado.
 */
function ambiente() {
  const url = process.env.EXPO_PUBLIC_API_URL ?? "";
  if (url.includes(":4001")) return "modo prueba";
  if (url.includes(":4000")) return "servidor local";
  return "sin configurar";
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colores.fondo,
  },
  scroll: {
    flexGrow: 1,
  },

  marca: {
    alignItems: "center",
    backgroundColor: colores.primario,
    paddingBottom: espaciado.xxxl,
    paddingHorizontal: espaciado.xl,
  },
  logoContenedor: {
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    borderRadius: radio.lg,
    padding: espaciado.lg,
    marginBottom: espaciado.lg,
  },
  nombreMarca: {
    ...tipografia.display,
    color: colores.textoInvertido,
  },
  describirMarca: {
    ...tipografia.secundario,
    color: "rgba(255, 255, 255, 0.85)",
    marginTop: espaciado.xs,
  },

  tarjeta: {
    backgroundColor: colores.superficie,
    borderRadius: radio.xl,
    marginHorizontal: espaciado.lg,
    // Sube la tarjeta sobre el bloque de marca: el solapamiento es lo que hace
    // que las dos zonas se lean como una sola pantalla y no como dos bloques
    // pegados.
    marginTop: -espaciado.xxl,
    padding: espaciado.xl,
    ...sombra.elevada,
  },
  tarjetaTitulo: {
    ...tipografia.titulo,
    color: colores.texto,
  },
  tarjetaSubtitulo: {
    ...tipografia.secundario,
    color: colores.textoSecundario,
    marginTop: espaciado.xs,
    marginBottom: espaciado.xl,
  },
  avisoArriba: {
    marginBottom: espaciado.lg,
  },

  ayuda: {
    marginTop: espaciado.lg,
    paddingVertical: espaciado.md,
    borderRadius: radio.sm,
    alignItems: "center",
  },
  ayudaPresionada: {
    opacity: 0.6,
  },
  ayudaTexto: {
    ...tipografia.secundario,
    color: colores.primario,
    fontWeight: "600",
  },

  pie: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
    paddingTop: espaciado.xl,
  },
  pieTexto: {
    ...tipografia.micro,
    color: colores.textoTenue,
  },
});
