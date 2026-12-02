import { ActivityIndicator, ScrollView, StyleSheet, Text } from "react-native";

import Aviso from "../../../components/Aviso.js";
import { colores, espaciado, tipografia } from "../../../lib/tema.js";
import MarcoDocente from "../components/MarcoDocente.js";
import TarjetaCursada from "../components/TarjetaCursada.js";
import useCursadas from "../hooks/useCursadas.js";

export default function Cursos() {
  const { cursadas, cargando, error } = useCursadas();
  return (
    <MarcoDocente titulo="Cursos" subtitulo="Tus materias asignadas.">
      <ScrollView contentContainerStyle={estilos.contenido}>
        {error ? <Aviso texto={error} /> : cargando ? <ActivityIndicator color={colores.primario} /> : cursadas.length ? (
          cursadas.map((cursada) => <TarjetaCursada key={cursada.cursadaId} cursada={cursada} />)
        ) : <Text style={estilos.vacio}>Todavía no tenés cursos asignados.</Text>}
      </ScrollView>
    </MarcoDocente>
  );
}

const estilos = StyleSheet.create({
  contenido: { padding: espaciado.lg, gap: espaciado.md },
  vacio: { ...tipografia.cuerpo, color: colores.textoSecundario, padding: espaciado.lg, backgroundColor: colores.superficie },
});
