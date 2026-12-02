"use client";
/**
 * PREFERENCIAS DE NOTIFICACIONES (requisito "personalizar notificaciones")
 * -----------------------------------------------------------------------------
 * Con cuántos días de anticipación avisarle al docente lo que tiene que
 * preparar, de qué (temas, exámenes y TP) y si además quiere un correo.
 * El correo solo se puede activar si el servidor tiene el SMTP configurado
 * (preferencias.emailDisponible).
 */

import { useActionState } from "react";
import { guardarPreferencias } from "@/lib/acciones-notificaciones";
import Boton from "@/components/ui/Boton";
import Alerta from "@/components/ui/Alerta";

const OPCIONES_DIAS = [1, 2, 3, 5, 7, 10, 14];

export default function FormularioPreferencias({ preferencias }) {
  const [estado, accion, cargando] = useActionState(guardarPreferencias, {
    intento: 0,
    valores: preferencias,
    errores: {},
    mensaje: null,
  });
  const valores = estado.valores ?? preferencias;
  const errores = estado.errores ?? {};

  return (
    <form key={estado.intento} action={accion} noValidate className="flex flex-col gap-4">
      {estado.mensaje && <Alerta>{estado.mensaje}</Alerta>}
      {estado.exito && (
        <Alerta tipo="info">
          Preferencias guardadas.
          {estado.nuevos > 0 && ` Hay ${estado.nuevos} ${estado.nuevos === 1 ? "aviso nuevo" : "avisos nuevos"} con la nueva anticipación.`}
        </Alerta>
      )}

      <div className="flex flex-col gap-1">
        <label htmlFor="anticipacionDias" className="text-sm font-medium text-zinc-700">
          Avisarme con anticipación de
        </label>
        <select id="anticipacionDias" name="anticipacionDias" defaultValue={String(valores.anticipacionDias)}
          className="w-full rounded-md border border-zinc-300 px-3 py-2 text-zinc-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100 sm:w-60">
          {OPCIONES_DIAS.map((d) => (
            <option key={d} value={d}>{d === 1 ? "1 día" : `${d} días`}</option>
          ))}
        </select>
        {errores.anticipacionDias && <p className="text-sm text-red-600">{errores.anticipacionDias}</p>}
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium text-zinc-700">Avisarme de</legend>
        <label className="flex items-center gap-2 text-sm text-zinc-700">
          <input type="checkbox" name="temas" defaultChecked={valores.temas} />
          Los temas que tengo que dar (de la planificación)
        </label>
        <label className="flex items-center gap-2 text-sm text-zinc-700">
          <input type="checkbox" name="examenes" defaultChecked={valores.examenes} />
          Los exámenes y las entregas de trabajos prácticos
        </label>
      </fieldset>

      <div className="flex flex-col gap-1">
        <label className={`flex items-center gap-2 text-sm ${preferencias.emailDisponible ? "text-zinc-700" : "text-zinc-400"}`}>
          <input type="checkbox" name="email" defaultChecked={valores.email} disabled={!preferencias.emailDisponible} />
          Además, mandarme un correo (lo importante al momento; lo demás, en un resumen diario a las 18 h)
        </label>
        {!preferencias.emailDisponible && (
          <p className="text-xs text-zinc-500">El envío de correos todavía no está configurado en el servidor.</p>
        )}
        {errores.email && <p className="text-sm text-red-600">{errores.email}</p>}
      </div>

      <div>
        <Boton cargando={cargando} textoCargando="Guardando...">Guardar preferencias</Boton>
      </div>
    </form>
  );
}
