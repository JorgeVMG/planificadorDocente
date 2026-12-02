"use client";
/**
 * FILTROS DE "EXPLORAR INSTITUCIONES": nivel y "solo con materias libres"
 * -----------------------------------------------------------------------------
 * Un desplegable con los niveles y una casilla. Al cambiar, la página se
 * vuelve a pedir con los filtros en la dirección y los resuelve la API
 * (?nivel=&libres=). Se conservan el texto buscado; la institución elegida se
 * deja de mostrar, porque puede no estar en la lista filtrada.
 */

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { NOMBRE_NIVEL } from "@/components/institucion/textos";
import { hrefExplorar } from "@/components/docente/enlacesExplorar";

const CLASE_SELECT =
  "rounded-md border border-[#c5d2dd] bg-white px-3 py-2 text-sm text-tinta outline-none focus:border-celeste focus:ring-2 focus:ring-celeste/20";

export default function FiltrosExplorar({ buscar = "", nivel = "", libres = false }) {
  const router = useRouter();
  const [cargando, iniciar] = useTransition();

  function ir(cambios) {
    iniciar(() => router.replace(hrefExplorar({ buscar, nivel, libres, ...cambios }), { scroll: false }));
  }

  return (
    <div className={`flex flex-wrap items-end gap-x-4 gap-y-2 ${cargando ? "opacity-60" : ""}`} aria-busy={cargando}>
      <div className="flex flex-col gap-1">
        <label htmlFor="filtro-nivel" className="text-sm font-medium text-zinc-700">Nivel</label>
        <select id="filtro-nivel" value={nivel} onChange={(e) => ir({ nivel: e.target.value })} className={`${CLASE_SELECT} w-44`}>
          <option value="">Todos los niveles</option>
          {Object.entries(NOMBRE_NIVEL).map(([valor, nombre]) => (
            <option key={valor} value={valor}>{nombre}</option>
          ))}
        </select>
      </div>
      <label className="flex cursor-pointer items-center gap-2 py-2 text-sm text-zinc-700">
        <input
          type="checkbox"
          checked={libres}
          onChange={(e) => ir({ libres: e.target.checked })}
          className="size-4 accent-[var(--celeste)]"
        />
        Solo con materias sin docente
      </label>
    </div>
  );
}
