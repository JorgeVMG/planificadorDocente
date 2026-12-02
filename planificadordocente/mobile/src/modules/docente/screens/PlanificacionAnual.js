import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Link, Stack, useLocalSearchParams } from "expo-router";

import Aviso from "../../../components/Aviso.js";
import Boton from "../../../components/Boton.js";
import { colores, espaciado, radio, sombra, tipografia } from "../../../lib/tema.js";
import { obtenerDetalleCursada } from "../api/cursadas.js";
import MarcoDocente from "../components/MarcoDocente.js";

const MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];
const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const CAMPOS_PLANIFICACION = [
  { campo: "fundamentacion", titulo: "Fundamentación" },
  { campo: "objetivos", titulo: "Objetivos" },
  { campo: "criteriosAcreditacion", titulo: "Criterios de evaluación y acreditación" },
  { campo: "bibliografia", titulo: "Bibliografía" },
];
const NOMBRE_TIPO = {
  tema: "Tema",
  examen: "Examen",
  trabajo_practico: "Trabajo práctico",
};

function leerFecha(fecha) {
  if (!fecha) return null;
  const texto = fecha instanceof Date
    ? `${fecha.getUTCFullYear()}-${String(fecha.getUTCMonth() + 1).padStart(2, "0")}-${String(fecha.getUTCDate()).padStart(2, "0")}`
    : String(fecha).slice(0, 10);
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (!partes) return null;

  const anio = Number(partes[1]);
  const mes = Number(partes[2]);
  const dia = Number(partes[3]);
  const validacion = new Date(Date.UTC(anio, mes - 1, dia));
  if (
    validacion.getUTCFullYear() !== anio ||
    validacion.getUTCMonth() !== mes - 1 ||
    validacion.getUTCDate() !== dia
  ) return null;

  return { texto, anio, mes: mes - 1, dia };
}

function compararPorOrden(a, b) {
  const ordenA = a.orden ?? Number.MAX_SAFE_INTEGER;
  const ordenB = b.orden ?? Number.MAX_SAFE_INTEGER;
  return ordenA - ordenB || a.id - b.id;
}

function prepararAnio(cursada) {
  const anioDelCurso = Number(cursada.aula?.anioLectivo);
  const anio = Number.isInteger(anioDelCurso) && anioDelCurso > 0
    ? anioDelCurso
    : new Date().getFullYear();
  const actividades = (cursada.actividades ?? []).filter(
    (actividad) => actividad.actividad_referencia_id === null || actividad.actividad_referencia_id === undefined
  );
  const porMes = Array.from({ length: 12 }, () => []);
  const sinFecha = [];
  const fueraDelAnio = [];

  for (const actividad of actividades) {
    const fecha = leerFecha(actividad.fecha);
    if (!fecha) {
      sinFecha.push(actividad);
    } else if (fecha.anio === anio) {
      porMes[fecha.mes].push(actividad);
    } else {
      fueraDelAnio.push(actividad);
    }
  }

  const meses = porMes.map((data, mes) => ({
    key: `mes-${mes}`,
    title: MESES[mes],
    tipoSeccion: "mes",
    mes,
    data: data.sort((a, b) => {
      const diaA = leerFecha(a.fecha)?.dia ?? 0;
      const diaB = leerFecha(b.fecha)?.dia ?? 0;
      return diaA - diaB || compararPorOrden(a, b);
    }),
  }));

  const secciones = [
    ...(sinFecha.length
      ? [{ key: "a-programar", title: "A programar", tipoSeccion: "sin-fecha", data: sinFecha.sort(compararPorOrden) }]
      : []),
    ...meses,
    ...(fueraDelAnio.length
      ? [{
        key: "otras-fechas",
        title: "Fechas fuera del año lectivo",
        tipoSeccion: "fuera-del-anio",
        data: fueraDelAnio.sort((a, b) => leerFecha(a.fecha).texto.localeCompare(leerFecha(b.fecha).texto) || compararPorOrden(a, b)),
      }]
      : []),
  ];

  const resumen = actividades.reduce((totales, actividad) => {
    if (actividad.tipo === "tema") totales.temas += 1;
    if (actividad.tipo === "examen") totales.examenes += 1;
    if (actividad.tipo === "trabajo_practico") totales.trabajos += 1;
    totales.clases += actividad.duracion_clases ?? 0;
    return totales;
  }, { temas: 0, examenes: 0, trabajos: 0, clases: 0 });

  return { anio, actividades, secciones, resumen };
}

export default function PlanificacionAnual() {
  const { id } = useLocalSearchParams();
  const cursadaId = Array.isArray(id) ? id[0] : id;
  const [cursada, setCursada] = useState(null);
  const [cursadaIdCargada, setCursadaIdCargada] = useState(null);
  const [actualizando, setActualizando] = useState(false);
  const [error, setError] = useState("");
  const [errorCursadaId, setErrorCursadaId] = useState(null);
  const solicitudActual = useRef(0);
  const datosActuales = useRef(false);

  const cargar = useCallback(async (refrescar = false) => {
    if (!cursadaId) {
      return;
    }

    const numeroSolicitud = solicitudActual.current + 1;
    solicitudActual.current = numeroSolicitud;
    if (refrescar && datosActuales.current) setActualizando(true);

    try {
      const datos = await obtenerDetalleCursada(cursadaId);
      if (numeroSolicitud !== solicitudActual.current) return;
      datosActuales.current = true;
      setCursada(datos);
      setCursadaIdCargada(cursadaId);
      setError("");
      setErrorCursadaId(null);
    } catch (fallo) {
      if (numeroSolicitud === solicitudActual.current) {
        setError(fallo instanceof Error ? fallo.message : "No se pudo cargar la planificación anual.");
        setErrorCursadaId(cursadaId);
      }
    } finally {
      if (numeroSolicitud === solicitudActual.current) {
        setActualizando(false);
      }
    }
  }, [cursadaId]);

  useEffect(() => {
    datosActuales.current = false;
    if (!cursadaId) return undefined;

    const numeroSolicitud = solicitudActual.current + 1;
    solicitudActual.current = numeroSolicitud;
    obtenerDetalleCursada(cursadaId)
      .then((datos) => {
        if (numeroSolicitud !== solicitudActual.current) return;
        datosActuales.current = true;
        setCursada(datos);
        setCursadaIdCargada(cursadaId);
        setError("");
        setErrorCursadaId(null);
      })
      .catch((fallo) => {
        if (numeroSolicitud !== solicitudActual.current) return;
        setError(fallo instanceof Error ? fallo.message : "No se pudo cargar la planificación anual.");
        setErrorCursadaId(cursadaId);
      })
      .finally(() => {
        if (numeroSolicitud === solicitudActual.current) setActualizando(false);
      });

    return () => { solicitudActual.current += 1; };
  }, [cursadaId]);

  const cursadaVisible = cursadaIdCargada === cursadaId ? cursada : null;
  const errorVisible = !cursadaId
    ? "No se reconoció la cursada que querés consultar."
    : errorCursadaId === cursadaId ? error : "";
  const cargandoVista = Boolean(cursadaId) && !cursadaVisible && !errorVisible;
  const calendario = useMemo(() => (cursadaVisible ? prepararAnio(cursadaVisible) : null), [cursadaVisible]);

  return (
    <MarcoDocente
      titulo="Planificación anual"
      subtitulo={cursadaVisible ? `${cursadaVisible.materia?.nombre ?? "Materia"} · ${cursadaVisible.aula?.nombre ?? "Curso"}` : "Calendario y contenidos de la cursada."}
    >
      <Stack.Screen options={{ title: "Planificación anual" }} />

      {cargandoVista ? (
        <View style={estilos.estadoCarga}>
          <ActivityIndicator color={colores.primario} />
          <Text style={estilos.textoEstado}>Cargando la planificación…</Text>
        </View>
      ) : !cursadaVisible ? (
        <View style={estilos.estadoError}>
          <Aviso texto={errorVisible || "No se pudo cargar la planificación anual."} />
          <Boton titulo="Reintentar" onPress={() => cargar()} />
        </View>
      ) : (
        <SectionList
          accessibilityLabel="Calendario anual de la cursada"
          sections={calendario.secciones}
          keyExtractor={(actividad) => String(actividad.id)}
          renderSectionHeader={({ section }) => <EncabezadoSeccion section={section} />}
          renderItem={({ item, section }) => <FilaActividad actividad={item} tipoSeccion={section.tipoSeccion} />}
          ListHeaderComponent={(
            <EncabezadoCalendario
              cursada={cursadaVisible}
              anio={calendario.anio}
              actividades={calendario.actividades}
              resumen={calendario.resumen}
              error={errorVisible}
              alReintentar={() => cargar(true)}
            />
          )}
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={estilos.contenidoLista}
          refreshControl={(
            <RefreshControl
              refreshing={actualizando}
              onRefresh={() => cargar(true)}
              tintColor={colores.primario}
            />
          )}
          stickySectionHeadersEnabled={false}
        />
      )}
    </MarcoDocente>
  );
}

function EncabezadoCalendario({ cursada, anio, actividades, resumen, error, alReintentar }) {
  const planificacion = cursada.planificacion ?? {};
  const hayMarco = CAMPOS_PLANIFICACION.some(({ campo }) => Boolean(planificacion[campo]?.trim()));
  const institucion = cursada.aula?.institucion;

  return (
    <View style={estilos.encabezadoLista}>
      <Link href="/docente/cursos" asChild>
        <Pressable accessibilityRole="link" style={({ pressed }) => [estilos.volver, pressed && estilos.presionado]}>
          <Text style={estilos.volverTexto}>‹  Volver a cursos</Text>
        </Pressable>
      </Link>

      {error ? (
        <View style={estilos.errorActualizacion}>
          <Aviso texto={error} />
          <Pressable onPress={alReintentar} accessibilityRole="button" style={estilos.reintentar}>
            <Text style={estilos.reintentarTexto}>Reintentar actualización</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={estilos.resumenAnual}>
        <View style={estilos.marcaAnual}>
          <Text style={estilos.anio}>{anio}</Text>
          <Text style={estilos.etiquetaAnio}>AÑO LECTIVO</Text>
        </View>
        <View style={estilos.resumenTextos}>
          <Text style={estilos.materia} numberOfLines={2}>{cursada.materia?.nombre ?? "Materia"}</Text>
          <Text style={estilos.datosCurso}>
            {[cursada.aula?.nombre, institucion].filter(Boolean).join(" · ") || "Cursada"}
          </Text>
        </View>
        <View style={estilos.contadorTotal}>
          <Text style={estilos.contadorNumero}>{actividades.length}</Text>
          <Text style={estilos.contadorEtiqueta}>{actividades.length === 1 ? "actividad" : "actividades"}</Text>
        </View>
        <View style={estilos.resumenDetalle}>
          <Text style={estilos.lineaResumen}>
            {resumen.temas} {resumen.temas === 1 ? "tema" : "temas"}
            {"  ·  "}{resumen.examenes} {resumen.examenes === 1 ? "examen" : "exámenes"}
            {"  ·  "}{resumen.trabajos} {resumen.trabajos === 1 ? "trabajo práctico" : "trabajos prácticos"}
          </Text>
          {resumen.clases > 0 ? (
            <Text style={estilos.lineaClases}>{resumen.clases} {resumen.clases === 1 ? "clase planificada" : "clases planificadas"}</Text>
          ) : null}
        </View>
      </View>

      <View style={estilos.tarjetaMarco}>
        <Text style={estilos.tituloMarco}>Marco de la planificación</Text>
        {hayMarco ? (
          CAMPOS_PLANIFICACION.map(({ campo, titulo }) => planificacion[campo]?.trim() ? (
            <View key={campo} style={estilos.campoMarco}>
              <Text style={estilos.etiquetaMarco}>{titulo}</Text>
              <Text style={estilos.textoMarco}>{planificacion[campo]}</Text>
            </View>
          ) : null)
        ) : (
          <Text style={estilos.textoSinMarco}>
            Todavía no se cargaron la fundamentación, los objetivos, los criterios de acreditación ni la bibliografía.
          </Text>
        )}
      </View>

      {actividades.length === 0 ? (
        <View style={estilos.sinActividades}>
          <Text style={estilos.sinActividadesTitulo}>Todavía no hay actividades planificadas</Text>
          <Text style={estilos.textoEstado}>Los meses del año aparecen abajo para que puedas recorrer la cursada.</Text>
        </View>
      ) : null}
      <Text style={estilos.tituloCalendario}>Calendario del año</Text>
    </View>
  );
}

function EncabezadoSeccion({ section }) {
  const cantidad = section.data.length;
  const cantidadTexto = cantidad === 1 ? "1 actividad" : `${cantidad} actividades`;
  const esMes = section.tipoSeccion === "mes";

  return (
    <View style={[estilos.encabezadoSeccion, !esMes && estilos.encabezadoEspecial]}>
      {esMes ? <View style={estilos.numeroMes}><Text style={estilos.textoNumeroMes}>{String(section.mes + 1).padStart(2, "0")}</Text></View> : null}
      <View style={estilos.datosSeccion}>
        <Text style={[estilos.tituloMes, !esMes && estilos.tituloEspecial]}>{section.title}</Text>
        <Text style={estilos.detalleSeccion}>
          {esMes && cantidad === 0 ? "Sin actividades previstas" : cantidadTexto}
        </Text>
      </View>
    </View>
  );
}

function FilaActividad({ actividad, tipoSeccion }) {
  const fecha = leerFecha(actividad.fecha);
  const tipo = NOMBRE_TIPO[actividad.tipo] ?? actividad.tipo;
  const duracion = actividad.duracion_clases;
  const mes = fecha ? MESES_CORTOS[fecha.mes] : "sin fecha";

  return (
    <View style={estilos.actividad}>
      <View style={[estilos.celdaFecha, !fecha && estilos.celdaSinFecha]}>
        <Text style={[estilos.diaFecha, !fecha && estilos.diaSinFecha]}>{fecha ? fecha.dia : "—"}</Text>
        <Text style={[estilos.mesFecha, !fecha && estilos.mesSinFecha]}>
          {fecha ? `${mes}${tipoSeccion === "fuera-del-anio" ? ` ${fecha.anio}` : ""}` : "sin fecha"}
        </Text>
      </View>
      <View style={estilos.detalleActividad}>
        <View style={estilos.etiquetasActividad}>
          <View style={estilos.etiquetaTipo}>
            <Text style={estilos.textoTipo}>{tipo}</Text>
          </View>
          {duracion ? (
            <Text style={estilos.duracion}>{duracion} {duracion === 1 ? "clase" : "clases"}</Text>
          ) : null}
        </View>
        <Text style={estilos.tituloActividad}>{actividad.titulo}</Text>
        {actividad.descripcion ? <Text style={estilos.descripcionActividad}>{actividad.descripcion}</Text> : null}
        {actividad.contenido ? (
          <View style={estilos.contenidoActividad}>
            <Text style={estilos.etiquetaConsignas}>Consignas</Text>
            <Text style={estilos.descripcionActividad}>{actividad.contenido}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  estadoCarga: {
    minHeight: 220,
    alignItems: "center",
    justifyContent: "center",
    gap: espaciado.md,
  },
  estadoError: {
    padding: espaciado.lg,
    gap: espaciado.md,
  },
  textoEstado: {
    ...tipografia.detalle,
    color: colores.textoSecundario,
  },
  contenidoLista: {
    padding: espaciado.lg,
    paddingBottom: espaciado.xxxl,
  },
  encabezadoLista: {
    gap: espaciado.md,
    paddingBottom: espaciado.sm,
  },
  volver: {
    alignSelf: "flex-start",
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: espaciado.sm,
  },
  volverTexto: {
    ...tipografia.etiqueta,
    color: colores.primario,
  },
  presionado: {
    opacity: 0.75,
  },
  errorActualizacion: {
    gap: espaciado.xs,
  },
  reintentar: {
    alignSelf: "flex-start",
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: espaciado.md,
  },
  reintentarTexto: {
    ...tipografia.etiqueta,
    color: colores.primario,
  },
  resumenAnual: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: espaciado.md,
    padding: espaciado.lg,
    borderWidth: 1,
    borderColor: colores.primarioBorde,
    borderRadius: radio.xl,
    backgroundColor: colores.primarioSuave,
  },
  marcaAnual: {
    minWidth: 82,
    alignItems: "center",
    justifyContent: "center",
    paddingRight: espaciado.md,
    borderRightWidth: 1,
    borderColor: colores.primarioBorde,
  },
  anio: {
    ...tipografia.display,
    color: colores.primarioOscuro,
    fontVariant: ["tabular-nums"],
  },
  etiquetaAnio: {
    ...tipografia.micro,
    color: colores.primario,
  },
  resumenTextos: {
    flex: 1,
    minWidth: 140,
    gap: espaciado.xxs,
  },
  materia: {
    ...tipografia.cuerpoFuerte,
    color: colores.texto,
  },
  datosCurso: {
    ...tipografia.detalle,
    color: colores.textoSecundario,
  },
  contadorTotal: {
    minWidth: 56,
    alignItems: "flex-end",
  },
  contadorNumero: {
    ...tipografia.subtitulo,
    color: colores.primarioOscuro,
    fontVariant: ["tabular-nums"],
  },
  contadorEtiqueta: {
    ...tipografia.micro,
    color: colores.textoSecundario,
  },
  resumenDetalle: {
    width: "100%",
    gap: espaciado.xxs,
    paddingTop: espaciado.sm,
    borderTopWidth: 1,
    borderColor: colores.primarioBorde,
  },
  lineaResumen: {
    ...tipografia.detalle,
    color: colores.primarioOscuro,
  },
  lineaClases: {
    ...tipografia.detalle,
    color: colores.textoSecundario,
  },
  tarjetaMarco: {
    gap: espaciado.md,
    padding: espaciado.lg,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.lg,
    backgroundColor: colores.superficie,
    ...sombra.tarjeta,
  },
  tituloMarco: {
    ...tipografia.cuerpoFuerte,
    color: colores.texto,
  },
  campoMarco: {
    gap: espaciado.xs,
  },
  etiquetaMarco: {
    ...tipografia.micro,
    color: colores.textoTenue,
    textTransform: "uppercase",
  },
  textoMarco: {
    ...tipografia.secundario,
    color: colores.texto,
  },
  textoSinMarco: {
    ...tipografia.detalle,
    color: colores.textoSecundario,
  },
  sinActividades: {
    gap: espaciado.xs,
    padding: espaciado.lg,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colores.bordeFuerte,
    borderRadius: radio.lg,
    backgroundColor: colores.superficie,
  },
  sinActividadesTitulo: {
    ...tipografia.cuerpoFuerte,
    color: colores.texto,
  },
  tituloCalendario: {
    ...tipografia.subtitulo,
    color: colores.texto,
    paddingTop: espaciado.sm,
  },
  encabezadoSeccion: {
    flexDirection: "row",
    alignItems: "center",
    gap: espaciado.md,
    paddingTop: espaciado.xl,
    paddingBottom: espaciado.sm,
    backgroundColor: colores.fondo,
  },
  encabezadoEspecial: {
    paddingTop: espaciado.lg,
  },
  numeroMes: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radio.md,
    backgroundColor: colores.primario,
  },
  textoNumeroMes: {
    ...tipografia.etiqueta,
    color: colores.textoInvertido,
    fontVariant: ["tabular-nums"],
  },
  datosSeccion: {
    flex: 1,
    minWidth: 0,
  },
  tituloMes: {
    ...tipografia.cuerpoFuerte,
    color: colores.texto,
    textTransform: "capitalize",
  },
  tituloEspecial: {
    color: colores.primarioOscuro,
  },
  detalleSeccion: {
    ...tipografia.detalle,
    color: colores.textoSecundario,
  },
  actividad: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: espaciado.md,
    marginBottom: espaciado.sm,
    padding: espaciado.md,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.lg,
    backgroundColor: colores.superficie,
  },
  celdaFecha: {
    width: 56,
    minHeight: 58,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radio.md,
    backgroundColor: colores.primarioSuave,
  },
  celdaSinFecha: {
    backgroundColor: colores.superficieHundida,
  },
  diaFecha: {
    ...tipografia.subtitulo,
    color: colores.primarioOscuro,
    fontVariant: ["tabular-nums"],
  },
  diaSinFecha: {
    color: colores.textoTenue,
  },
  mesFecha: {
    ...tipografia.micro,
    color: colores.primario,
    textTransform: "lowercase",
  },
  mesSinFecha: {
    ...tipografia.micro,
    color: colores.textoTenue,
    fontSize: 9,
    letterSpacing: 0,
  },
  detalleActividad: {
    flex: 1,
    minWidth: 0,
    gap: espaciado.xs,
  },
  etiquetasActividad: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: espaciado.sm,
  },
  etiquetaTipo: {
    alignSelf: "flex-start",
    paddingHorizontal: espaciado.sm,
    paddingVertical: espaciado.xxs,
    borderRadius: radio.full,
    backgroundColor: colores.superficieHundida,
  },
  textoTipo: {
    ...tipografia.micro,
    color: colores.textoSecundario,
  },
  duracion: {
    ...tipografia.detalle,
    color: colores.primario,
  },
  tituloActividad: {
    ...tipografia.cuerpoFuerte,
    color: colores.texto,
  },
  descripcionActividad: {
    ...tipografia.detalle,
    color: colores.textoSecundario,
  },
  contenidoActividad: {
    gap: espaciado.xxs,
    paddingTop: espaciado.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colores.borde,
  },
  etiquetaConsignas: {
    ...tipografia.micro,
    color: colores.textoTenue,
    textTransform: "uppercase",
  },
});
