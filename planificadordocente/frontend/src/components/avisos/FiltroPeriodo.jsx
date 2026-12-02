/**
 * FILTRO POR AÑO Y MES DE LOS AVISOS
 * -----------------------------------------------------------------------------
 * Arriba, los años: el actual primero y, a continuación, el "Historial" con los
 * años anteriores que tienen avisos. Abajo, los 12 meses del año elegido con
 * cuántos avisos tiene cada uno (los vacíos quedan atenuados).
 *
 * Son todos links (<Link>), no botones con estado: el filtro vive en la URL y
 * lo resuelve la API. Por eso este componente no lleva "use client".
 *
 * Props:
 *   rutaBase   "/institucion/avisos" o "/docente/avisos"
 *   periodo    { anio, mes, origen } que se está mostrando (lo devuelve la API)
 *   resumen    { anios: [2026, 2025, ...], meses: { 1: 0, ..., 12: 3 } }
 */

import Link from "next/link";
import { hrefAvisos } from "@/lib/enlaces-avisos";
import { hoyArgentina, NOMBRES_MES, NOMBRES_MES_CORTO } from "@/lib/formatos";

function ChipAnio({ anio, elegido, href }) {
  return (
    <Link
      href={href}
      aria-current={elegido ? "page" : undefined}
      className={`rounded-full px-3 py-1 text-sm font-medium transition-colors ${
        elegido ? "bg-sky-600 text-white shadow-sm" : "bg-zinc-100 text-zinc-700 hover:bg-sky-50 hover:text-sky-800"
      }`}
    >
      {anio}
    </Link>
  );
}

export default function FiltroPeriodo({ rutaBase, periodo, resumen }) {
  const anioActual = Number(hoyArgentina().slice(0, 4));
  const anteriores = resumen.anios.filter((a) => a !== anioActual);
  const { origen } = periodo;

  return (
    <nav aria-label="Elegir año y mes" className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        {/* Año actual: sin año en la URL la API ya abre el mes corriente */}
        <ChipAnio anio={anioActual} elegido={periodo.anio === anioActual} href={hrefAvisos(rutaBase, { origen })} />

        {anteriores.length > 0 && (
          <>
            <span className="ml-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">Historial</span>
            {anteriores.map((anio) => (
              <ChipAnio key={anio} anio={anio} elegido={periodo.anio === anio}
                href={hrefAvisos(rutaBase, { anio, origen })} />
            ))}
          </>
        )}
      </div>

      <ol className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
        {NOMBRES_MES_CORTO.map((nombre, indice) => {
          const mes = indice + 1;
          const cantidad = resumen.meses[mes] ?? 0;
          const elegido = mes === periodo.mes;
          return (
            <li key={mes}>
              <Link
                href={hrefAvisos(rutaBase, { anio: periodo.anio, mes, origen })}
                aria-current={elegido ? "page" : undefined}
                aria-label={`${NOMBRES_MES[indice]} de ${periodo.anio}: ${cantidad} ${cantidad === 1 ? "aviso" : "avisos"}`}
                className={`flex flex-col items-center rounded-lg px-1 py-1.5 text-xs transition-colors ${
                  elegido
                    ? "bg-sky-600 font-semibold text-white shadow-sm"
                    : cantidad > 0
                      ? "bg-sky-50 font-medium text-sky-900 hover:bg-sky-100"
                      : "text-zinc-400 hover:bg-zinc-50"
                }`}
              >
                <span>{nombre}</span>
                <span className={`text-[0.7rem] ${elegido ? "text-sky-100" : cantidad > 0 ? "text-sky-700" : "text-zinc-300"}`}>
                  {cantidad > 0 ? cantidad : "–"}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
