"use client";
/**
 * BOTÓN QUE ABRE EL PEDIDO DE UNA MATERIA (Mis aulas → Explorar)
 * -----------------------------------------------------------------------------
 * En la lista hay muchas materias: mostrar un formulario abierto en cada una
 * sería una pared de cajas de texto. Este botón abre el formulario solo en la
 * materia elegida (estado local con useState) y el foco va directo al mensaje.
 *
 * Sirve para las tres formas de postularse, según `tipo` y los textos:
 *   - tipo "titular" en una materia libre     → "Postularme"
 *   - tipo "titular" en una materia con docente → "Anotarme a futuro"
 *   - tipo "suplente"                          → "Ofrecerme de suplente"
 *
 * `explicacion` (opcional) se muestra arriba del formulario abierto, para que
 * quede claro qué se está pidiendo.
 *
 * Cuando el pedido sale bien, la página se redibuja con la materia en su
 * nuevo estado y este componente desaparece solo.
 */

import { useState } from "react";
import FormularioSolicitud from "@/components/docente/FormularioSolicitud";

const ESTILO = {
  // La acción principal de la fila (materia libre): botón lleno.
  principal: "bg-celeste text-white hover:bg-sky-800",
  // Las acciones sobre una materia con docente: contorno, más discretas.
  secundario: "border border-celeste/40 bg-white text-celeste hover:border-celeste hover:bg-sky-50",
};

export default function BotonPostularme({
  cursadaId,
  materia,
  tipo = "titular",
  textoBoton = "Postularme",
  textoEnviar = "Enviar pedido",
  explicacion,
  variante = "principal",
}) {
  const [abierto, setAbierto] = useState(false);

  if (!abierto) {
    return (
      <button
        type="button"
        onClick={() => setAbierto(true)}
        aria-label={`${textoBoton}: ${materia}`}
        className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${ESTILO[variante] ?? ESTILO.principal}`}
      >
        {textoBoton}
      </button>
    );
  }

  return (
    <div className="flex w-full flex-col gap-2 rounded-lg border border-renglon bg-hoja p-3">
      {explicacion && <p className="text-sm text-zinc-600">{explicacion}</p>}
      <FormularioSolicitud cursadaId={cursadaId} tipo={tipo} textoBoton={textoEnviar} autoFocus />
      <button type="button" onClick={() => setAbierto(false)} className="self-start text-sm text-zinc-600 hover:underline">
        Cancelar
      </button>
    </div>
  );
}
