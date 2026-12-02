"use client";
/**
 * FORMULARIO "PEDIR ACCESO" (página /unirse/<codigo> y Mis aulas → Explorar)
 * -----------------------------------------------------------------------------
 * Un mensaje opcional para la institución y el botón. Cuando la acción sale
 * bien, la página se vuelve a dibujar con el aviso de "pendiente" y este
 * formulario deja de mostrarse.
 *
 * Recibe `codigo` (link) O `cursadaId` (Mis aulas → Explorar): la Server
 * Action elige a qué ruta de la API pedir según cuál venga. Con `cursadaId`
 * también va el `tipo`: "titular" (dar la materia, o anotarse a futuro si ya
 * tiene docente) o "suplente" (ofrecerse para cubrirla).
 *
 * useId: en Explorar puede haber varios formularios en la misma página.
 * Un id fijo ("mensaje") se repetiría y el <label> apuntaría al primero.
 * useId genera uno distinto por formulario.
 */

import { useActionState, useId } from "react";
import { solicitarAcceso } from "@/lib/acciones-docente";
import Boton from "@/components/ui/Boton";
import Alerta from "@/components/ui/Alerta";

const ESTADO_INICIAL = { intento: 0, valores: {}, errores: {}, mensaje: null };

// Un ejemplo de mensaje distinto para cada caso: ayuda a saber qué contar.
const EJEMPLO = {
  titular: "Ej.: Soy la docente titular designada para este curso.",
  suplente: "Ej.: Tengo disponibilidad los martes y jueves a la mañana.",
};

export default function FormularioSolicitud({
  codigo,
  cursadaId,
  tipo = "titular",
  textoBoton = "Pedir acceso",
  autoFocus = false,
}) {
  const [estado, accion, cargando] = useActionState(solicitarAcceso, ESTADO_INICIAL);
  const error = estado?.errores?.mensaje;
  const idMensaje = useId();

  return (
    <form key={estado?.intento} action={accion} noValidate className="flex flex-col gap-3">
      {estado?.mensaje && <Alerta>{estado.mensaje}</Alerta>}
      {codigo ? (
        <input type="hidden" name="codigo" value={codigo} />
      ) : (
        <>
          <input type="hidden" name="cursadaId" value={cursadaId} />
          <input type="hidden" name="tipo" value={tipo} />
        </>
      )}

      <div className="flex flex-col gap-1">
        <label htmlFor={idMensaje} className="text-sm font-medium text-zinc-700">
          Mensaje para la institución <span className="font-normal text-zinc-500">(opcional)</span>
        </label>
        {/* textarea: CampoTexto solo arma <input>, por eso este va a mano */}
        <textarea
          id={idMensaje}
          name="mensaje"
          autoFocus={autoFocus}
          rows={3}
          maxLength={255}
          defaultValue={estado?.valores?.mensaje}
          placeholder={EJEMPLO[tipo] ?? EJEMPLO.titular}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${idMensaje}-error` : undefined}
          className={`rounded-md border px-3 py-2 text-zinc-900 outline-none focus:ring-2 ${
            error ? "border-red-500 focus:ring-red-200" : "border-zinc-300 focus:border-sky-600 focus:ring-sky-100"
          }`}
        />
        {error && <p id={`${idMensaje}-error`} className="text-sm text-red-600">{error}</p>}
      </div>

      <div>
        <Boton cargando={cargando} textoCargando="Enviando...">{textoBoton}</Boton>
      </div>
    </form>
  );
}