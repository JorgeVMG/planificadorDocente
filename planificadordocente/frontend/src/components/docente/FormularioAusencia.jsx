"use client";
/**
 * FORMULARIO "REGISTRAR AUSENCIA"
 * -----------------------------------------------------------------------------
 * Materia (curso afectado), fecha, motivo, detalle y contenidos que quedan
 * pendientes. La casilla "Avisar en el mural" publica un aviso "Sin clase..."
 * en el curso; el motivo NO se publica (es de uso personal).
 *
 * cursadas = las materias del docente (GET /docente/cursadas).
 */

import { useActionState } from "react";
import { registrarAusencia } from "@/lib/acciones-ausencias";
import { NOMBRE_MOTIVO, hoyArgentina } from "@/lib/formatos";
import CampoTexto from "@/components/ui/CampoTexto";
import CampoSelector from "@/components/ui/CampoSelector";
import Boton from "@/components/ui/Boton";
import Alerta from "@/components/ui/Alerta";

const OPCIONES_MOTIVO = Object.entries(NOMBRE_MOTIVO).map(([valor, etiqueta]) => ({ valor, etiqueta }));

export default function FormularioAusencia({ cursadas, cursadaInicial = "" }) {
  const [estado, accion, cargando] = useActionState(registrarAusencia, { intento: 0, valores: {}, errores: {} });
  const valores = estado?.valores ?? {};
  const errores = estado?.errores ?? {};

  const opcionesMateria = cursadas.map((c) => ({
    valor: String(c.cursadaId),
    etiqueta: `${c.materia} · ${c.aula} · ${c.institucion}`,
  }));

  return (
    <form key={estado?.intento} action={accion} noValidate className="flex flex-col gap-4">
      {estado?.mensaje && <Alerta>{estado.mensaje}</Alerta>}
      {estado?.exito && <Alerta tipo="info">{estado.exito}</Alerta>}

      <CampoSelector nombre="cursadaId" etiqueta="Materia y curso" opciones={opcionesMateria} textoVacio="Elegí la materia"
        valorInicial={valores.cursadaId ?? cursadaInicial} error={errores.cursadaId} />
      <div className="grid grid-cols-2 gap-3">
        <CampoTexto nombre="fecha" etiqueta="Fecha" tipo="date"
          valorInicial={valores.fecha ?? hoyArgentina()} error={errores.fecha} />
        <CampoSelector nombre="motivo" etiqueta="Motivo" opciones={OPCIONES_MOTIVO} textoVacio="Elegí"
          valorInicial={valores.motivo} error={errores.motivo} />
      </div>
      <CampoTexto nombre="detalle" etiqueta="Detalle (opcional)" placeholder="Ej.: control anual"
        valorInicial={valores.detalle} error={errores.detalle} />

      <div className="flex flex-col gap-1">
        <label htmlFor="contenidosPendientes" className="text-sm font-medium text-zinc-700">
          Contenidos que quedan pendientes (opcional)
        </label>
        <textarea id="contenidosPendientes" name="contenidosPendientes" rows={3} defaultValue={valores.contenidosPendientes}
          placeholder="Ej.: Fracciones equivalentes y la corrección del TP 2"
          className="rounded-md border border-zinc-300 px-3 py-2 text-zinc-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100" />
        {errores.contenidosPendientes && <p className="text-sm text-red-600">{errores.contenidosPendientes}</p>}
      </div>

      <label className="flex items-start gap-2 text-sm text-zinc-700">
        <input type="checkbox" name="avisarEnMural" defaultChecked={valores.avisarEnMural ?? true} className="mt-1" />
        <span>
          Avisar a los alumnos en el mural del curso
          <span className="block text-xs text-zinc-500">Se publica &quot;Sin clase…&quot; ese día, sin el motivo.</span>
        </span>
      </label>

      <Boton cargando={cargando} textoCargando="Registrando...">Registrar ausencia</Boton>
      <p className="text-xs text-zinc-500">
        Este registro es para tu seguimiento personal y no reemplaza la justificación oficial ante la institución.
      </p>
    </form>
  );
}
