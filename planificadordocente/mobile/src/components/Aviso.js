import { memo } from "react";
import { StyleSheet, Text, View } from "react-native";

import { colores, espaciado, radio, tipografia } from "../lib/tema";

/**
 * AVISO
 * -----------------------------------------------------------------------------
 * Mensaje de una línea o dos sobre el estado de la pantalla: error del backend,
 * aviso de sesión, información.
 *
 * Se usa `accessibilityLiveRegion` porque casi siempre aparece *después* de que
 * el usuario apretó algo. Sin anuncio, quien usa TalkBack no se entera de que
 * el login falló y cree que el botón no hace nada.
 */
function Aviso({ texto, tipo = "error", icono: Icono, estilo }) {
  if (!texto) return null;

  const paleta = PALETAS[tipo] ?? PALETAS.error;

  return (
    <View
      style={[
        estilos.caja,
        { backgroundColor: paleta.fondo, borderColor: paleta.borde },
        estilo,
      ]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      {Icono ? <Icono color={paleta.texto} /> : null}
      <Text style={[estilos.texto, { color: paleta.texto }]}>{texto}</Text>
    </View>
  );
}

const PALETAS = {
  error: {
    fondo: colores.dangerFondo,
    borde: "#f5c6c2",
    texto: colores.dangerOscuro,
  },
  exito: {
    fondo: colores.successFondo,
    borde: "#b7e0c6",
    texto: colores.success,
  },
  info: {
    fondo: colores.primarioSuave,
    borde: colores.primarioBorde,
    texto: colores.primario,
  },
  aviso: {
    fondo: colores.avisoFondo,
    borde: "#ecd9a8",
    texto: colores.aviso,
  },
};

const estilos = StyleSheet.create({
  caja: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: espaciado.md,
    borderWidth: 1,
    borderRadius: radio.md,
    padding: espaciado.lg,
  },
  texto: {
    ...tipografia.secundario,
    flex: 1,
  },
});

export default memo(Aviso);
