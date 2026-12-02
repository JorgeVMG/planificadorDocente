"use client";
/**
 * FILTRO DE "MIS AULAS" POR INSTITUCIÓN
 * -----------------------------------------------------------------------------
 * Un desplegable con todas las instituciones donde trabaja el docente. Al
 * elegir una, la página se vuelve a pedir con ?institucion=<clave> y muestra
 * solo sus aulas; "Todas las instituciones" quita el filtro.
 *
 * El filtro vive en la dirección (no en un estado): así se puede compartir el
 * link, y volver atrás con el navegador deshace el filtro.
 *
 *   opciones  [{ clave, nombre, aulas: n }]  (ya ordenadas)
 *   elegida   la clave del filtro actual, o "" si se ven todas
 *   total     cantidad de aulas entre todas las instituciones
 */

import { useTransition } from "react";
import { useRouter } from "next/navigation";

const RUTA = "/docente/cursadas";
const plural = (n) => `${n} ${n === 1 ? "aula" : "aulas"}`;

export default function FiltroInstitucion({ opciones, elegida, total }) {
  const router = useRouter();
  const [cargando, iniciar] = useTransition();

  function cambiar(evento) {
    const clave = evento.target.value;
    // scroll: false → la página no salta arriba al filtrar.
    iniciar(() => router.replace(clave ? `${RUTA}?institucion=${encodeURIComponent(clave)}` : RUTA, { scroll: false }));
  }

  return (
    <div className="flex flex-col gap-1 sm:max-w-md">
      <label htmlFor="filtro-institucion" className="text-sm font-medium text-zinc-700">Institución</label>
      <select id="filtro-institucion" value={elegida} onChange={cambiar} aria-busy={cargando}
        className={`w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-zinc-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/20 ${
          cargando ? "opacity-60" : ""
        }`}>
        <option value="">Todas las instituciones ({plural(total)})</option>
        {opciones.map((o) => (
          <option key={o.clave} value={o.clave}>
            {o.nombre} ({plural(o.aulas)})
          </option>
        ))}
      </select>
    </div>
  );
}
