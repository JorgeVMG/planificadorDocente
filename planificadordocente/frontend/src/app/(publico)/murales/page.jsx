/**
 * PÁGINA /murales — "Buscá el mural de tu curso" (requisito "búsqueda de mural público")
 * -----------------------------------------------------------------------------
 * Sin login. Un formulario GET común (?buscar=texto): funciona aunque el
 * navegador tenga JavaScript desactivado y el link de una búsqueda se puede
 * compartir. Busca por institución, curso o materia (GET /publico/murales).
 */

import Link from "next/link";
import { pedirApi } from "@/lib/api";
import Alerta from "@/components/ui/Alerta";
import { NOMBRE_TURNO, NOMBRE_NIVEL } from "@/components/institucion/textos";

export const metadata = {
  title: "Murales de los cursos | Mi Agenda Docente",
  description: "Buscá el mural de tu curso: avisos, ausencias de los docentes y cronograma de cada materia.",
};

export default async function PaginaBuscarMural({ searchParams }) {
  const { buscar: pedido } = await searchParams;
  const buscar = typeof pedido === "string" ? pedido.trim().slice(0, 80) : "";
  const { ok, datos } = await pedirApi(`/publico/murales${buscar ? `?buscar=${encodeURIComponent(buscar)}` : ""}`);
  const cursos = ok ? datos.cursos : [];

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold text-zinc-900">Buscá el mural de tu curso</h1>
        <p className="max-w-2xl text-sm text-zinc-600">
          En el mural ves los avisos de la escuela y de los docentes, los días que un docente no va a dar clase y el
          cronograma de cada materia. No hace falta registrarse.
        </p>
      </header>

      <form action="/murales" method="get" role="search" className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="buscar" className="sr-only">Escuela, curso o materia</label>
        <input id="buscar" name="buscar" type="search" defaultValue={buscar} minLength={2} maxLength={80}
          placeholder="Escuela, curso o materia. Ej.: EPET 20, 3° B, Matemática"
          className="flex-1 rounded-md border border-zinc-300 bg-white px-3 py-2 text-zinc-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100" />
        <button type="submit" className="rounded-md bg-sky-700 px-4 py-2 font-medium text-white hover:bg-sky-800">
          Buscar
        </button>
      </form>

      {!ok && <Alerta>{datos.error ?? "No se pudo hacer la búsqueda. Probá de nuevo en un momento."}</Alerta>}

      {ok && (
        <section aria-labelledby="titulo-resultados" className="flex flex-col gap-3">
          <h2 id="titulo-resultados" className="text-sm font-medium text-zinc-500">
            {buscar
              ? `${cursos.length} ${cursos.length === 1 ? "curso encontrado" : "cursos encontrados"} para "${buscar}"`
              : "Cursos de este año"}
          </h2>

          {cursos.length === 0 ? (
            <p className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500">
              {buscar
                ? "No encontramos cursos con esa búsqueda. Probá con el nombre de la escuela o de una materia."
                : "Todavía no hay cursos cargados para este año."}
            </p>
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {cursos.map((c) => (
                <li key={c.codigo}>
                  <Link href={`/murales/${c.codigo}`}
                    className="flex h-full flex-col gap-2 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:border-sky-300 hover:shadow">
                    <span className="text-sm text-zinc-500">{c.institucion}</span>
                    <span className="text-lg font-semibold text-zinc-900">{c.curso}</span>
                    <span className="text-sm text-zinc-600">
                      {[c.turno && `Turno ${NOMBRE_TURNO[c.turno]?.toLowerCase()}`, c.nivel && (NOMBRE_NIVEL[c.nivel] ?? c.nivel), c.anioLectivo]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                    {c.materias.length > 0 && (
                      <span className="text-xs text-zinc-500">{c.materias.join(" · ")}</span>
                    )}
                    <span className="mt-auto text-sm font-medium text-sky-700">Ver mural →</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </main>
  );
}
