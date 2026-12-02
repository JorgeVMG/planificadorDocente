"use client";
/**
 * FORMULARIO "NUEVA EVALUACIÓN": nombre, fecha, período y la nota de cada alumno
 * -----------------------------------------------------------------------------
 * Hay un campo name="nota-<matriculaId>" por alumno. Los que se dejan vacíos
 * no se mandan (ese alumno no tiene nota en esta evaluación). Se acepta coma
 * decimal: "7,5" se convierte en 7.5 en la Server Action.
 */

import { useActionState } from "react";
import { cargarEvaluacion } from "@/lib/acciones-planilla";
import { PERIODOS, hoyArgentina } from "@/lib/formatos";
import CampoTexto from "@/components/ui/CampoTexto";
import CampoSelector from "@/components/ui/CampoSelector";
import Boton from "@/components/ui/Boton";
import Alerta from "@/components/ui/Alerta";

const OPCIONES_PERIODO = PERIODOS.map((p) => ({ valor: p, etiqueta: p }));

export default function FormularioEvaluacion({ cursadaId, alumnos }) {
  const [estado, accion, cargando] = useActionState(cargarEvaluacion, { intento: 0, valores: {}, errores: {} });
  const valores = estado?.valores ?? {};
  const errores = estado?.errores ?? {};
  const notasEscritas = valores.notas ?? {};

  return (
    <form key={estado?.intento} action={accion} noValidate className="flex flex-col gap-3">
      <input type="hidden" name="cursadaId" value={cursadaId} />
      {estado?.mensaje && <Alerta>{estado.mensaje}</Alerta>}
      {errores.notas && <Alerta>{errores.notas}</Alerta>}
      {estado?.exito && <Alerta tipo="info">{estado.exito}</Alerta>}

      <CampoTexto nombre="tipoEvaluacion" etiqueta="Evaluación" placeholder="Ej.: TP 1, Prueba de fracciones"
        valorInicial={valores.tipoEvaluacion} error={errores.tipoEvaluacion} />
      <div className="grid grid-cols-2 gap-3">
        <CampoTexto nombre="fecha" etiqueta="Fecha" tipo="date" max={hoyArgentina()}
          valorInicial={valores.fecha ?? hoyArgentina()} error={errores.fecha} />
        <CampoSelector nombre="periodo" etiqueta="Período" opciones={OPCIONES_PERIODO} textoVacio="Sin período"
          valorInicial={valores.periodo ?? ""} error={errores.periodo} />
      </div>

      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 text-sm font-medium text-zinc-700">Notas (1 a 10; vacío = sin nota)</legend>
        <ul className="flex max-h-96 flex-col divide-y divide-zinc-100 overflow-y-auto rounded-md border border-zinc-200">
          {alumnos.map((a) => (
            <li key={a.matriculaId} className="flex items-center justify-between gap-3 px-3 py-1.5">
              <label htmlFor={`nota-${a.matriculaId}`} className="text-sm text-zinc-800">
                {a.apellido}, {a.nombre}
              </label>
              <input id={`nota-${a.matriculaId}`} name={`nota-${a.matriculaId}`} inputMode="decimal"
                defaultValue={notasEscritas[a.matriculaId]} autoComplete="off"
                className="w-16 rounded-md border border-zinc-300 px-2 py-1 text-center tabular-nums text-zinc-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100" />
            </li>
          ))}
        </ul>
      </fieldset>

      <Boton cargando={cargando} textoCargando="Guardando...">Guardar notas</Boton>
    </form>
  );
}
