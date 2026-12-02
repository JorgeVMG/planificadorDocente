"use client";
/**
 * ¿LA INSTITUCIÓN RECIBE LAS NOTIFICACIONES POR MAIL?
 * -----------------------------------------------------------------------------
 * Un solo interruptor. Lo importante (solicitudes, ausencias, exámenes y TP,
 * planificaciones) llega al momento; lo demás, en un resumen diario a las 18 h.
 * Solo se puede activar si el servidor tiene el SMTP configurado.
 */

import { useActionState } from "react";
import { guardarMailInstitucion } from "@/lib/acciones-notificaciones";
import Boton from "@/components/ui/Boton";
import Alerta from "@/components/ui/Alerta";

export default function FormularioMailInstitucion({ preferencias }) {
  const [estado, accion, cargando] = useActionState(guardarMailInstitucion, {
    intento: 0,
    valores: { email: preferencias.email },
    errores: {},
    mensaje: null,
  });
  const valores = estado.valores ?? preferencias;
  const errores = estado.errores ?? {};

  return (
    <form key={estado.intento} action={accion} noValidate className="flex flex-col gap-4">
      {estado.mensaje && <Alerta>{estado.mensaje}</Alerta>}
      {estado.exito && <Alerta tipo="info">Preferencia guardada.</Alerta>}

      <div className="flex flex-col gap-1">
        <label className={`flex items-center gap-2 text-sm ${preferencias.emailDisponible ? "text-zinc-700" : "text-zinc-400"}`}>
          <input type="checkbox" name="email" defaultChecked={valores.email} disabled={!preferencias.emailDisponible} />
          Recibir las notificaciones por correo
        </label>
        <p className="text-xs text-zinc-500">
          {preferencias.emailDisponible
            ? "Lo importante te llega al momento; lo demás, en un resumen diario a las 18 h."
            : "El envío de correos todavía no está configurado en el servidor."}
        </p>
        {errores.email && <p className="text-sm text-red-600">{errores.email}</p>}
      </div>

      <div>
        <Boton cargando={cargando} textoCargando="Guardando...">Guardar</Boton>
      </div>
    </form>
  );
}
