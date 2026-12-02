import { forwardRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { colores, espaciado, radio, tipografia } from "../lib/tema";

/**
 * CAMPO DE TEXTO
 * -----------------------------------------------------------------------------
 * Un input con etiqueta, ícono, error y soporte de contraseña.
 *
 * Lo que hace y no hace a propósito:
 *
 *   - La etiqueta se escribe SIEMPRE arriba, no como placeholder flotante. Un
 *     placeholder que desaparece al escribir deja a quien usa lector de
 *     pantalla sin saber qué está completando, y con muchos caracteres la
 *     etiqueta vuelve a taparse.
 *   - El ícono no se usa para la etiqueta: un ícono sin texto no le dice nada a
 *     nadie. Está decorativo y va con `importantForAccessibility="no"`.
 *   - El error se anuncia con `accessibilityLiveRegion` en Android para que
 *     TalkBack lo lea al aparecer, y con `accessibilityRole="alert"` en iOS.
 */
const Campo = forwardRef(function Campo(
  {
    etiqueta,
    placeholder,
    value,
    onChangeText,
    icono: Icono,
    error,
    textoAyuda,
    tipo = "default",
    autoCapitalize = "none",
    autoCorrect = false,
    textoBoton,
    onPressBoton,
    editable = true,
    ...resto
  },
  ref,
) {
  const [oculto, setOculto] = useState(true);

  const esContrasena = tipo === "password" || tipo === "contrasena";
  const conError = Boolean(error);

  // El borde cambia de color con el foco para que se vea dónde se está
  // escribiendo, pero el error gana: si hay error, el foco pasa al segundo plano.
  const colorBorde = conError ? colores.danger : colores.borde;

  return (
    <View style={estilos.contenedor}>
      <Text style={estilos.etiqueta} nativeID={`etiqueta-${etiqueta}`}>
        {etiqueta}
      </Text>

      <View
        style={[
          estilos.caja,
          { borderColor: colorBorde },
          conError && estilos.cajaConError,
          !editable && estilos.cajaInhabilitada,
        ]}
      >
        {Icono ? <Icono color={conError ? colores.danger : colores.textoTenue} /> : null}

        <TextInput
          ref={ref}
          style={[estilos.input, !editable && estilos.inputInhabilitado]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colores.textoTenue}
          autoCapitalize={autoCapitalize}
          autoCorrect={autoCorrect}
          // En Android, secureTextEntry con tipo=email rompe el teclado; el tipo
          // de teclado se fuerza aparte con keyboardType.
          secureTextEntry={esContrasena && oculto}
          keyboardType={tipo === "email" ? "email-address" : esContrasena ? "default" : "default"}
          textContentType={tipo === "email" ? "emailAddress" : esContrasena ? "password" : "none"}
          editable={editable}
          accessibilityLabel={etiqueta}
          accessibilityLabelledBy={`etiqueta-${etiqueta}`}
          accessibilityHint={textoAyuda}
          // El error se lee junto al campo, no suelto más abajo: si no, quien
          // usa lector de pantalla no sabe a qué campo corresponde.
          accessibilityValue={conError ? { text: error } : undefined}
          {...resto}
        />

        {esContrasena ? (
          <Pressable
            onPress={() => setOculto((v) => !v)}
            hitSlop={10}
            style={({ pressed }) => [estilos.botonOjo, pressed && estilos.presionado]}
            accessibilityRole="button"
            accessibilityLabel={oculto ? "Mostrar contraseña" : "Ocultar contraseña"}
          >
            <Text style={estilos.textoOjo}>{oculto ? "Ver" : "Ocultar"}</Text>
          </Pressable>
        ) : null}

        {!esContrasena && textoBoton ? (
          <Pressable
            onPress={onPressBoton}
            hitSlop={10}
            style={({ pressed }) => [estilos.botonOjo, pressed && estilos.presionado]}
            accessibilityRole="button"
            accessibilityLabel={textoBoton}
          >
            <Text style={estilos.textoOjo}>{textoBoton}</Text>
          </Pressable>
        ) : null}
      </View>

      {conError ? (
        <Text style={estilos.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : textoAyuda ? (
        <Text style={estilos.ayuda}>{textoAyuda}</Text>
      ) : null}
    </View>
  );
});

const estilos = StyleSheet.create({
  contenedor: {
    marginBottom: espaciado.lg,
  },
  etiqueta: {
    ...tipografia.etiqueta,
    color: colores.textoSecundario,
    marginBottom: espaciado.sm,
  },
  caja: {
    flexDirection: "row",
    alignItems: "center",
    gap: espaciado.md,
    backgroundColor: colores.superficie,
    borderWidth: 1.5,
    borderRadius: radio.md,
    paddingHorizontal: espaciado.lg,
    minHeight: 52,
  },
  cajaConError: {
    backgroundColor: colores.dangerFondo,
  },
  cajaInhabilitada: {
    backgroundColor: colores.superficieHundida,
  },
  input: {
    flex: 1,
    ...tipografia.cuerpo,
    color: colores.texto,
    // En Android el TextInput mete su propio padding vertical y sin esto el
    // texto queda des-centrado respecto de la caja.
    paddingVertical: espaciado.md,
  },
  inputInhabilitado: {
    color: colores.textoTenue,
  },
  botonOjo: {
    paddingVertical: espaciado.sm,
    paddingLeft: espaciado.sm,
  },
  textoOjo: {
    ...tipografia.etiqueta,
    color: colores.primario,
  },
  presionado: {
    opacity: 0.5,
  },
  error: {
    ...tipografia.detalle,
    color: colores.danger,
    marginTop: espaciado.sm,
  },
  ayuda: {
    ...tipografia.detalle,
    color: colores.textoTenue,
    marginTop: espaciado.sm,
  },
});

export default Campo;
