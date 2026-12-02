import { Pressable, StyleSheet, Text, View } from "react-native";
import { Link } from "expo-router";

import { colores, espaciado, radio, sombra, tipografia } from "../../../lib/tema.js";

const NOMBRE_TURNO = {
  manana: "mañana",
  tarde: "tarde",
  noche: "noche",
};

const DIA_CORTO = {
  lunes: "Lun",
  martes: "Mar",
  miercoles: "Mié",
  jueves: "Jue",
  viernes: "Vie",
  sabado: "Sáb",
};

export default function TarjetaCursada({ cursada }) {
  const horarios = Array.isArray(cursada.horarios) ? cursada.horarios : [];

  return (
    <View style={estilos.tarjeta}>
      <Text style={estilos.institucion}>{cursada.institucion}</Text>
      <Text style={estilos.materia}>{cursada.materia}</Text>
      <Text style={estilos.detalle}>
        {[cursada.aula, NOMBRE_TURNO[cursada.turno] && `Turno ${NOMBRE_TURNO[cursada.turno]}`, cursada.anioLectivo]
          .filter(Boolean)
          .join(" · ")}
      </Text>

      {horarios.length > 0 ? (
        <View style={estilos.horarios}>
          {horarios.map((horario) => (
            <View key={horario.id} style={estilos.horario}>
              <Text style={estilos.horarioTexto}>
                {DIA_CORTO[horario.dia] ?? horario.dia} {horario.horaInicio}–{horario.horaFin}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <Text style={estilos.sinHorario}>La institución todavía no cargó horarios.</Text>
      )}
      <Link href={`/docente/cursos/${cursada.cursadaId}/planificacion`} asChild>
        <Pressable
          accessibilityRole="link"
          style={({ pressed }) => [estilos.botonPlanificacion, pressed && estilos.presionado]}
        >
          <Text style={estilos.textoBotonPlanificacion}>Ver planificación anual</Text>
        </Pressable>
      </Link>
      <Link href={`/docente/cursos/${cursada.cursadaId}`} asChild>
        <Pressable
          accessibilityRole="link"
          style={({ pressed }) => [estilos.botonPlanilla, pressed && estilos.presionado]}
        >
          <Text style={estilos.textoBoton}>Abrir plantilla de alumnos</Text>
        </Pressable>
      </Link>
    </View>
  );
}

const estilos = StyleSheet.create({
  tarjeta: {
    padding: espaciado.lg,
    marginBottom: espaciado.md,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.lg,
    backgroundColor: colores.superficie,
    ...sombra.tarjeta,
  },
  institucion: {
    ...tipografia.detalle,
    color: colores.textoSecundario,
  },
  materia: {
    ...tipografia.subtitulo,
    color: colores.texto,
    marginTop: espaciado.xxs,
  },
  detalle: {
    ...tipografia.detalle,
    color: colores.textoSecundario,
    marginTop: espaciado.xs,
  },
  horarios: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: espaciado.sm,
    marginTop: espaciado.md,
  },
  horario: {
    paddingHorizontal: espaciado.md,
    paddingVertical: espaciado.xs,
    borderRadius: radio.full,
    borderWidth: 1,
    borderColor: colores.borde,
    backgroundColor: colores.superficieHundida,
  },
  horarioTexto: {
    ...tipografia.detalle,
    color: colores.texto,
  },
  sinHorario: {
    ...tipografia.detalle,
    color: colores.textoTenue,
    marginTop: espaciado.md,
  },
  botonPlanificacion: { marginTop: espaciado.lg, minHeight: 46, borderRadius: radio.md, borderWidth: 1, borderColor: colores.primarioBorde, backgroundColor: colores.primarioSuave, alignItems: "center", justifyContent: "center", paddingHorizontal: espaciado.lg },
  textoBotonPlanificacion: { ...tipografia.etiqueta, color: colores.primarioOscuro },
  botonPlanilla: { marginTop: espaciado.sm, minHeight: 46, borderRadius: radio.md, backgroundColor: colores.primario, alignItems: "center", justifyContent: "center", paddingHorizontal: espaciado.lg },
  textoBoton: { ...tipografia.etiqueta, color: colores.textoInvertido },
  presionado: { opacity: 0.78 },
});
