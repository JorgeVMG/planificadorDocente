"use client";
/**
 * FILTROS DE LICENCIAS: institución (solo el docente) y año
 * -----------------------------------------------------------------------------
 * Dos desplegables y nada más. El filtro vive en la dirección (?institucion=&anio=)
 * y lo resuelve la API: se puede compartir el link y "atrás" deshace el filtro.
 *
 *   ruta           "/docente/licencias" o "/institucion/licencias"
 *   instituciones  [{ id, nombre }] — si falta, no se muestra ese select
 *   institucion    id elegido ("" = todas)
 *   anios          [2026, 2025, ...]
 *   anio           año que se está mostrando
 *   extra          otros parámetros que hay que conservar ({ estado: "resueltas" })
 */

import { useTransition } from "react";
import { useRouter } from "next/navigation";

const CLASE_SELECT =
  "rounded-lg border border-[#c5d2dd] bg-white px-3 py-2 text-sm text-tinta outline-none focus:border-celeste focus:ring-2 focus:ring-celeste/20";

export default function FiltrosLicencias({ ruta, instituciones, institucion = "", anios, anio, extra = {} }) {
  const router = useRouter();
  const [cargando, iniciar] = useTransition();

  function ir(cambios) {
    const parametros = new URLSearchParams();
    const valores = { ...extra, institucion, anio, ...cambios };
    for (const [clave, valor] of Object.entries(valores)) {
      if (valor !== "" && valor !== undefined && valor !== null) parametros.set(clave, String(valor));
    }
    const consulta = parametros.toString();
    iniciar(() => router.replace(consulta ? `${ruta}?${consulta}` : ruta, { scroll: false }));
  }

  return (
    <div className={`flex flex-wrap gap-2 ${cargando ? "opacity-60" : ""}`} aria-busy={cargando}>
      {instituciones && (
        <>
          <label htmlFor="filtro-institucion" className="sr-only">Institución</label>
          <select id="filtro-institucion" value={institucion} onChange={(e) => ir({ institucion: e.target.value })}
            className={`${CLASE_SELECT} min-w-0 flex-1 sm:max-w-xs`}>
            <option value="">Todas mis instituciones</option>
            {instituciones.map((i) => (
              <option key={i.id} value={String(i.id)}>{i.nombre}</option>
            ))}
          </select>
        </>
      )}
      <label htmlFor="filtro-anio" className="sr-only">Año</label>
      <select id="filtro-anio" value={String(anio)} onChange={(e) => ir({ anio: e.target.value })} className={`${CLASE_SELECT} w-28`}>
        {anios.map((a) => (
          <option key={a} value={String(a)}>{a}</option>
        ))}
      </select>
    </div>
  );
}
