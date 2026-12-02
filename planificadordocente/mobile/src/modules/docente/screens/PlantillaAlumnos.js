import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";

import Aviso from "../../../components/Aviso.js";
import { colores, espaciado, radio, tipografia } from "../../../lib/tema.js";
import MarcoDocente from "../components/MarcoDocente.js";
import { guardarAsistencia, guardarEvaluacion, guardarObservacion, obtenerAlumnos, obtenerAsistencia, obtenerNotas } from "../api/cursadas.js";

const ESTADOS = ["presente", "ausente", "tarde", "justificado"];
const ETIQUETAS_ESTADO = { presente: "Presente", ausente: "Ausente", tarde: "Tarde", justificado: "Justificado" };
const SECCIONES = ["Alumnos", "Asistencia", "Notas", "Observaciones"];
const fechaHoy = () => {
  const partes = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const valores = Object.fromEntries(partes.map(({ type, value }) => [type, value]));
  return `${valores.year}-${valores.month}-${valores.day}`;
};
const iniciales = (alumno) => `${alumno.nombre?.[0] ?? ""}${alumno.apellido?.[0] ?? ""}`.toUpperCase();

export default function PlantillaAlumnos() {
  const { id } = useLocalSearchParams();
  const cursadaId = Array.isArray(id) ? id[0] : id;
  const [seccion, setSeccion] = useState("Alumnos");
  const [alumnos, setAlumnos] = useState([]);
  const [asistencia, setAsistencia] = useState([]);
  const [notasData, setNotasData] = useState({ alumnos: [], evaluaciones: [] });
  const [fecha, setFecha] = useState(fechaHoy);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [evaluacion, setEvaluacion] = useState("");
  const [periodo, setPeriodo] = useState("");
  const [valoresNota, setValoresNota] = useState({});
  const [alumnoActivo, setAlumnoActivo] = useState(null);
  const [textoObservacion, setTextoObservacion] = useState("");

  const cargar = useCallback(async () => {
    if (!cursadaId) return;
    try {
      const [lista, toma, notas] = await Promise.all([
        obtenerAlumnos(cursadaId), obtenerAsistencia(cursadaId, fecha), obtenerNotas(cursadaId),
      ]);
      setAlumnos(lista);
      setAsistencia(toma.alumnos ?? []);
      setNotasData({ alumnos: notas.alumnos ?? [], evaluaciones: notas.evaluaciones ?? [] });
      setError("");
    } catch (fallo) {
      setError(fallo instanceof Error ? fallo.message : "No se pudo cargar la plantilla.");
    } finally {
      setCargando(false);
    }
  }, [cursadaId, fecha]);

  useEffect(() => {
    let activa = true;
    async function iniciar() {
      if (!cursadaId) return;
      try {
        const [lista, toma, notas] = await Promise.all([
          obtenerAlumnos(cursadaId), obtenerAsistencia(cursadaId, fecha), obtenerNotas(cursadaId),
        ]);
        if (!activa) return;
        setAlumnos(lista);
        setAsistencia(toma.alumnos ?? []);
        setNotasData({ alumnos: notas.alumnos ?? [], evaluaciones: notas.evaluaciones ?? [] });
        setError("");
      } catch (fallo) {
        if (activa) setError(fallo instanceof Error ? fallo.message : "No se pudo cargar la plantilla.");
      } finally {
        if (activa) setCargando(false);
      }
    }
    iniciar();
    return () => { activa = false; };
  }, [cursadaId, fecha]);

  const estadoPorId = useMemo(() => new Map(asistencia.map((a) => [a.matriculaId, a.estado ?? "presente"])), [asistencia]);

  function cambiarEstado(matriculaId) {
    const actual = estadoPorId.get(matriculaId) ?? "presente";
    const siguiente = ESTADOS[(ESTADOS.indexOf(actual) + 1) % ESTADOS.length];
    setAsistencia((prev) => prev.map((alumno) => alumno.matriculaId === matriculaId ? { ...alumno, estado: siguiente } : alumno));
  }

  async function guardarToma() {
    if (!asistencia.length) return;
    setGuardando(true); setAviso(""); setError("");
    try {
      await guardarAsistencia(cursadaId, fecha, asistencia.map(({ matriculaId, estado }) => ({ matriculaId, estado: estado ?? "presente" })));
      setAviso("Asistencia guardada.");
      await cargar();
    } catch (fallo) { setError(fallo.message ?? "No se pudo guardar la asistencia."); }
    finally { setGuardando(false); }
  }

  async function guardarNotas() {
    const notas = Object.entries(valoresNota).filter(([, valor]) => valor.trim() !== "").map(([matriculaId, valor]) => ({ matriculaId: Number(matriculaId), valor: Number(valor.replace(",", ".")) }));
    if (!evaluacion.trim() || !notas.length || notas.some(({ valor }) => !Number.isFinite(valor) || valor < 1 || valor > 10)) {
      setError("Indicá el nombre de la evaluación y al menos una nota válida entre 1 y 10."); return;
    }
    setGuardando(true); setError(""); setAviso("");
    try {
      await guardarEvaluacion(cursadaId, { tipoEvaluacion: evaluacion.trim(), periodo: periodo.trim() || undefined, fecha, notas });
      setAviso("Evaluación guardada."); setEvaluacion(""); setPeriodo(""); setValoresNota({});
      await cargar();
    } catch (fallo) { setError(fallo.message ?? "No se pudieron guardar las notas."); }
    finally { setGuardando(false); }
  }

  async function guardarAnotacion() {
    if (!alumnoActivo || !textoObservacion.trim()) return;
    setGuardando(true); setError(""); setAviso("");
    try {
      await guardarObservacion(cursadaId, { matriculaId: alumnoActivo.matriculaId, texto: textoObservacion.trim() });
      setAviso(`Observación guardada para ${alumnoActivo.nombre}.`); setTextoObservacion(""); setAlumnoActivo(null);
      await cargar();
    } catch (fallo) { setError(fallo.message ?? "No se pudo guardar la observación."); }
    finally { setGuardando(false); }
  }

  return (
    <MarcoDocente titulo="Plantilla de alumnos" subtitulo="Asistencia, calificaciones y observaciones de tu cursada.">
      <Stack.Screen options={{ title: "Plantilla de alumnos" }} />
      <ScrollView contentContainerStyle={estilos.contenido} keyboardShouldPersistTaps="handled">
        {error ? <Aviso texto={error} /> : null}
        {aviso ? <Aviso texto={aviso} tipo="exito" /> : null}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.pestanas}>
          {SECCIONES.map((item) => <Pressable key={item} onPress={() => { setSeccion(item); setAviso(""); }} accessibilityRole="tab" accessibilityState={{ selected: seccion === item }} style={[estilos.pestana, seccion === item && estilos.pestanaActiva]}><Text style={[estilos.textoPestana, seccion === item && estilos.textoPestanaActivo]}>{item}</Text></Pressable>)}
        </ScrollView>
        {cargando ? <ActivityIndicator color={colores.primario} style={estilos.cargando} /> : error && !alumnos.length ? null : !alumnos.length ? <View style={estilos.vacio}><Text style={estilos.vacioTitulo}>Todavía no hay alumnos</Text><Text style={estilos.secundario}>La lista se comparte con las demás materias de este curso.</Text></View> : (
          <>
            {seccion === "Alumnos" ? <>
              <Text style={estilos.resumen}>{alumnos.length} {alumnos.length === 1 ? "estudiante" : "estudiantes"}</Text>
              {alumnos.map((alumno) => <TarjetaAlumno key={alumno.matriculaId} alumno={alumno} onAnotar={() => setAlumnoActivo(alumno)} />)}
            </> : null}
            {seccion === "Asistencia" ? <>
              <Campo etiqueta="Fecha" valor={fecha} onChangeText={setFecha} placeholder="AAAA-MM-DD" teclado="numbers-and-punctuation" />
              <Text style={estilos.ayuda}>Tocá cada estado para avanzar: presente, ausente, tarde y justificado.</Text>
              {asistencia.map((alumno) => <Pressable key={alumno.matriculaId} onPress={() => cambiarEstado(alumno.matriculaId)} accessibilityRole="button" accessibilityLabel={`${alumno.nombre} ${alumno.apellido}: ${ETIQUETAS_ESTADO[estadoPorId.get(alumno.matriculaId) ?? "presente"]}. Cambiar estado`} style={estilos.filaAsistencia}><Avatar alumno={alumno} /><Text style={estilos.nombreAlumno}>{alumno.apellido}, {alumno.nombre}</Text><Text style={[estilos.estado, estilos[`estado_${estadoPorId.get(alumno.matriculaId) ?? "presente"}`]]}>{ETIQUETAS_ESTADO[estadoPorId.get(alumno.matriculaId) ?? "presente"]}</Text></Pressable>)}
              <Boton titulo={guardando ? "Guardando…" : "Guardar asistencia"} onPress={guardarToma} deshabilitado={guardando} />
            </> : null}
            {seccion === "Notas" ? <>
              <View style={estilos.tarjeta}><Text style={estilos.seccionTitulo}>Nueva evaluación</Text><Campo etiqueta="Evaluación" valor={evaluacion} onChangeText={setEvaluacion} placeholder="Ej.: Trabajo práctico 1" /><Campo etiqueta="Período (opcional)" valor={periodo} onChangeText={setPeriodo} placeholder="Ej.: Primer trimestre" /><Campo etiqueta="Fecha" valor={fecha} onChangeText={setFecha} placeholder="AAAA-MM-DD" teclado="numbers-and-punctuation" />
                {alumnos.map((alumno) => <View key={alumno.matriculaId} style={estilos.filaNota}><Text style={estilos.nombreAlumno} numberOfLines={2}>{alumno.apellido}, {alumno.nombre}</Text><TextInput accessibilityLabel={`Nota de ${alumno.nombre} ${alumno.apellido}`} value={valoresNota[alumno.matriculaId] ?? ""} onChangeText={(valor) => setValoresNota((prev) => ({ ...prev, [alumno.matriculaId]: valor }))} placeholder="—" keyboardType="decimal-pad" style={estilos.inputNota} maxLength={5} /></View>)}
                <Boton titulo={guardando ? "Guardando…" : "Guardar evaluación"} onPress={guardarNotas} deshabilitado={guardando} />
              </View>
              <Text style={estilos.seccionTitulo}>Evaluaciones anteriores</Text>
              {notasData.evaluaciones.length ? notasData.evaluaciones.map((item) => <View key={item.clave} style={estilos.tarjeta}><Text style={estilos.nombreAlumno}>{item.tipoEvaluacion}</Text><Text style={estilos.secundario}>{[item.fecha, item.periodo].filter(Boolean).join(" · ")}</Text><View style={estilos.chipsNotas}>{notasData.alumnos.map((alumno) => { const nota = alumno.notas?.[item.clave]; return nota ? <Text key={alumno.matriculaId} style={estilos.chipNota}>{alumno.apellido}: {nota.valor}</Text> : null; })}</View></View>) : <Text style={estilos.secundario}>Todavía no se cargaron evaluaciones.</Text>}
            </> : null}
            {seccion === "Observaciones" ? alumnos.map((alumno) => <View key={alumno.matriculaId} style={estilos.tarjeta}><View style={estilos.filaCabecera}><Avatar alumno={alumno} /><View style={estilos.flex}><Text style={estilos.nombreAlumno}>{alumno.apellido}, {alumno.nombre}</Text><Pressable onPress={() => setAlumnoActivo(alumno)} accessibilityRole="button"><Text style={estilos.enlace}>Agregar observación</Text></Pressable></View></View>{alumno.observaciones?.length ? alumno.observaciones.map((obs) => <View key={obs.id} style={estilos.observacion}><Text style={estilos.fechaObservacion}>{obs.fecha}{obs.tipo ? ` · ${obs.tipo}` : ""}</Text><Text style={estilos.secundario}>{obs.texto}</Text></View>) : <Text style={estilos.secundario}>Sin observaciones todavía.</Text>}</View>) : null}
          </>
        )}
        {alumnoActivo ? <View style={estilos.tarjeta}><View style={estilos.filaCabecera}><Text style={[estilos.seccionTitulo, estilos.flex]}>Observación · {alumnoActivo.nombre} {alumnoActivo.apellido}</Text><Pressable onPress={() => { setAlumnoActivo(null); setTextoObservacion(""); }} accessibilityRole="button"><Text style={estilos.enlace}>Cerrar</Text></Pressable></View><TextInput value={textoObservacion} onChangeText={setTextoObservacion} multiline maxLength={2000} placeholder="Escribí una observación privada…" accessibilityLabel="Texto de la observación" style={estilos.textarea} /><Boton titulo={guardando ? "Guardando…" : "Guardar observación"} onPress={guardarAnotacion} deshabilitado={guardando || !textoObservacion.trim()} /></View> : null}
      </ScrollView>
    </MarcoDocente>
  );
}

function Avatar({ alumno }) { return <View style={estilos.avatar}><Text style={estilos.textoAvatar}>{iniciales(alumno)}</Text></View>; }
function TarjetaAlumno({ alumno, onAnotar }) {
  const asistencia = alumno.asistencia;
  return <View style={estilos.tarjeta}><View style={estilos.filaCabecera}><Avatar alumno={alumno} /><View style={estilos.flex}><Text style={estilos.nombreAlumno}>{alumno.apellido}, {alumno.nombre}</Text>{alumno.dni ? <Text style={estilos.secundario}>DNI {alumno.dni}</Text> : null}</View><View style={estilos.promedio}><Text style={estilos.promedioValor}>{alumno.promedio ?? "—"}</Text><Text style={estilos.micro}>PROM.</Text></View></View><View style={estilos.indicadores}><Text style={estilos.indicador}>Asistencia {asistencia?.porcentaje == null ? "—" : `${asistencia.porcentaje}%`}</Text><Text style={estilos.indicador}>{asistencia?.total ?? 0} clases</Text></View><Pressable onPress={onAnotar} accessibilityRole="button" style={estilos.botonSecundario}><Text style={estilos.enlace}>Agregar observación</Text></Pressable>{alumno.observaciones?.slice(0, 1).map((obs) => <Text key={obs.id} numberOfLines={2} style={estilos.secundario}>Última observación · {obs.texto}</Text>)}</View>;
}
function Campo({ etiqueta, valor, onChangeText, placeholder, teclado = "default" }) { return <View style={estilos.campo}><Text style={estilos.etiqueta}>{etiqueta}</Text><TextInput accessibilityLabel={etiqueta} value={valor} onChangeText={onChangeText} placeholder={placeholder} keyboardType={teclado} style={estilos.input} /></View>; }
function Boton({ titulo, onPress, deshabilitado }) { return <Pressable accessibilityRole="button" accessibilityState={{ disabled: deshabilitado, busy: deshabilitado }} disabled={deshabilitado} onPress={onPress} style={({ pressed }) => [estilos.boton, deshabilitado && estilos.botonDeshabilitado, pressed && !deshabilitado && { opacity: 0.8 }]}><Text style={estilos.textoBoton}>{titulo}</Text></Pressable>; }

const estilos = StyleSheet.create({
  contenido: { padding: espaciado.lg, gap: espaciado.md, paddingBottom: espaciado.xxxl }, pestanas: { gap: espaciado.sm, paddingBottom: espaciado.xs },
  pestana: { minHeight: 42, paddingHorizontal: espaciado.md, borderRadius: radio.full, borderWidth: 1, borderColor: colores.borde, backgroundColor: colores.superficie, justifyContent: "center" }, pestanaActiva: { borderColor: colores.primario, backgroundColor: colores.primario }, textoPestana: { ...tipografia.etiqueta, color: colores.textoSecundario }, textoPestanaActivo: { color: colores.textoInvertido },
  tarjeta: { gap: espaciado.md, padding: espaciado.lg, borderWidth: 1, borderColor: colores.borde, borderRadius: radio.lg, backgroundColor: colores.superficie }, filaCabecera: { flexDirection: "row", alignItems: "center", gap: espaciado.md }, flex: { flex: 1, minWidth: 0 }, avatar: { width: 42, height: 42, flexShrink: 0, borderRadius: radio.full, backgroundColor: colores.primarioSuave, alignItems: "center", justifyContent: "center" }, textoAvatar: { ...tipografia.etiqueta, color: colores.primario }, nombreAlumno: { ...tipografia.cuerpoFuerte, color: colores.texto, flexShrink: 1 }, secundario: { ...tipografia.detalle, color: colores.textoSecundario }, resumen: { ...tipografia.etiqueta, color: colores.textoSecundario }, promedio: { alignItems: "flex-end" }, promedioValor: { ...tipografia.subtitulo, color: colores.primario }, micro: { ...tipografia.micro, color: colores.textoTenue }, indicadores: { flexDirection: "row", gap: espaciado.sm }, indicador: { ...tipografia.detalle, color: colores.textoSecundario, backgroundColor: colores.superficieHundida, paddingHorizontal: espaciado.sm, paddingVertical: espaciado.xs, borderRadius: radio.full }, botonSecundario: { alignSelf: "flex-start", paddingVertical: espaciado.xs }, enlace: { ...tipografia.etiqueta, color: colores.primario },
  campo: { gap: espaciado.xs, marginBottom: espaciado.sm }, etiqueta: { ...tipografia.etiqueta, color: colores.texto }, input: { minHeight: 48, borderWidth: 1, borderColor: colores.borde, borderRadius: radio.md, paddingHorizontal: espaciado.md, ...tipografia.cuerpo, color: colores.texto, backgroundColor: colores.superficie }, ayuda: { ...tipografia.detalle, color: colores.textoSecundario }, filaAsistencia: { minHeight: 60, flexDirection: "row", alignItems: "center", gap: espaciado.md, paddingHorizontal: espaciado.sm, borderRadius: radio.md, backgroundColor: colores.superficie }, estado: { ...tipografia.etiqueta, marginLeft: "auto", paddingHorizontal: espaciado.sm, paddingVertical: espaciado.xs, borderRadius: radio.full, overflow: "hidden" }, estado_presente: { color: colores.success, backgroundColor: colores.successFondo }, estado_ausente: { color: colores.danger, backgroundColor: colores.dangerFondo }, estado_tarde: { color: colores.aviso, backgroundColor: colores.avisoFondo }, estado_justificado: { color: colores.primario, backgroundColor: colores.primarioSuave },
  boton: { minHeight: 48, alignItems: "center", justifyContent: "center", paddingHorizontal: espaciado.lg, borderRadius: radio.md, backgroundColor: colores.primario }, botonDeshabilitado: { opacity: 0.55 }, textoBoton: { ...tipografia.etiqueta, color: colores.textoInvertido }, seccionTitulo: { ...tipografia.cuerpoFuerte, color: colores.texto }, filaNota: { flexDirection: "row", alignItems: "center", gap: espaciado.md, minHeight: 52, borderTopWidth: 1, borderColor: colores.borde }, inputNota: { width: 76, minHeight: 44, borderWidth: 1, borderColor: colores.borde, borderRadius: radio.md, paddingHorizontal: espaciado.sm, textAlign: "center", ...tipografia.cuerpoFuerte, color: colores.texto, backgroundColor: colores.superficie }, chipsNotas: { flexDirection: "row", flexWrap: "wrap", gap: espaciado.xs }, chipNota: { ...tipografia.detalle, color: colores.texto, backgroundColor: colores.superficieHundida, paddingHorizontal: espaciado.sm, paddingVertical: espaciado.xs, borderRadius: radio.full },
  observacion: { paddingTop: espaciado.sm, borderTopWidth: 1, borderColor: colores.borde, gap: espaciado.xs }, fechaObservacion: { ...tipografia.micro, color: colores.textoTenue }, textarea: { minHeight: 110, borderWidth: 1, borderColor: colores.borde, borderRadius: radio.md, padding: espaciado.md, ...tipografia.cuerpo, color: colores.texto, textAlignVertical: "top", backgroundColor: colores.superficie }, vacio: { padding: espaciado.xl, gap: espaciado.sm, borderRadius: radio.lg, backgroundColor: colores.superficie }, vacioTitulo: { ...tipografia.subtitulo, color: colores.texto }, cargando: { padding: espaciado.xl },
});
