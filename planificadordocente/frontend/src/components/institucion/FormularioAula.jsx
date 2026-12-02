"use client";
/**
 * FORMULARIO "NUEVO CURSO"
 * -----------------------------------------------------------------------------
 * Un curso es "3° B, turno mañana, 2026" (en la base: tabla aulas). Las
 * materias y sus horarios se agregan después, dentro de la tarjeta del curso.
 *
 * Nivel: desplegable (nota de la cátedra). Viene preseleccionado con el nivel
 * de la institución, que es lo más común; se puede cambiar en escuelas que
 * tienen más de un nivel.
 */

import { useActionState } from "react";
import { crearAula } from "@/lib/acciones-institucion";
import CampoTexto from "@/components/ui/CampoTexto";
import CampoSelector from "@/components/ui/CampoSelector";
import Boton from "@/components/ui/Boton";
import Alerta from "@/components/ui/Alerta";
import { NOMBRE_TURNO, NOMBRE_NIVEL } from "@/components/institucion/textos";

const aOpciones = (mapa) => Object.entries(mapa).map(([valor, etiqueta]) => ({ valor, etiqueta }));
const OPCIONES_TURNO = aOpciones(NOMBRE_TURNO);
const OPCIONES_NIVEL = aOpciones(NOMBRE_NIVEL);

export default function FormularioAula({ anioActual, nivelInstitucion }) {
  const [estado, accion, cargando] = useActionState(crearAula, { intento: 0, valores: {}, errores: {} });
  const valores = estado?.valores ?? {};
  const errores = estado?.errores ?? {};

  return (
    <form key={estado?.intento} action={accion} noValidate className="flex flex-col gap-4">
      {estado?.mensaje && <Alerta>{estado.mensaje}</Alerta>}

      <CampoTexto nombre="nombre" etiqueta="Curso (año y división)" placeholder="Ej.: 3° B"
        valorInicial={valores.nombre} error={errores.nombre} />
      <div className="grid grid-cols-2 gap-3">
        <CampoSelector nombre="turno" etiqueta="Turno" opciones={OPCIONES_TURNO} textoVacio="Elegí"
          valorInicial={valores.turno} error={errores.turno} />
        <CampoTexto nombre="anioLectivo" etiqueta="Año lectivo" inputMode="numeric"
          valorInicial={valores.anioLectivo ?? String(anioActual)} error={errores.anioLectivo} />
      </div>
      {/* ?? : si el envío falló, se respeta lo que había elegido (aunque sea
          "Sin especificar", que llega como ""). Si es la primera vez, el de la
          institución. */}
      <CampoSelector nombre="nivel" etiqueta="Nivel" opciones={OPCIONES_NIVEL} textoVacio="Sin especificar"
        valorInicial={valores.nivel ?? nivelInstitucion ?? ""} error={errores.nivel} />

      <Boton cargando={cargando} textoCargando="Creando...">Crear curso</Boton>
    </form>
  );
}