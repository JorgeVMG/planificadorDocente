"use client";
/**
 * SELECTOR DE CURSO (página /institucion/cursos)
 * -----------------------------------------------------------------------------
 * Un desplegable con todos los cursos de la institución, agrupados por año
 * lectivo. Al elegir uno, la página se vuelve a pedir con ?curso=<id> y muestra
 * la ficha completa de ese curso; "Todos los cursos" vuelve al listado.
 *
 * La elección vive en la dirección (no en un estado): se puede guardar el link
 * de un curso, y el botón Atrás del navegador vuelve al listado.
 *
 * Lo usan dos páginas: Cursos (elegir un curso abre su ficha) y Materias
 * (elegir un curso filtra sus materias).
 *
 *   grupos      [{ anio, cursos: [{ id, etiqueta }] }]  (ya ordenados)
 *   elegido     el id del curso elegido, o "" si no hay ninguno
 *   ruta        la página que se vuelve a pedir (por defecto, Cursos)
 *   etiqueta    el rótulo del desplegable
 *   textoTodos  la opción que quita la elección
 */

import { useTransition } from "react";
import { useRouter } from "next/navigation";

export default function SelectorCurso({
  grupos,
  elegido,
  ruta = "/institucion/cursos",
  etiqueta = "Ver un curso",
  textoTodos = "Todos los cursos",
}) {
  const router = useRouter();
  const [cargando, iniciar] = useTransition();

  function cambiar(evento) {
    const id = evento.target.value;
    iniciar(() => router.push(id ? `${ruta}?curso=${encodeURIComponent(id)}` : ruta, { scroll: false }));
  }

  return (
    <div className="flex flex-col gap-1 sm:max-w-md">
      <label htmlFor="selector-curso" className="text-sm font-medium text-zinc-700">{etiqueta}</label>
      <select id="selector-curso" value={elegido} onChange={cambiar} aria-busy={cargando}
        className={`w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-zinc-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/20 ${
          cargando ? "opacity-60" : ""
        }`}>
        <option value="">{textoTodos}</option>
        {grupos.map((g) => (
          <optgroup key={g.anio} label={`Año lectivo ${g.anio}`}>
            {g.cursos.map((c) => <option key={c.id} value={c.id}>{c.etiqueta}</option>)}
          </optgroup>
        ))}
      </select>
    </div>
  );
}
