/**
 * ETIQUETA DE LA JUSTIFICACIÓN DE UNA LICENCIA
 * En trámite (gris), Justificada (verde) o Injustificada (bordó), con ícono:
 * el color nunca es la única pista.
 */

import { NOMBRE_JUSTIFICACION } from "@/lib/formatos";

const ESTILO = {
  pendiente: { clase: "bg-zinc-100 text-zinc-600", trazo: "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z" },
  justificada: { clase: "bg-[#e3f1eb] text-verde", trazo: "M8 12.5l2.5 2.5L16 9.5M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z" },
  injustificada: { clase: "bg-[#f6e3e4] text-bordo", trazo: "M9 9l6 6M15 9l-6 6M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z" },
};

export default function EtiquetaEstado({ justificacion }) {
  const { clase, trazo } = ESTILO[justificacion] ?? ESTILO.pendiente;
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${clase}`}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-3.5">
        <path d={trazo} />
      </svg>
      {NOMBRE_JUSTIFICACION[justificacion] ?? justificacion}
    </span>
  );
}
