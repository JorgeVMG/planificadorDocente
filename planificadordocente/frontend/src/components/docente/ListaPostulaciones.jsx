/**
 * PESTAÑA "MIS POSTULACIONES" (Mis aulas)
 * -----------------------------------------------------------------------------
 * Todo lo que el docente pidió y todavía no es una materia suya:
 *   - pedidos para dar una materia libre (esperando respuesta o rechazados),
 *   - pedidos "a futuro" sobre materias que hoy da otro docente,
 *   - ofrecimientos como suplente (esperando, rechazados o aceptados).
 * Los que esperan respuesta se pueden retirar; los rechazados, quitar de la lista.
 *
 * Server Component. `postulaciones` es la respuesta de GET /docente/solicitudes.
 */

import Link from "next/link";
import BotonConfirmar from "@/components/ui/BotonConfirmar";
import { retirarSolicitud } from "@/lib/acciones-docente";
import { NOMBRE_TURNO } from "@/components/institucion/textos";
import { formatoFechaHora } from "@/lib/formatos";
import { hrefExplorar } from "@/components/docente/enlacesExplorar";

/**
 * Cómo se muestra cada postulación: qué pidió y en qué quedó.
 * `estado` es el de la fila (pendiente, rechazada, aceptada); `situacion`, la
 * que calcula la API mirando también la materia (en_espera, fijo...).
 */
function describir(p) {
  const comoSuplente = p.tipo === "suplente";
  const pedido = comoSuplente ? "Como suplente" : p.situacion === "en_espera" ? "Para dar la materia a futuro" : "Para dar la materia";

  if (p.estado === "rechazada") {
    return { pedido, estado: "No aceptado", color: "bg-red-50 text-bordo", nota: null, accion: "Quitar" };
  }
  if (p.estado === "aceptada") {
    return {
      pedido,
      estado: p.situacion === "fijo" ? "Suplente fijo" : "Aceptado",
      color: "bg-emerald-50 text-verde",
      nota: "La institución te puede asignar cuando el titular se tome una licencia.",
      accion: null,
    };
  }
  if (p.situacion === "en_espera") {
    return {
      pedido,
      estado: "En espera",
      color: "bg-amber-50 text-amber-800",
      nota: "Hoy la da otro docente. La institución lo puede aceptar cuando la materia quede libre.",
      accion: "Retirar",
    };
  }
  return { pedido, estado: "Esperando respuesta", color: "bg-amber-50 text-amber-800", nota: null, accion: "Retirar" };
}

export default function ListaPostulaciones({ postulaciones }) {
  if (postulaciones.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[#c5d2dd] bg-white p-8 text-sm text-zinc-600">
        <p className="font-medium text-tinta">No tenés postulaciones.</p>
        <p className="mt-1">
          En{" "}
          <Link href={hrefExplorar()} className="font-medium text-celeste hover:underline">Explorar instituciones</Link>{" "}
          podés pedir una materia sin docente, anotarte a futuro en una que ya tiene, u ofrecerte como suplente.
        </p>
      </div>
    );
  }

  return (
    <ul className="divide-y divide-renglon overflow-hidden rounded-xl border border-renglon bg-white">
      {postulaciones.map((p) => {
        const d = describir(p);
        return (
          <li key={p.id} className="grid grid-cols-1 gap-3 px-5 py-4 sm:grid-cols-[1fr_auto] sm:items-start">
            <div className="min-w-0">
              <p className="text-sm text-zinc-500">{p.institucion}</p>
              <p className="font-semibold text-tinta">{p.materia}</p>
              <p className="text-sm text-zinc-600">
                {p.aula}, turno {NOMBRE_TURNO[p.turno]?.toLowerCase()}, {p.anioLectivo}
              </p>
              <p className="mt-2 text-sm text-zinc-700">
                {d.pedido}, enviado el{" "}
                <time dateTime={p.fecha} className="tabular-nums">{formatoFechaHora(p.fecha).slice(0, 10)}</time>
              </p>
              {p.mensaje && (
                <blockquote className="mt-2 border-l-2 border-renglon pl-3 text-sm text-zinc-600">{p.mensaje}</blockquote>
              )}
              {d.nota && <p className="mt-2 text-sm text-zinc-500">{d.nota}</p>}
            </div>
            <div className="flex items-center gap-3 sm:flex-col sm:items-end">
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${d.color}`}>{d.estado}</span>
              {d.accion && (
                <BotonConfirmar
                  accion={retirarSolicitud}
                  id={p.id}
                  etiqueta={d.accion}
                  descripcion={`${d.accion} la postulación a ${p.materia} de ${p.aula}`}
                />
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
