import { Link, usePathname } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Logo from "../../../components/Logo.js";
import { useSesion } from "../../auth/contexto.js";
import { colores, espaciado, radio, sombra, tipografia } from "../../../lib/tema.js";

const NAVEGACION = [
  { href: "/docente", etiqueta: "Inicio", descripcion: "Tu resumen de actividad", clave: "/docente", exacta: true, icono: "inicio" },
  { href: "/docente/notificaciones", etiqueta: "Notificaciones", descripcion: "Avisos que recibiste", clave: "/docente/notificaciones", icono: "notificaciones" },
  { href: "/docente/horarios", etiqueta: "Agenda", descripcion: "Horarios y clases", clave: "/docente/horarios", icono: "agenda" },
  { href: "/docente/cursos", etiqueta: "Cursos", descripcion: "Alumnos y planificación", clave: "/docente/cursos", icono: "cursos" },
  { href: "/docente/perfil", etiqueta: "Datos personales", descripcion: "Tu información de cuenta", clave: "/docente/perfil", icono: "perfil" },
];

export default function MarcoDocente({ titulo, subtitulo, children }) {
  const { usuario } = useSesion();
  const insets = useSafeAreaInsets();
  const ruta = usePathname();
  const [menuAbierto, setMenuAbierto] = useState(false);
  const botonMenuRef = useRef(null);
  const restaurarFocoRef = useRef(false);
  const nombreCompleto = usuario?.nombre?.trim() || "Docente";
  const nombre = nombreCompleto.split(" ")[0];
  const inicial = nombreCompleto.charAt(0).toUpperCase();

  const cerrarMenu = (navegando = false) => {
    if (navegando) restaurarFocoRef.current = false;
    setMenuAbierto(false);
  };

  useEffect(() => {
    if (menuAbierto || !restaurarFocoRef.current) return undefined;
    restaurarFocoRef.current = false;
    const frame = requestAnimationFrame(() => {
      if (Platform.OS !== "web" && botonMenuRef.current && AccessibilityInfo.sendAccessibilityEvent) {
        AccessibilityInfo.sendAccessibilityEvent(botonMenuRef.current, "focus");
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [menuAbierto]);

  return (
    <View style={estilos.pantalla}>
      <View style={[estilos.encabezado, { paddingTop: insets.top + espaciado.sm }]}>
        <Link href="/docente" asChild>
          <Pressable accessibilityRole="button" accessibilityLabel="Volver al inicio" style={estilos.marcaIcono}>
            <Logo tamano={27} color={colores.primarioOscuro} />
          </Pressable>
        </Link>
        <View style={estilos.marcaTextos}>
          <Text style={estilos.nombreApp}>Mi Agenda</Text>
          <Text style={estilos.tipoCuenta}>Espacio docente</Text>
        </View>
        <Pressable
          ref={botonMenuRef}
          onPress={() => {
            restaurarFocoRef.current = true;
            setMenuAbierto(true);
          }}
          accessibilityRole="button"
          accessibilityLabel={menuAbierto ? "Cerrar menú" : "Abrir menú"}
          accessibilityState={{ expanded: menuAbierto }}
          style={({ pressed }) => [estilos.botonMenu, pressed && estilos.presionado]}
        >
          <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth={2} strokeLinecap="round">
            <Path d="M4 7h16M4 12h16M4 17h16" />
          </Svg>
        </Pressable>
      </View>

      <View style={estilos.encabezadoPagina}>
        <Text style={estilos.tituloPagina}>{titulo}</Text>
        <Text style={estilos.saludoPagina}>Hola, {nombre}</Text>
        {subtitulo ? <Text style={estilos.subtitulo}>{subtitulo}</Text> : null}
      </View>
      <View style={estilos.contenido}>{children}</View>

      <Modal
        visible={menuAbierto}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => cerrarMenu()}
      >
        <View style={estilos.modalRaiz}>
          <Pressable
            style={estilos.fondoModal}
            onPress={() => cerrarMenu()}
            accessibilityRole="button"
            accessibilityLabel="Cerrar menú"
          />
          <View style={estilos.menu} accessibilityRole="menu" accessibilityViewIsModal>
            <ScrollView
              contentContainerStyle={[
                estilos.menuContenido,
                { paddingTop: insets.top + espaciado.md, paddingBottom: insets.bottom + espaciado.lg },
              ]}
              keyboardShouldPersistTaps="handled"
            >
              <View style={estilos.menuCabecera}>
                <View style={estilos.marcaMenu}>
                  <View style={estilos.logoMenu}><Logo tamano={26} color={colores.primarioOscuro} /></View>
                  <View style={estilos.marcaMenuTextos}>
                    <Text style={estilos.nombreMenu}>Mi Agenda</Text>
                    <Text style={estilos.tipoCuentaMenu}>ESPACIO DOCENTE</Text>
                  </View>
                </View>
                <Pressable
                  onPress={() => cerrarMenu()}
                  accessibilityRole="button"
                  accessibilityLabel="Cerrar menú"
                  onAccessibilityEscape={() => cerrarMenu()}
                  hitSlop={6}
                  style={({ pressed }) => [estilos.botonCerrar, pressed && estilos.presionado]}
                >
                  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={colores.textoSecundario} strokeWidth={2} strokeLinecap="round">
                    <Path d="m6 6 12 12M18 6 6 18" />
                  </Svg>
                </Pressable>
              </View>
              <View style={estilos.tarjetaCuenta}>
                <View style={estilos.avatarCuenta} accessibilityElementsHidden>
                  <Text style={estilos.inicialCuenta}>{inicial}</Text>
                </View>
                <View style={estilos.perfilTextos}>
                  <Text style={estilos.perfilNombre} numberOfLines={2}>{nombreCompleto}</Text>
                  <Text style={estilos.tipoCuentaPerfil}>Cuenta docente</Text>
                </View>
              </View>

              <Text style={estilos.etiquetaMenu}>NAVEGACIÓN</Text>
              <View style={estilos.listaMenu}>
                {NAVEGACION.map((item) => {
                  const activa = item.exacta ? ruta === item.clave : ruta.startsWith(item.clave);
                  return (
                    <Link key={item.href} href={item.href} asChild>
                      <Pressable
                        onPress={() => cerrarMenu(ruta !== item.href)}
                        accessibilityRole="menuitem"
                        accessibilityState={{ selected: activa }}
                        accessibilityLabel={`${item.etiqueta}. ${item.descripcion}`}
                        onAccessibilityEscape={() => cerrarMenu()}
                        style={({ pressed }) => [estilos.itemMenu, activa && estilos.itemActivo, pressed && estilos.presionado]}
                      >
                        <View style={[estilos.indicadorActivo, !activa && estilos.indicadorInactivo]} />
                        <View style={[estilos.iconoItem, activa && estilos.iconoItemActivo]}>
                          <IconoNavegacion nombre={item.icono} color={activa ? colores.textoInvertido : colores.textoSecundario} />
                        </View>
                        <View style={estilos.textosItemMenu}>
                          <Text style={[estilos.textoMenu, activa && estilos.textoActivo]}>{item.etiqueta}</Text>
                          <Text style={estilos.descripcionMenu}>{item.descripcion}</Text>
                        </View>
                        {activa ? (
                          <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colores.primario} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                            <Path d="m5 12 4 4L19 6" />
                          </Svg>
                        ) : null}
                      </Pressable>
                    </Link>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function IconoNavegacion({ nombre, color }) {
  return <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
    {nombre === "inicio" ? <Path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" /> : null}
    {nombre === "agenda" ? <><Rect x={3} y={5} width={18} height={16} rx={2} /><Path d="M16 3v4M8 3v4M3 10h18" /></> : null}
    {nombre === "cursos" ? <><Path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22z" /><Path d="M4 5.5V22M8 7h8" /></> : null}
    {nombre === "perfil" ? <><Circle cx={12} cy={8} r={4} /><Path d="M4 21a8 8 0 0 1 16 0" /></> : null}
    {nombre === "notificaciones" ? <><Path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><Path d="M10 21h4" /></> : null}
  </Svg>;
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  encabezado: { flexDirection: "row", alignItems: "center", backgroundColor: colores.tinta, paddingHorizontal: espaciado.lg, paddingBottom: espaciado.sm },
  marcaIcono: { width: 42, height: 42, alignItems: "center", justifyContent: "center", borderRadius: radio.md, backgroundColor: colores.superficie, ...sombra.tarjeta },
  marcaTextos: { marginLeft: espaciado.sm },
  nombreApp: { ...tipografia.cuerpoFuerte, color: colores.textoInvertido },
  tipoCuenta: { ...tipografia.detalle, color: "rgba(255,255,255,0.72)" },
  botonMenu: { width: 44, height: 44, marginLeft: "auto", borderRadius: radio.md, alignItems: "center", justifyContent: "center", backgroundColor: colores.tintaSuave },
  encabezadoPagina: { paddingHorizontal: espaciado.lg, paddingTop: espaciado.lg, paddingBottom: espaciado.md, backgroundColor: colores.tinta },
  tituloPagina: { ...tipografia.subtitulo, color: colores.textoInvertido },
  saludoPagina: { ...tipografia.detalle, color: "rgba(255,255,255,0.78)", marginTop: espaciado.xxs },
  subtitulo: { ...tipografia.detalle, color: "rgba(255,255,255,0.82)", marginTop: espaciado.xs },
  contenido: { flex: 1 },
  modalRaiz: { flex: 1, flexDirection: "row" },
  fondoModal: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(18,52,77,0.56)" },
  menu: { width: "88%", maxWidth: 360, height: "100%", borderTopRightRadius: radio.xl, borderBottomRightRadius: radio.xl, overflow: "hidden", backgroundColor: colores.superficie, ...sombra.elevada },
  menuContenido: { flexGrow: 1, paddingHorizontal: espaciado.lg },
  menuCabecera: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: espaciado.sm, marginBottom: espaciado.lg },
  marcaMenu: { minWidth: 0, flex: 1, flexDirection: "row", alignItems: "center", gap: espaciado.sm },
  marcaMenuTextos: { minWidth: 0, flex: 1 },
  nombreMenu: { ...tipografia.cuerpoFuerte, color: colores.texto },
  tipoCuentaMenu: { ...tipografia.micro, marginTop: 1, color: colores.primario },
  botonCerrar: { width: 44, height: 44, flexShrink: 0, alignItems: "center", justifyContent: "center", borderRadius: radio.md, borderWidth: 1, borderColor: colores.borde, backgroundColor: colores.superficie },
  logoMenu: { flexShrink: 0, width: 42, height: 42, borderRadius: radio.md, alignItems: "center", justifyContent: "center", backgroundColor: colores.primarioSuave },
  tarjetaCuenta: { flexDirection: "row", alignItems: "center", gap: espaciado.md, padding: espaciado.md, borderRadius: radio.lg, backgroundColor: colores.superficieHundida },
  avatarCuenta: { width: 44, height: 44, flexShrink: 0, borderRadius: radio.full, alignItems: "center", justifyContent: "center", backgroundColor: colores.primario },
  inicialCuenta: { ...tipografia.cuerpoFuerte, color: colores.textoInvertido },
  perfilTextos: { flex: 1, minWidth: 0 },
  perfilNombre: { ...tipografia.cuerpoFuerte, color: colores.texto },
  tipoCuentaPerfil: { ...tipografia.detalle, color: colores.textoSecundario, marginTop: espaciado.xxs },
  etiquetaMenu: { ...tipografia.micro, color: colores.textoTenue, marginTop: espaciado.xl, marginBottom: espaciado.sm, paddingHorizontal: espaciado.xs },
  listaMenu: { gap: espaciado.xs },
  itemMenu: { width: "100%", minHeight: 70, flexDirection: "row", alignItems: "center", paddingHorizontal: espaciado.sm, paddingVertical: espaciado.sm, borderRadius: radio.lg },
  itemActivo: { borderWidth: 1, borderColor: colores.primarioBorde, backgroundColor: colores.primarioSuave },
  indicadorActivo: { width: 3, height: 36, flexShrink: 0, borderRadius: radio.full, backgroundColor: colores.primario, marginRight: espaciado.sm },
  indicadorInactivo: { backgroundColor: "transparent" },
  iconoItem: { width: 40, height: 40, flexShrink: 0, borderRadius: radio.md, alignItems: "center", justifyContent: "center", backgroundColor: colores.superficieHundida, marginRight: espaciado.md },
  iconoItemActivo: { backgroundColor: colores.primario },
  textosItemMenu: { flex: 1, minWidth: 0, gap: 1 },
  textoMenu: { ...tipografia.cuerpoFuerte, color: colores.textoSecundario },
  textoActivo: { color: colores.primarioOscuro },
  descripcionMenu: { ...tipografia.detalle, color: colores.textoTenue },
  presionado: { opacity: 0.8, transform: [{ scale: 0.99 }] },
});
