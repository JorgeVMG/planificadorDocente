import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import Aviso from "../../../components/Aviso.js";
import { apiRequest } from "../../../lib/api.js";
import { colores, espaciado, radio, tipografia } from "../../../lib/tema.js";
import MarcoDocente from "../components/MarcoDocente.js";

function fechaLegible(fecha) {
  const valor = new Date(fecha);
  if (Number.isNaN(valor.getTime())) return "";
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric", month: "long", hour: "2-digit", minute: "2-digit",
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(valor);
}

export default function PantallaNotificaciones() {
  const [notificaciones, setNotificaciones] = useState([]);
  const [noLeidas, setNoLeidas] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [actualizando, setActualizando] = useState(false);
  const [error, setError] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async ({ refrescando = false } = {}) => {
    if (refrescando) setActualizando(true);
    try {
      const respuesta = await apiRequest("/notificaciones?limite=50");
      setError(null);
      setNotificaciones(respuesta.notificaciones ?? []);
      setNoLeidas(respuesta.noLeidas ?? 0);
    } catch (e) {
      setError(e.message || "No pudimos cargar tus notificaciones.");
    } finally {
      setCargando(false);
      setActualizando(false);
    }
  }, []);

  useEffect(() => {
    let activa = true;
    apiRequest("/notificaciones?limite=50")
      .then((respuesta) => {
        if (!activa) return;
        setNotificaciones(respuesta.notificaciones ?? []);
        setNoLeidas(respuesta.noLeidas ?? 0);
      })
      .catch((e) => { if (activa) setError(e.message || "No pudimos cargar tus notificaciones."); })
      .finally(() => { if (activa) setCargando(false); });
    return () => { activa = false; };
  }, []);

  const marcarLeida = async (id) => {
    setOcupado(true);
    try {
      await apiRequest(`/notificaciones/${id}/leida`, { metodo: "PATCH" });
      setNotificaciones((actuales) => actuales.map((n) => n.id === id ? { ...n, leido: true } : n));
      setNoLeidas((cantidad) => Math.max(0, cantidad - 1));
    } catch (e) {
      setError(e.message || "No pudimos actualizar la notificación.");
    } finally {
      setOcupado(false);
    }
  };

  const marcarTodas = async () => {
    setOcupado(true);
    try {
      await apiRequest("/notificaciones/leer-todas", { metodo: "POST" });
      setNotificaciones((actuales) => actuales.map((n) => ({ ...n, leido: true })));
      setNoLeidas(0);
    } catch (e) {
      setError(e.message || "No pudimos actualizar tus notificaciones.");
    } finally {
      setOcupado(false);
    }
  };

  return (
    <MarcoDocente titulo="Notificaciones" subtitulo="Avisos que recibiste de tus instituciones.">
      <ScrollView
        contentContainerStyle={estilos.contenido}
        refreshControl={<RefreshControl refreshing={actualizando} onRefresh={() => cargar({ refrescando: true })} />}
      >
        <View style={estilos.encabezadoLista}>
          <View style={estilos.resumen}>
            <Text style={estilos.contador}>{noLeidas}</Text>
            <Text style={estilos.resumenTexto}>{noLeidas === 1 ? "aviso sin leer" : "avisos sin leer"}</Text>
          </View>
          {noLeidas > 0 ? (
            <Pressable disabled={ocupado} onPress={marcarTodas} accessibilityRole="button" style={estilos.botonMarcarTodas}>
              <Text style={[estilos.botonMarcarTodasTexto, ocupado && estilos.deshabilitado]}>Marcar todo como leído</Text>
            </Pressable>
          ) : null}
        </View>

        {error ? <View style={estilos.estado}><Aviso texto={error} /><Pressable onPress={() => cargar()} accessibilityRole="button"><Text style={estilos.reintentar}>Reintentar</Text></Pressable></View> : null}
        {cargando ? <View style={estilos.estado}><ActivityIndicator color={colores.primario} /><Text style={estilos.detalle}>Cargando notificaciones…</Text></View> : null}
        {!cargando && !error && notificaciones.length === 0 ? (
          <View style={estilos.vacio}>
            <View style={estilos.iconoVacio} accessibilityElementsHidden>
              <Svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke={colores.primario} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                <Path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
              </Svg>
            </View>
            <Text style={estilos.vacioTitulo}>Todavía no tenés notificaciones</Text>
            <Text style={estilos.detalle}>Cuando tu institución te envíe un aviso, lo vas a encontrar acá.</Text>
          </View>
        ) : null}
        {notificaciones.map((notificacion) => (
          <View key={notificacion.id} style={[estilos.tarjeta, !notificacion.leido && estilos.tarjetaNoLeida]}>
            <View style={estilos.filaTitulo}>
              {!notificacion.leido ? <View style={estilos.punto} accessibilityLabel="Sin leer" /> : null}
              <Text style={[estilos.titulo, !notificacion.leido && estilos.tituloNoLeido]}>{notificacion.titulo}</Text>
            </View>
            {notificacion.importancia === "alta" ? <Text style={estilos.importante}>IMPORTANTE</Text> : null}
            {notificacion.mensaje ? <Text style={estilos.mensaje}>{notificacion.mensaje}</Text> : null}
            <View style={estilos.pieTarjeta}>
              <Text style={estilos.fecha}>{fechaLegible(notificacion.fecha)}</Text>
              {!notificacion.leido ? (
                <Pressable disabled={ocupado} onPress={() => marcarLeida(notificacion.id)} accessibilityRole="button" accessibilityLabel={`Marcar como leída: ${notificacion.titulo}`} hitSlop={8}>
                  <Text style={[estilos.marcarLeida, ocupado && estilos.deshabilitado]}>Marcar como leída</Text>
                </Pressable>
              ) : <Text style={estilos.leida}>Leída</Text>}
            </View>
          </View>
        ))}
      </ScrollView>
    </MarcoDocente>
  );
}

const estilos = StyleSheet.create({
  contenido: { flexGrow: 1, padding: espaciado.lg, gap: espaciado.md },
  encabezadoLista: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: espaciado.sm, marginBottom: espaciado.xs },
  resumen: { flexDirection: "row", alignItems: "baseline", gap: espaciado.xs },
  contador: { ...tipografia.subtitulo, color: colores.primario },
  resumenTexto: { ...tipografia.detalle, color: colores.textoSecundario },
  botonMarcarTodas: { minHeight: 44, justifyContent: "center", paddingHorizontal: espaciado.sm },
  botonMarcarTodasTexto: { ...tipografia.etiqueta, color: colores.primario, textAlign: "right" },
  tarjeta: { padding: espaciado.lg, borderWidth: 1, borderColor: colores.renglon, borderRadius: radio.lg, backgroundColor: colores.superficie },
  tarjetaNoLeida: { borderColor: colores.primarioBorde, backgroundColor: colores.primarioSuave },
  filaTitulo: { flexDirection: "row", alignItems: "flex-start", gap: espaciado.sm },
  punto: { width: 8, height: 8, marginTop: 7, borderRadius: radio.full, backgroundColor: colores.primario },
  titulo: { ...tipografia.cuerpoFuerte, flex: 1, color: colores.texto },
  tituloNoLeido: { color: colores.primarioOscuro },
  importante: { ...tipografia.micro, color: colores.aviso, marginTop: espaciado.sm },
  mensaje: { ...tipografia.secundario, color: colores.textoSecundario, marginTop: espaciado.sm },
  pieTarjeta: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: espaciado.sm, marginTop: espaciado.md, paddingTop: espaciado.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colores.renglon },
  fecha: { ...tipografia.detalle, color: colores.textoTenue },
  marcarLeida: { ...tipografia.etiqueta, color: colores.primario },
  leida: { ...tipografia.detalle, color: colores.textoTenue },
  estado: { alignItems: "center", justifyContent: "center", minHeight: 140, gap: espaciado.md },
  detalle: { ...tipografia.detalle, color: colores.textoSecundario, textAlign: "center" },
  reintentar: { ...tipografia.etiqueta, color: colores.primario, padding: espaciado.sm },
  vacio: { flex: 1, minHeight: 300, alignItems: "center", justifyContent: "center", padding: espaciado.xl, gap: espaciado.sm, borderWidth: 1, borderStyle: "dashed", borderColor: colores.bordeFuerte, borderRadius: radio.xl, backgroundColor: colores.superficie },
  iconoVacio: { width: 56, height: 56, alignItems: "center", justifyContent: "center", marginBottom: espaciado.sm, borderRadius: radio.full, backgroundColor: colores.primarioSuave },
  vacioTitulo: { ...tipografia.cuerpoFuerte, color: colores.texto, textAlign: "center" },
  deshabilitado: { opacity: 0.5 },
});
