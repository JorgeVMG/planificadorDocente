import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import Aviso from "../../../components/Aviso.js";
import Boton from "../../../components/Boton.js";
import { apiRequest } from "../../../lib/api.js";
import { colores, espaciado, radio, tipografia } from "../../../lib/tema.js";
import MarcoDocente from "../components/MarcoDocente.js";

const CAMPOS = [
  ["nombre", "Nombre"], ["apellido", "Apellido"], ["telefono", "Teléfono"],
  ["fechaNacimiento", "Fecha de nacimiento (AAAA-MM-DD)"], ["titulo", "Título docente"], ["domicilio", "Domicilio"],
];

export default function DatosPersonales() {
  const [perfil, setPerfil] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");

  useEffect(() => {
    let activa = true;
    apiRequest("/docente/perfil").then((datos) => { if (activa) setPerfil(datos.perfil); })
      .catch((error) => { if (activa) setMensaje(error.message); })
      .finally(() => { if (activa) setCargando(false); });
    return () => { activa = false; };
  }, []);

  async function guardar() {
    setGuardando(true); setMensaje("");
    try {
      const datos = await apiRequest("/docente/perfil", { metodo: "PUT", cuerpo: Object.fromEntries(CAMPOS.map(([campo]) => [campo, perfil[campo] ?? ""])) });
      setPerfil(datos.perfil); setMensaje("Tus datos quedaron guardados.");
    } catch (error) { setMensaje(error.message); }
    finally { setGuardando(false); }
  }

  return (
    <MarcoDocente titulo="Datos personales" subtitulo="El DNI y el email identifican tu cuenta y no se pueden cambiar.">
      <ScrollView contentContainerStyle={estilos.contenido} keyboardShouldPersistTaps="handled">
        {mensaje ? <Aviso texto={mensaje} tipo={mensaje.includes("guardados") ? "exito" : "error"} /> : null}
        {cargando ? <ActivityIndicator color={colores.primario} /> : perfil ? <>
          <Campo etiqueta="DNI" valor={perfil.dni} editable={false} />
          <Campo etiqueta="Email" valor={perfil.email} editable={false} />
          {CAMPOS.map(([campo, etiqueta]) => <Campo key={campo} etiqueta={etiqueta} valor={perfil[campo] ?? ""} onChangeText={(valor) => setPerfil((actual) => ({ ...actual, [campo]: valor }))} />)}
          <Boton titulo="Guardar cambios" cargando={guardando} onPress={guardar} />
        </> : null}
      </ScrollView>
    </MarcoDocente>
  );
}

function Campo({ etiqueta, valor, editable = true, onChangeText }) {
  return <View style={estilos.campo}><Text style={estilos.etiqueta}>{etiqueta}</Text><TextInput value={valor} editable={editable} onChangeText={onChangeText} style={[estilos.input, !editable && estilos.soloLectura]} /></View>;
}

const estilos = StyleSheet.create({ contenido: { padding: espaciado.lg, gap: espaciado.md }, campo: { gap: espaciado.xs }, etiqueta: { ...tipografia.etiqueta, color: colores.texto }, input: { ...tipografia.cuerpo, minHeight: 48, paddingHorizontal: espaciado.md, borderWidth: 1, borderColor: colores.borde, borderRadius: radio.md, backgroundColor: colores.superficie, color: colores.texto }, soloLectura: { backgroundColor: colores.superficieHundida, color: colores.textoSecundario } });
