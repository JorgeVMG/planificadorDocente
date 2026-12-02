import { useEffect, useState } from "react";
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
import { aMinutos, formatoDuracion } from "../../../lib/horarios.js";
import { colores, espaciado, radio, sombra, tipografia } from "../../../lib/tema.js";
import MarcoDocente from "../components/MarcoDocente.js";
import useCursadas from "../hooks/useCursadas.js";
import { obtenerAgenda } from "../api/agenda.js";

const DIAS = [
  { valor: "lunes", etiqueta: "Lunes" },
  { valor: "martes", etiqueta: "Martes" },
  { valor: "miercoles", etiqueta: "Miércoles" },
  { valor: "jueves", etiqueta: "Jueves" },
  { valor: "viernes", etiqueta: "Viernes" },
  { valor: "sabado", etiqueta: "Sábado" },
  { valor: "domingo", etiqueta: "Domingo" },
];

export default function PantallaHorarios() {
  const { cursadas, cargando, actualizando, error, recargar, reintentar } = useCursadas();
  const [diaSeleccionado, setDiaSeleccionado] = useState(null);
  const [agenda, setAgenda] = useState({ eventos: [], actividades: [], ausencias: [] });
  const [errorAgenda, setErrorAgenda] = useState(null);
  const semana = rangoSemanaArgentina();

  useEffect(() => {
    let activa = true;
    obtenerAgenda(semana.desde, semana.hasta)
      .then((datos) => { if (activa) { setAgenda(datos); setErrorAgenda(null); } })
      .catch((fallo) => { if (activa) setErrorAgenda(fallo.message); });
    return () => { activa = false; };
  }, [semana.desde, semana.hasta]);
  const bloques = cursadas.flatMap((cursada) =>
    (Array.isArray(cursada.horarios) ? cursada.horarios : []).map((horario) => ({
      ...horario,
      materia: cursada.materia,
      aula: cursada.aula,
      institucion: cursada.institucion,
    }))
  );
  const conHorario = cursadas.filter((cursada) => cursada.horarios?.length > 0);
  const minutos = bloques.reduce(
    (total, bloque) => total + aMinutos(bloque.horaFin) - aMinutos(bloque.horaInicio),
    0,
  );
  const instituciones = new Set(cursadas.map((cursada) => cursada.institucion)).size;
  const choques = buscarSuperposiciones(bloques);
  const diasConClases = DIAS.filter(
    (dia) => dia.valor !== "sabado" || bloques.some((bloque) => bloque.dia === "sabado"),
  );
  const nombreDiaActual = new Intl.DateTimeFormat("en-US", {
    weekday: "long", timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date()).toLowerCase();
  const diaActual = ({ monday: "lunes", tuesday: "martes", wednesday: "miercoles", thursday: "jueves", friday: "viernes", saturday: "sabado", sunday: "domingo" })[nombreDiaActual];
  const diaVisible = diasConClases.find((dia) => dia.valor === diaSeleccionado)
    ?? diasConClases.find((dia) => dia.valor === diaActual && bloques.some((bloque) => bloque.dia === dia.valor))
    ?? diasConClases.find((dia) => bloques.some((bloque) => bloque.dia === dia.valor))
    ?? diasConClases[0];
  const clasesDelDia = diaVisible
    ? bloques
      .filter((bloque) => bloque.dia === diaVisible.valor)
      .sort((a, b) => aMinutos(a.horaInicio) - aMinutos(b.horaInicio))
    : [];
  const fechaDiaVisible = diaVisible ? semana.fechas[diaVisible.valor] : null;
  const agendaDelDia = fechaDiaVisible ? [
    ...agenda.eventos.filter((evento) => evento.fecha <= fechaDiaVisible && evento.fechaFin >= fechaDiaVisible)
      .map((evento) => ({ id: `evento-${evento.id}`, titulo: evento.titulo, detalle: [evento.horaInicio && `${evento.horaInicio}–${evento.horaFin}`, evento.institucion, evento.descripcion].filter(Boolean).join(" · "), tipo: evento.ambito === "personal" ? "Personal" : "Institucional" })),
    ...agenda.actividades.filter((actividad) => actividad.fecha === fechaDiaVisible)
      .map((actividad) => ({ id: `actividad-${actividad.id}`, titulo: `${etiquetaActividad(actividad.tipo)}: ${actividad.titulo}`, detalle: `${actividad.materia} · ${actividad.aula}`, tipo: "Actividad" })),
    ...agenda.ausencias.filter((ausencia) => ausencia.fecha === fechaDiaVisible)
      .map((ausencia) => ({ id: `ausencia-${ausencia.id}`, titulo: `Sin clase: ${ausencia.materia}`, detalle: `${ausencia.aula} · ${ausencia.institucion}`, tipo: "Ausencia" })),
  ] : [];

  return (
    <MarcoDocente
      titulo="Mis horarios"
      subtitulo="Tu semana de clases, reunida entre todas tus instituciones."
    >
      <ScrollView
        contentContainerStyle={estilos.contenido}
        refreshControl={
          <RefreshControl refreshing={actualizando} onRefresh={recargar} />
        }
      >
        {error ? (
          <View style={estilos.estado}>
            <Aviso texto={error} />
            <Text
              style={estilos.reintentar}
              onPress={() => reintentar()}
              accessibilityRole="button"
            >
              Reintentar
            </Text>
          </View>
        ) : cargando ? (
          <View style={estilos.estado}>
            <ActivityIndicator color={colores.primario} />
            <Text style={estilos.estadoTexto}>Cargando tus horarios…</Text>
          </View>
        ) : (
          <>
            {bloques.length > 0 ? (
              <View style={estilos.resumen}>
                <Text style={estilos.resumenTitulo}>{formatoDuracion(minutos)} por semana</Text>
                <Text style={estilos.resumenTexto}>
                  {cursadas.length} {cursadas.length === 1 ? "materia" : "materias"} · {instituciones}{" "}
                  {instituciones === 1 ? "institución" : "instituciones"}
                </Text>
              </View>
            ) : null}

            {choques.length > 0 ? (
              <Aviso
                texto={`Tenés clases superpuestas:\n${choques.map(([a, b]) => {
                  const dia = DIAS.find((item) => item.valor === a.dia)?.etiqueta ?? a.dia;
                  return `${dia}: ${a.materia} (${a.horaInicio}–${a.horaFin}) con ${b.materia} (${b.horaInicio}–${b.horaFin})`;
                }).join("\n")}`}
                tipo="aviso"
                estilo={estilos.avisoChoque}
              />
            ) : null}

            {conHorario.length === 0 ? (
              <View style={estilos.vacio}>
                <Text style={estilos.vacioTitulo}>Todavía no hay horarios para mostrar</Text>
                <Text style={estilos.vacioTexto}>
                  {cursadas.length === 0
                    ? "Cuando una institución te asigne una materia, sus horarios aparecen acá."
                    : "Tus materias todavía no tienen horarios cargados por la institución."}
                </Text>
              </View>
            ) : (
              <View style={estilos.calendario}>
                <Text style={estilos.calendarioTitulo}>Calendario semanal</Text>
                <Text style={estilos.calendarioSubtitulo}>Elegí un día para ver tus clases.</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={estilos.selectorDias}
                  accessibilityLabel="Días de la semana"
                >
                  {diasConClases.map((dia) => {
                    const cantidad = bloques.filter((bloque) => bloque.dia === dia.valor).length;
                    const seleccionado = diaVisible?.valor === dia.valor;
                    return (
                      <Pressable
                        key={dia.valor}
                        accessibilityRole="button"
                        accessibilityState={{ selected: seleccionado }}
                        onPress={() => setDiaSeleccionado(dia.valor)}
                        style={({ pressed }) => [
                          estilos.selectorDia,
                          seleccionado && estilos.selectorDiaActivo,
                          pressed && estilos.selectorDiaPresionado,
                        ]}
                      >
                        <Text style={[estilos.selectorDiaNombre, seleccionado && estilos.selectorDiaTextoActivo]}>
                          {dia.etiqueta.slice(0, 3)}
                        </Text>
                        <Text style={[estilos.selectorDiaCantidad, seleccionado && estilos.selectorDiaTextoActivo]}>
                          {cantidad} {cantidad === 1 ? "clase" : "clases"}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                {diaVisible ? (
                  <View style={estilos.dia}>
                    <View style={estilos.diaEncabezado}>
                      <Text style={estilos.diaTitulo}>{diaVisible.etiqueta}</Text>
                      <Text style={estilos.diaCantidad}>
                        {clasesDelDia.length} {clasesDelDia.length === 1 ? "clase" : "clases"}
                      </Text>
                    </View>
                    {clasesDelDia.length > 0 ? clasesDelDia.map((clase) => (
                      <View
                        key={`${clase.id}-${clase.dia}`}
                        style={[estilos.clase, claseSeSuperpone(clase, bloques) && estilos.claseSuperpuesta]}
                      >
                        <Text style={estilos.hora}>{clase.horaInicio}–{clase.horaFin}</Text>
                        <Text style={estilos.materia}>{clase.materia}</Text>
                        <Text style={estilos.detalle}>{clase.aula} · {clase.institucion}</Text>
                      </View>
                    )) : (
                      <View style={estilos.diaVacio}>
                        <Text style={estilos.diaVacioTexto}>No tenés clases programadas para este día.</Text>
                      </View>
                    )}
                    {errorAgenda ? <Aviso texto={errorAgenda} estilo={estilos.avisoChoque} /> : null}
                    {agendaDelDia.map((item) => (
                      <View key={item.id} style={estilos.evento}>
                        <Text style={estilos.eventoTipo}>{item.tipo}</Text>
                        <Text style={estilos.materia}>{item.titulo}</Text>
                        {item.detalle ? <Text style={estilos.detalle}>{item.detalle}</Text> : null}
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </MarcoDocente>
  );
}

function rangoSemanaArgentina() {
  const ahora = new Date();
  const hoyTexto = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(ahora);
  const fecha = new Date(`${hoyTexto}T12:00:00Z`);
  const dia = fecha.getUTCDay() || 7;
  fecha.setUTCDate(fecha.getUTCDate() - dia + 1);
  const fechas = {};
  const nombres = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"];
  nombres.forEach((nombre, indice) => {
    const dia = new Date(fecha);
    dia.setUTCDate(fecha.getUTCDate() + indice);
    fechas[nombre] = dia.toISOString().slice(0, 10);
  });
  return { desde: fechas.lunes, hasta: fechas.domingo, fechas };
}

function etiquetaActividad(tipo) {
  return ({ examen: "Examen", trabajo_practico: "Entrega de TP", tema: "Tema" })[tipo] ?? tipo;
}

function buscarSuperposiciones(bloques) {
  const choques = [];
  bloques.forEach((a, indice) => {
    for (const b of bloques.slice(indice + 1)) {
      if (
        a.dia === b.dia &&
        aMinutos(a.horaInicio) < aMinutos(b.horaFin) &&
        aMinutos(b.horaInicio) < aMinutos(a.horaFin)
      ) {
        choques.push([a, b]);
      }
    }
  });
  return choques;
}

function claseSeSuperpone(clase, bloques) {
  return bloques.some(
    (otra) =>
      otra.id !== clase.id &&
      otra.dia === clase.dia &&
      aMinutos(clase.horaInicio) < aMinutos(otra.horaFin) &&
      aMinutos(otra.horaInicio) < aMinutos(clase.horaFin),
  );
}

const estilos = StyleSheet.create({
  contenido: {
    flexGrow: 1,
    padding: espaciado.lg,
  },
  resumen: {
    padding: espaciado.lg,
    marginBottom: espaciado.lg,
    borderRadius: radio.lg,
    backgroundColor: colores.superficie,
    ...sombra.tarjeta,
  },
  resumenTitulo: {
    ...tipografia.cuerpoFuerte,
    color: colores.texto,
  },
  resumenTexto: {
    ...tipografia.detalle,
    color: colores.textoSecundario,
    marginTop: espaciado.xs,
  },
  calendario: {
    padding: espaciado.md,
    borderRadius: radio.lg,
    backgroundColor: colores.superficie,
    ...sombra.tarjeta,
  },
  calendarioTitulo: {
    ...tipografia.cuerpoFuerte,
    color: colores.texto,
  },
  calendarioSubtitulo: {
    ...tipografia.detalle,
    color: colores.textoSecundario,
    marginTop: espaciado.xxs,
  },
  selectorDias: {
    gap: espaciado.sm,
    paddingVertical: espaciado.lg,
  },
  selectorDia: {
    minWidth: 84,
    alignItems: "center",
    paddingVertical: espaciado.sm,
    paddingHorizontal: espaciado.md,
    borderRadius: radio.md,
    borderWidth: 1,
    borderColor: colores.borde,
    backgroundColor: colores.superficie,
  },
  selectorDiaActivo: {
    borderColor: colores.primario,
    backgroundColor: colores.primario,
  },
  selectorDiaPresionado: {
    opacity: 0.75,
  },
  selectorDiaNombre: {
    ...tipografia.etiqueta,
    color: colores.texto,
    textTransform: "capitalize",
  },
  selectorDiaCantidad: {
    ...tipografia.micro,
    color: colores.textoSecundario,
    marginTop: espaciado.xxs,
  },
  selectorDiaTextoActivo: {
    color: colores.textoInvertido,
  },
  avisoChoque: {
    marginBottom: espaciado.lg,
  },
  estado: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 180,
    gap: espaciado.md,
  },
  estadoTexto: {
    ...tipografia.detalle,
    color: colores.textoSecundario,
  },
  reintentar: {
    ...tipografia.etiqueta,
    color: colores.primario,
    padding: espaciado.md,
  },
  vacio: {
    padding: espaciado.xl,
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
  dia: {
    marginBottom: espaciado.sm,
  },
  diaEncabezado: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: espaciado.sm,
  },
  diaTitulo: {
    ...tipografia.cuerpoFuerte,
    flex: 1,
    color: colores.texto,
  },
  diaCantidad: {
    ...tipografia.detalle,
    color: colores.textoTenue,
  },
  diaVacio: {
    padding: espaciado.lg,
    borderRadius: radio.md,
    backgroundColor: colores.superficieHundida,
  },
  diaVacioTexto: {
    ...tipografia.detalle,
    color: colores.textoSecundario,
  },
  clase: {
    padding: espaciado.md,
    marginBottom: espaciado.sm,
    borderWidth: 1,
    borderColor: colores.primarioBorde,
    borderLeftWidth: 4,
    borderLeftColor: colores.primario,
    borderRadius: radio.md,
    backgroundColor: colores.primarioSuave,
  },
  claseSuperpuesta: {
    borderColor: colores.danger,
    borderLeftColor: colores.danger,
    backgroundColor: colores.dangerFondo,
  },
  evento: {
    padding: espaciado.md,
    marginBottom: espaciado.sm,
    borderWidth: 1,
    borderColor: colores.renglon,
    borderLeftWidth: 4,
    borderLeftColor: colores.tinta,
    borderRadius: radio.md,
    backgroundColor: colores.fondo,
  },
  eventoTipo: { ...tipografia.micro, color: colores.textoSecundario, textTransform: "uppercase" },
  hora: {
    ...tipografia.etiqueta,
    color: colores.primario,
  },
  materia: {
    ...tipografia.cuerpoFuerte,
    color: colores.texto,
    marginTop: espaciado.xxs,
  },
  detalle: {
    ...tipografia.detalle,
    color: colores.textoSecundario,
    marginTop: espaciado.xxs,
  },
});
