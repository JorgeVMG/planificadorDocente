import { memo } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { colores, espaciado, radio, sombra, tipografia } from "../lib/tema";

/**
 * BOTÓN
 * -----------------------------------------------------------------------------
 * Tres variantes: primario (la acción de la pantalla), secundario (acciones
 * terciarias) y peligro (borrar, cerrar sesión).
 *
 * El feedback de presionado se hace con `pressed`, que en Android baja la
 * opacidad y en iOS se ve como un cambio de tono. Se usa el pressed del
 * Pressable en vez de un estado propio con `setTimeout` porque con el timeout
 * el botón queda hundido si el dedo se sale del botón sin soltar.
 */
function Boton({
  titulo,
  onPress,
  variante = "primario",
  deshabilitado = false,
  cargando = false,
  anchoCompleto = true,
  icono: Icono,
  accessibilityHint,
  estilo,
}) {
  // Mientras carga, el botón está deshabilitado. Sin esto, un doble toque en
  // una pantalla lenta dispara dos requests de login.
  const inactivo = deshabilitado || cargando;

  return (
    <View style={anchoCompleto ? estilos.anchoCompleto : null}>
      <Pressable
        onPress={onPress}
        disabled={inactivo}
        accessibilityRole="button"
        accessibilityLabel={titulo}
        accessibilityHint={accessibilityHint}
        // iOS lee "botón, título" y no necesita el estado; en Android el
        // disabled no se anuncia solo, hay que ponerlo explícito.
        accessibilityState={{ disabled: inactivo, busy: cargando }}
        style={({ pressed }) => [
          estilos.base,
          estilos[variante],
          anchoCompleto && estilos.anchoCompleto,
          inactivo && estilos.inactivo,
          pressed && !inactivo && estilos.presionado,
          estilo,
        ]}
      >
        {cargando ? (
          <ActivityIndicator
            color={variante === "primario" ? colores.textoInvertido : colores.primario}
            size="small"
          />
        ) : (
          <>
            {Icono ? (
              <Icono color={variante === "primario" ? colores.textoInvertido : colores.primario} />
            ) : null}
            <Text style={[estilos.texto, estilos[`texto_${variante}`]]}>{titulo}</Text>
          </>
        )}
      </Pressable>
    </View>
  );
}

const estilos = StyleSheet.create({
  base: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: espaciado.sm,
    minHeight: 52,
    paddingHorizontal: espaciado.xl,
    borderRadius: radio.md,
    borderWidth: 1.5,
  },
  anchoCompleto: {
    width: "100%",
  },
  primario: {
    backgroundColor: colores.primario,
    borderColor: colores.primario,
    ...sombra.tarjeta,
  },
  secundario: {
    backgroundColor: "transparent",
    borderColor: colores.borde,
  },
  peligro: {
    backgroundColor: "transparent",
    borderColor: colores.borde,
  },
  inactivo: {
    backgroundColor: colores.deshabilitado,
    borderColor: colores.deshabilitado,
    opacity: 0.7,
  },
  // El pressed oscurece en vez de cambiar de tamaño: cambiar el tamaño mueve
  // todo lo que está abajo y en un formulario hace saltar el layout.
  presionado: {
    opacity: 0.85,
    transform: [{ scale: 0.985 }],
  },
  texto: {
    ...tipografia.cuerpoFuerte,
  },
  texto_primario: {
    color: colores.textoInvertido,
  },
  texto_secundario: {
    color: colores.primario,
  },
  texto_peligro: {
    color: colores.danger,
  },
});

export default memo(Boton);
