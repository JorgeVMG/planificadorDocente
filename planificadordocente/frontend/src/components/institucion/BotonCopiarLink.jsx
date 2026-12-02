"use client";
/**
 * COPIAR EL LINK DE INVITACIÓN DE UNA MATERIA
 * -----------------------------------------------------------------------------
 * El link completo se arma en el navegador con window.location.origin, así
 * funciona igual en localhost:3000 que en el dominio final, sin configurar nada.
 * La página /unirse/<codigo> la arma la próxima fase (solicitud del docente).
 */

import { useState } from "react";

export default function BotonCopiarLink({ codigo, materia }) {
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    const link = `${window.location.origin}/unirse/${codigo}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000); // el "¡Copiado!" se va a los 2 s
    } catch {
      // Sin permiso de portapapeles: mostramos el link para copiarlo a mano.
      window.prompt("Copiá el link de invitación:", link);
    }
  }

  return (
    <button
      type="button"
      onClick={copiar}
      aria-label={`Copiar el link de invitación de ${materia}`}
      className="rounded-md border border-zinc-300 px-2 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
    >
      {/* aria-live: el lector de pantalla anuncia el cambio a "¡Copiado!" */}
      <span aria-live="polite">{copiado ? "¡Copiado!" : "Copiar link"}</span>
    </button>
  );
}