/**
 * TIRA DE DÍAS POR CURSO DE UNA LICENCIA
 * -----------------------------------------------------------------------------
 * Una fila por curso y una celda por cada día en que ese curso tiene clase
 * dentro de la licencia (curso.dias, lo calcula la API con sus horarios, sin
 * feriados). Celeste = con suplente, bordó = suspendida, rayada = sin resolver.
 * Con muchas clases (licencias largas) las celdas se afinan para que entren.
 *
 *   cursos   licencia.cursos de la API
 *   extra    (opcional) curso => nodo que va al final de la fila (acciones de la institución)
 */

import { formatoFechaCorta, NOMBRE_RESOLUCION } from "@/lib/formatos";

const CELDA = { suplente: "bg-celeste", suspendida: "bg-bordo", pendiente: "celda-sin-resolver" };
const TEXTO = { suplente: "text-celeste", suspendida: "text-bordo", pendiente: "text-zinc-500" };

const MUCHAS_CLASES = 15;

function textoResolucion(curso) {
  if (curso.resolucion === "suplente") return `Suplente: ${curso.suplente}`;
  if (curso.resolucion === "suspendida") return curso.automatica ? "Suspendida automáticamente" : "Clase suspendida";
  return "Sin resolver";
}

export default function TiraDeDias({ cursos, extra }) {
  return (
    <ul className="flex flex-col">
      {cursos.map((curso) => {
        const muchas = curso.dias.length > MUCHAS_CLASES;
        return (
          <li key={curso.id} className="grid grid-cols-1 items-center gap-x-4 gap-y-2 border-t border-[#edf1f5] py-2.5 text-sm sm:grid-cols-[9rem_minmax(0,1fr)_auto]">
            <span className="font-medium text-tinta">
              {curso.materia}, {curso.aula}
            </span>

            {curso.dias.length === 0 ? (
              <span className="text-xs text-zinc-500">Sin clases en esas fechas</span>
            ) : (
              <span
                role="img"
                aria-label={`${curso.dias.length} ${curso.dias.length === 1 ? "clase" : "clases"}: ${NOMBRE_RESOLUCION[curso.resolucion].toLowerCase()}`}
                className={`flex flex-wrap ${muchas ? "gap-0.5" : "gap-1"}`}
              >
                {curso.dias.map((dia) => (
                  <span key={dia} title={formatoFechaCorta(dia)}
                    className={`${muchas ? "h-5 w-1.5 rounded-sm" : "size-5 rounded-[5px]"} ${CELDA[curso.resolucion]}`} />
                ))}
                {muchas && <span className="ml-1.5 self-center text-xs text-zinc-500">{curso.dias.length} clases</span>}
              </span>
            )}

            <span className="flex flex-wrap items-center gap-2 sm:justify-end">
              {extra ? extra(curso) : <span className={`text-xs ${TEXTO[curso.resolucion]}`}>{textoResolucion(curso)}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Leyenda de colores (una por página, debajo de la línea de tiempo). */
export function LeyendaTira() {
  const items = [
    ["bg-celeste", "Con suplente"],
    ["bg-bordo", "Clase suspendida"],
    ["celda-sin-resolver", "Sin resolver"],
  ];
  return (
    <p className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-zinc-500">
      {items.map(([clase, texto]) => (
        <span key={texto} className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className={`size-3 rounded-[3px] ${clase}`} />
          {texto}
        </span>
      ))}
    </p>
  );
}
