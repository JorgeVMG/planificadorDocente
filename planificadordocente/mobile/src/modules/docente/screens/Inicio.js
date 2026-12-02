import { Link } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import Aviso from "../../../components/Aviso.js";
import Boton from "../../../components/Boton.js";
import { IconoSalir } from "../../../components/Icono.js";
import { useSesion } from "../../auth/contexto.js";
import { colores, espaciado, radio, tipografia } from "../../../lib/tema.js";
import TarjetaCursada from "../components/TarjetaCursada.js";
import MarcoDocente from "../components/MarcoDocente.js";
import useCursadas from "../hooks/useCursadas.js";

export default function PantallaDeInicio() {
  const { salir } = useSesion();
  const { cursadas, cargando, actualizando, error, recargar, reintentar } = useCursadas();
  const [pidiendoConfirmacion, setPidiendoConfirmacion] = useState(false);
  const diaHoy = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date()).toLowerCase();
  const diaApi = {
    monday: "lunes", tuesday: "martes", wednesday: "miercoles",
    thursday: "jueves", friday: "viernes", saturday: "sabado", sunday: "domingo",
  }[diaHoy];
  const partesFecha = new Intl.DateTimeFormat("es-AR", {
    weekday: "long", day: "numeric", month: "long", timeZone: "America/Argentina/Buenos_Aires",
  }).formatToParts(new Date());
  const diaNumero = partesFecha.find((parte) => parte.type === "day")?.value;
  const nombreDia = partesFecha.find((parte) => parte.type === "weekday")?.value;
  const nombreMes = partesFecha.find((parte) => parte.type === "month")?.value;
  const clasesHoy = cursadas
    .flatMap((cursada) => (cursada.horarios ?? [])
      .filter((horario) => horario.dia === diaApi)
      .map((horario) => ({ ...horario, cursada })))
    .sort((a, b) => a.horaInicio.localeCompare(b.horaInicio));

  return (
    <MarcoDocente
      titulo="Inicio"
      subtitulo="Tu resumen docente."
    >
      <ScrollView
        contentContainerStyle={estilos.contenido}
        refreshControl={
          <RefreshControl refreshing={actualizando} onRefresh={recargar} />
        }
      >
        <View style={estilos.tarjetaHoy}>
          <View style={estilos.fechaHoy}>
            <Text style={estilos.fechaMes}>{nombreDia}</Text>
            <Text style={estilos.fechaDia}>{diaNumero}</Text>
            <Text style={estilos.fechaMes}>{nombreMes}</Text>
          </View>
          <View style={estilos.clasesHoy}>
            <Text style={estilos.seccionTitulo}>Hoy</Text>
            {cargando ? <Text style={estilos.detalleHoy}>Cargando agenda…</Text> : clasesHoy.length ? (
              clasesHoy.map((clase) => (
                <View key={clase.id} style={estilos.filaClase}>
                  <Text style={estilos.horarioHoy}>{clase.horaInicio}–{clase.horaFin}</Text>
                  <View style={estilos.datosClase}>
                    <Text style={estilos.materiaHoy}>{clase.cursada.materia} {clase.cursada.aula}</Text>
                    <Text style={estilos.detalleHoy}>{clase.cursada.institucion}</Text>
                  </View>
                </View>
              ))
            ) : <Text style={estilos.detalleHoy}>Hoy no tenés clases.</Text>}
            <Link href="/docente/horarios" style={estilos.enlaceAgenda}>Ver la semana completa</Link>
          </View>
        </View>

        <Link href="/docente/horarios" asChild>
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [
              estilos.accesoHorarios,
              pressed && estilos.accesoHorariosPresionado,
            ]}
          >
            <View style={estilos.accesoHorariosTextos}>
              <Text style={estilos.accesoHorariosTitulo}>Ver calendario de horarios</Text>
              <Text style={estilos.accesoHorariosDetalle}>
                Consultá tus clases organizadas por día.
              </Text>
            </View>
            <Text style={estilos.accesoHorariosFlecha} accessibilityElementsHidden>
              ›
            </Text>
          </Pressable>
        </Link>

        <View style={estilos.seccionEncabezado}>
          <Text style={estilos.seccionTitulo}>Mis materias</Text>
          {cursadas.length > 0 ? (
            <Text style={estilos.contador}>{cursadas.length}</Text>
          ) : null}
        </View>

        {error ? (
          <View style={estilos.estado}>
            <Aviso texto={error} />
            <Pressable
              onPress={() => reintentar()}
              style={estilos.reintentar}
              accessibilityRole="button"
            >
              <Text style={estilos.reintentarTexto}>Reintentar</Text>
            </Pressable>
          </View>
        ) : cargando ? (
          <View style={estilos.estado}>
            <ActivityIndicator color={colores.primario} />
            <Text style={estilos.estadoTexto}>Cargando tus materias…</Text>
          </View>
        ) : cursadas.length === 0 ? (
          <View style={estilos.vacio}>
            <Text style={estilos.vacioTitulo}>Todavía no tenés materias asignadas</Text>
            <Text style={estilos.vacioTexto}>
              Cuando una institución te asigne una materia, va a aparecer acá con sus horarios.
            </Text>
          </View>
        ) : (
          cursadas.map((cursada) => (
            <TarjetaCursada key={cursada.cursadaId} cursada={cursada} />
          ))
        )}

        {pidiendoConfirmacion ? (
          <View style={estilos.confirmacion}>
            <Text style={estilos.confirmacionTexto}>¿Cerrar la sesión?</Text>
            <View style={estilos.confirmacionBotones}>
              <View style={estilos.botonMitad}>
                <Boton
                  titulo="Cancelar"
                  variante="secundario"
                  onPress={() => setPidiendoConfirmacion(false)}
                />
              </View>
              <View style={estilos.botonMitad}>
                <Boton
                  titulo="Salir"
                  variante="peligro"
                  icono={IconoSalir}
                  onPress={salir}
                />
              </View>
            </View>
          </View>
        ) : (
          <Boton
            titulo="Cerrar sesión"
            variante="secundario"
            icono={IconoSalir}
            onPress={() => setPidiendoConfirmacion(true)}
          />
        )}
      </ScrollView>
    </MarcoDocente>
  );
}

const estilos = StyleSheet.create({
  contenido: {
    flexGrow: 1,
    padding: espaciado.lg,
  },
  resumen: {
    flexDirection: "row",
    alignItems: "center",
    padding: espaciado.lg,
    marginBottom: espaciado.xl,
    borderRadius: radio.lg,
    backgroundColor: colores.primarioSuave,
  },
  tarjetaHoy: {
    flexDirection: "row",
    padding: espaciado.lg,
    marginBottom: espaciado.xl,
    borderWidth: 1,
    borderColor: colores.renglon,
    borderRadius: radio.xl,
    backgroundColor: colores.superficie,
  },
  fechaHoy: {
    width: 76,
    alignItems: "center",
    justifyContent: "center",
    marginRight: espaciado.lg,
    borderRightWidth: 1,
    borderColor: colores.renglon,
  },
  fechaDia: { ...tipografia.display, color: colores.tinta },
  fechaMes: { ...tipografia.detalle, color: colores.textoSecundario, textTransform: "capitalize" },
  clasesHoy: { flex: 1, minWidth: 0 },
  filaClase: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: espaciado.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colores.renglon,
  },
  horarioHoy: { ...tipografia.detalle, width: 94, color: colores.textoSecundario, fontVariant: ["tabular-nums"] },
  datosClase: { flex: 1 },
  materiaHoy: { ...tipografia.cuerpoFuerte, color: colores.texto },
  detalleHoy: { ...tipografia.detalle, color: colores.textoSecundario, marginTop: espaciado.xxs },
  enlaceAgenda: { ...tipografia.etiqueta, color: colores.primario, marginTop: espaciado.md },
  resumenNumero: {
    ...tipografia.display,
    minWidth: 56,
    color: colores.primario,
    textAlign: "center",
  },
  resumenTextos: {
    flex: 1,
    marginLeft: espaciado.md,
  },
  resumenTitulo: {
    ...tipografia.cuerpoFuerte,
    color: colores.primarioOscuro,
  },
  resumenDetalle: {
    ...tipografia.detalle,
    color: colores.textoSecundario,
    marginTop: espaciado.xxs,
  },
  accesoHorarios: {
    flexDirection: "row",
    alignItems: "center",
    padding: espaciado.lg,
    marginBottom: espaciado.xl,
    borderWidth: 1,
    borderColor: colores.primarioBorde,
    borderRadius: radio.lg,
    backgroundColor: colores.superficie,
  },
  accesoHorariosPresionado: {
    opacity: 0.75,
  },
  accesoHorariosTextos: {
    flex: 1,
  },
  accesoHorariosTitulo: {
    ...tipografia.cuerpoFuerte,
    color: colores.primario,
  },
  accesoHorariosDetalle: {
    ...tipografia.detalle,
    color: colores.textoSecundario,
    marginTop: espaciado.xxs,
  },
  accesoHorariosFlecha: {
    fontSize: 28,
    lineHeight: 32,
    color: colores.primario,
    marginLeft: espaciado.md,
  },
  seccionEncabezado: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: espaciado.md,
  },
  seccionTitulo: {
    ...tipografia.subtitulo,
    flex: 1,
    color: colores.texto,
  },
  contador: {
    ...tipografia.etiqueta,
    color: colores.textoSecundario,
  },
  estado: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 150,
    gap: espaciado.md,
  },
  estadoTexto: {
    ...tipografia.detalle,
    color: colores.textoSecundario,
  },
  reintentar: {
    padding: espaciado.md,
  },
  reintentarTexto: {
    ...tipografia.etiqueta,
    color: colores.primario,
  },
  vacio: {
    padding: espaciado.xl,
    marginBottom: espaciado.xl,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colores.bordeFuerte,
    borderRadius: radio.lg,
    backgroundColor: colores.superficie,
  },
  vacioTitulo: {
    ...tipografia.cuerpoFuerte,
    color: colores.texto,
  },
  vacioTexto: {
    ...tipografia.detalle,
    color: colores.textoSecundario,
    marginTop: espaciado.sm,
  },
  confirmacion: {
    padding: espaciado.lg,
    marginTop: espaciado.lg,
    marginBottom: espaciado.lg,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.lg,
    backgroundColor: colores.superficie,
  },
  confirmacionTexto: {
    ...tipografia.cuerpoFuerte,
    color: colores.texto,
    marginBottom: espaciado.md,
  },
  confirmacionBotones: {
    flexDirection: "row",
    gap: espaciado.sm,
  },
  botonMitad: {
    flex: 1,
  },
});
