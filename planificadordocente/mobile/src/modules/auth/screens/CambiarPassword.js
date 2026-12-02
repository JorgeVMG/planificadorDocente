/**
 * CAMBIAR CONTRASEÑA — PENDIENTE
 * -----------------------------------------------------------------------------
 * Esta pantalla NO está implementada todavía, y el proyecto dice explícitamente
 * por qué existe igual.
 *
 * Un docente que entra por invitación tiene `debe_cambiar_password = true` con
 * una contraseña temporal que conoce la institución. La regla de negocio dice
 * que ese usuario va primero a cambiar la clave, sin excepción. El estado
 * DEBE_CAMBIAR_PASSWORD y el guard en _layout.js ya están armados, así que
 * cuando se escriba esta pantalla lo único que hay que hacer es reemplazar el
 * cuerpo de abajo. No hay que tocar el login ni el contexto.
 *
 * Lo que falta es el endpoint `POST /auth/cambiar-password` del backend, que
 * tampoco existe todavía.
 */

import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Boton from "../../../components/Boton.js";
import Aviso from "../../../components/Aviso.js";
import { IconoAlerta, IconoSalir } from "../../../components/Icono.js";
import { useSesion } from "../contexto.js";
import { colores, espaciado, radio, sombra, tipografia } from "../../../lib/tema.js";

export default function PantallaDeCambiarPassword() {
  const { usuario, salir } = useSesion();
  const insets = useSafeAreaInsets();

  return (
    <ScrollView
      style={estilos.fondo}
      contentContainerStyle={[
        estilos.contenedor,
        { paddingTop: insets.top + espaciado.xl, paddingBottom: insets.bottom + espaciado.lg },
      ]}
    >
      <View style={estilos.tarjeta}>
        <View style={estilos.iconoContenedor}>
          <IconoAlerta color={colores.aviso} tamano={26} />
        </View>

        <Text style={estilos.titulo}>Tenés que cambiar tu contraseña</Text>
        <Text style={estilos.cuerpo}>
          {usuario?.nombre ? `${usuario.nombre}, tu` : "Tu"} cuenta todavía usa la
          contraseña temporal que te dio la institución.
        </Text>

        <Aviso
          texto="Esta pantalla todavía no está construida: falta el endpoint de cambio de contraseña en el backend. La API v2 todavía no manda el campo que la activa."
          tipo="aviso"
          estilo={estilos.aviso}
        />

        <Boton
          titulo="Cerrar sesión"
          onPress={salir}
          variante="secundario"
          icono={IconoSalir}
        />
      </View>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  fondo: {
    flex: 1,
    backgroundColor: colores.fondo,
  },
  contenedor: {
    flexGrow: 1,
    justifyContent: "center",
    padding: espaciado.lg,
  },
  tarjeta: {
    backgroundColor: colores.superficie,
    borderRadius: radio.lg,
    padding: espaciado.xl,
    ...sombra.elevada,
  },
  iconoContenedor: {
    alignSelf: "center",
    backgroundColor: colores.avisoFondo,
    borderRadius: radio.full,
    padding: espaciado.lg,
    marginBottom: espaciado.lg,
  },
  titulo: {
    ...tipografia.subtitulo,
    color: colores.texto,
    textAlign: "center",
    marginBottom: espaciado.md,
  },
  cuerpo: {
    ...tipografia.secundario,
    color: colores.textoSecundario,
    textAlign: "center",
    marginBottom: espaciado.xl,
  },
  aviso: {
    marginBottom: espaciado.xl,
  },
});
