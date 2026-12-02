/**
 * PANTALLA DE ARRANQUE
 * -----------------------------------------------------------------------------
 * Se muestra mientras se recupera la sesión guardada en el keychain. Un
 * spinner en vez de la pantalla de login porque el usuario no siempre ve el
 * login: si la sesión sigue viva, va directo a su panel y mostrar "ingresá tu
 * contraseña" un segundo antes de sacárselo de la pantalla confunde.
 *
 * Las redirecciones las hace GuardiasDeRuta (ver _layout.js), no esta pantalla.
 *
 * Usa el mismo bloque de marca que el login a propósito. Es la única pantalla
 * que aparece siempre, y si se ve distinta a la que el usuario va a ver un
 * segundo después, el arranque se siente como una pantalla de carga genérica en
 * vez de como la propia app.
 */

import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Logo from "../components/Logo.js";
import { colores, espaciado, radio, tipografia } from "../lib/tema.js";

export default function PantallaDeArranque() {
  const insets = useSafeAreaInsets();

  return (
    <View style={estilos.contenedor}>
      <View style={[estilos.marca, { paddingTop: insets.top }]}>
        <View style={estilos.logoContenedor}>
          <Logo tamano={52} />
        </View>
        <Text style={estilos.nombre}>Mi Agenda</Text>
        <Text style={estilos.subtitulo}>Planificador Docente</Text>
      </View>

      <View style={estilos.carga}>
        <ActivityIndicator size="large" color={colores.primario} />
        <Text style={estilos.cargaTexto}>Recuperando tu sesión…</Text>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: {
    flex: 1,
    backgroundColor: colores.fondo,
  },
  marca: {
    alignItems: "center",
    backgroundColor: colores.primario,
    paddingTop: espaciado.xxxl * 2,
    paddingBottom: espaciado.xxxl,
  },
  logoContenedor: {
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    borderRadius: radio.lg,
    padding: espaciado.lg,
    marginBottom: espaciado.lg,
  },
  nombre: {
    ...tipografia.display,
    color: colores.textoInvertido,
  },
  subtitulo: {
    ...tipografia.secundario,
    color: "rgba(255, 255, 255, 0.85)",
    marginTop: espaciado.xs,
  },
  carga: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: espaciado.lg,
  },
  cargaTexto: {
    ...tipografia.detalle,
    color: colores.textoTenue,
  },
});
