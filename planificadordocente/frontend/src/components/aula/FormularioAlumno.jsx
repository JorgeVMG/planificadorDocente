"use client";
/**
 * FORMULARIO "AGREGAR ALUMNO" AL CURSO
 * -----------------------------------------------------------------------------
 * Apellido y nombre son obligatorios. El DNI es opcional, pero conviene
 * cargarlo: si otro docente del mismo curso ya cargó a ese alumno, la API lo
 * reconoce por el DNI y no lo duplica.
 */

import { useActionState } from "react";
import { agregarAlumno } from "@/lib/acciones-planilla";
import CampoTexto from "@/components/ui/CampoTexto";
import Boton from "@/components/ui/Boton";
import Alerta from "@/components/ui/Alerta";

export default function FormularioAlumno({ cursadaId }) {
  const [estado, accion, cargando] = useActionState(agregarAlumno, { intento: 0, valores: {}, errores: {} });
  const valores = estado?.valores ?? {};
  const errores = estado?.errores ?? {};

  return (
    // key = intento: después de cada envío el formulario se dibuja de nuevo
    // (en blanco si salió bien, con lo escrito si hubo error).
    <form key={estado?.intento} action={accion} noValidate className="flex flex-col gap-3">
      <input type="hidden" name="cursadaId" value={cursadaId} />
      {estado?.mensaje && <Alerta>{estado.mensaje}</Alerta>}
      {estado?.exito && <Alerta tipo="info">{estado.exito}</Alerta>}

      <CampoTexto nombre="apellido" etiqueta="Apellido" autoComplete="off"
        valorInicial={valores.apellido} error={errores.apellido} />
      <CampoTexto nombre="nombre" etiqueta="Nombre" autoComplete="off"
        valorInicial={valores.nombre} error={errores.nombre} />
      <CampoTexto nombre="dni" etiqueta="DNI (opcional)" inputMode="numeric" placeholder="Sin puntos"
        valorInicial={valores.dni} error={errores.dni} />
      <CampoTexto nombre="contactoTutor" etiqueta="Contacto del tutor (opcional)" placeholder="Nombre y teléfono"
        valorInicial={valores.contactoTutor} error={errores.contactoTutor} />

      <Boton cargando={cargando} textoCargando="Agregando...">Agregar alumno</Boton>
    </form>
  );
}
