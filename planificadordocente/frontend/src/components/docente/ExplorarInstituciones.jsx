/**
 * PESTAÑA "EXPLORAR INSTITUCIONES" (Mis aulas)
 * -----------------------------------------------------------------------------
 * Reemplaza a la vieja página "Nueva aula". El docente:
 *   1. Ve TODAS las instituciones habilitadas, con cuántas materias tienen y
 *      cuántas siguen sin docente. Las filtra por nombre, por nivel o "solo
 *      con materias sin docente".
 *   2. Elige una (?ver=<id>) y ve sus cursos y materias.
 *   3. En cada materia: se postula (libre), se anota a futuro (tiene docente)
 *      o se ofrece como suplente. Ver AccionesMateria.
 * La institución responde desde su página "Solicitudes".
 *
 * Server Component: los datos ya vienen pedidos por la página.
 *   busqueda  respuesta de GET /docente/instituciones
 *   detalle   respuesta de GET /docente/instituciones/:id/cursos (o null)
 *   filtros   { buscar, nivel, libres, ver }
 */

import Link from "next/link";
import Alerta from "@/components/ui/Alerta";
import AccionesMateria from "@/components/docente/AccionesMateria";
import BuscadorInstitucion from "@/components/docente/BuscadorInstitucion";
import FiltrosExplorar from "@/components/docente/FiltrosExplorar";
import { hrefExplorar } from "@/components/docente/enlacesExplorar";
import { NOMBRE_TURNO, NOMBRE_NIVEL, DIA_CORTO } from "@/components/institucion/textos";

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/** "3 de 12 materias sin docente" · "Todas las materias tienen docente" · "Todavía sin cursos" */
function disponibilidad(i) {
  if (i.cursos === 0) return { texto: "Todavía sin cursos este año", libre: false };
  if (i.materiasLibres === 0) return { texto: "Todas las materias tienen docente", libre: false };
  return { texto: `${i.materiasLibres} de ${plural(i.materias, "materia", "materias")} sin docente`, libre: true };
}

function ListaInstituciones({ instituciones, filtros }) {
  return (
    // max-h + overflow: con muchas instituciones, la lista se desplaza sola
    <ul className="flex max-h-[36rem] flex-col gap-1.5 overflow-y-auto pr-1" aria-label="Instituciones">
      {instituciones.map((i) => {
        const elegida = String(i.id) === filtros.ver;
        const { texto, libre } = disponibilidad(i);
        return (
          <li key={i.id}>
            <Link
              href={hrefExplorar({ ...filtros, ver: i.id })}
              scroll={false}
              aria-current={elegida ? "true" : undefined}
              className={`block rounded-lg border px-3 py-2.5 text-sm transition-colors ${
                elegida ? "border-celeste bg-white shadow-[inset_3px_0_0_var(--celeste)]" : "border-renglon bg-white hover:border-[#b8c7d4]"
              }`}
            >
              <span className="block font-medium text-tinta">{i.nombre}</span>
              <span className="block text-zinc-500">
                {[i.nivel && NOMBRE_NIVEL[i.nivel], i.localidad ?? i.direccion].filter(Boolean).join(", ") || "Sin datos de dirección"}
              </span>
              <span className={`mt-1 block text-xs font-medium ${libre ? "text-verde" : "text-zinc-500"}`}>{texto}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Horarios({ horarios }) {
  if (horarios.length === 0) return <p className="text-sm text-zinc-500">Sin horarios cargados</p>;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {horarios.map((h) => (
        <li key={h.id} className="rounded-full border border-renglon bg-hoja px-2.5 py-0.5 text-xs tabular-nums text-zinc-700">
          {DIA_CORTO[h.dia]} {h.horaInicio}–{h.horaFin}
        </li>
      ))}
    </ul>
  );
}

function DetalleInstitucion({ detalle }) {
  if (!detalle.ok) {
    return <Alerta>{detalle.status === 404 ? "La institución no existe o no está habilitada." : detalle.datos.error}</Alerta>;
  }
  const { institucion, cursos } = detalle.datos;
  return (
    <div className="flex flex-col gap-4">
      <header>
        <h3 className="text-xl font-semibold text-tinta">{institucion.nombre}</h3>
        <p className="text-sm text-zinc-500">
          {[institucion.nivel && NOMBRE_NIVEL[institucion.nivel], institucion.direccion, institucion.localidad]
            .filter(Boolean)
            .join(", ")}
        </p>
      </header>

      {cursos.length === 0 ? (
        <p className="rounded-lg border border-dashed border-[#c5d2dd] bg-white p-8 text-center text-sm text-zinc-500">
          Esta institución todavía no cargó cursos para este año.
        </p>
      ) : (
        cursos.map((curso) => (
          <article key={curso.id} className="rounded-xl border border-renglon bg-white">
            <header className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-renglon px-5 py-3">
              <h4 className="font-semibold text-tinta">{curso.nombre}</h4>
              <p className="text-sm text-zinc-500">
                Turno {NOMBRE_TURNO[curso.turno]?.toLowerCase()}, {curso.anioLectivo}
                {curso.nivel ? `, ${NOMBRE_NIVEL[curso.nivel] ?? curso.nivel}` : ""}
              </p>
            </header>
            {curso.materias.length === 0 ? (
              <p className="px-5 py-4 text-sm text-zinc-500">Todavía no tiene materias.</p>
            ) : (
              <ul className="divide-y divide-renglon">
                {curso.materias.map((m) => (
                  <li key={m.cursadaId} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex min-w-0 flex-col gap-1.5">
                      <p className="font-medium text-zinc-900">{m.materia}</p>
                      <Horarios horarios={m.horarios} />
                    </div>
                    <div className="sm:max-w-sm sm:shrink-0">
                      <AccionesMateria materia={m} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </article>
        ))
      )}
    </div>
  );
}

export default function ExplorarInstituciones({ busqueda, detalle, filtros }) {
  const instituciones = busqueda.ok ? busqueda.datos.instituciones : [];
  const hayFiltros = Boolean(filtros.buscar || filtros.nivel || filtros.libres);

  return (
    <>
      <div className="flex flex-col gap-4 rounded-xl border border-renglon bg-white p-4 sm:p-5">
        <BuscadorInstitucion textoInicial={filtros.buscar} nivel={filtros.nivel} libres={filtros.libres} />
        <FiltrosExplorar buscar={filtros.buscar} nivel={filtros.nivel} libres={filtros.libres} />
      </div>

      {!busqueda.ok && <Alerta>{busqueda.datos.error ?? "No se pudieron cargar las instituciones."}</Alerta>}

      {busqueda.ok && (
        <div className="grid grid-cols-1 items-start gap-6 @4xl:grid-cols-[20rem_1fr]">
          <div className="flex min-w-0 flex-col gap-3">
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <h2 className="font-medium text-zinc-700">
                {filtros.buscar ? `Resultados para “${filtros.buscar}”` : "Instituciones"}{" "}
                <span className="font-normal text-zinc-500">({instituciones.length})</span>
              </h2>
              {hayFiltros && (
                <Link href={hrefExplorar()} scroll={false} className="text-celeste hover:underline">
                  Quitar filtros
                </Link>
              )}
            </div>
            {instituciones.length === 0 ? (
              <p className="text-sm text-zinc-500">
                {hayFiltros
                  ? "No hay instituciones con esos filtros. Probá con otro nivel o quitá los filtros."
                  : "Todavía no hay instituciones habilitadas en la plataforma."}
              </p>
            ) : (
              <ListaInstituciones instituciones={instituciones} filtros={filtros} />
            )}
          </div>

          <div className="min-w-0">
            {detalle ? (
              <DetalleInstitucion detalle={detalle} />
            ) : (
              instituciones.length > 0 && (
                <p className="rounded-lg border border-dashed border-[#c5d2dd] bg-white p-8 text-center text-sm text-zinc-500">
                  Elegí una institución para ver sus cursos y materias. En las materias sin docente podés
                  postularte; en las demás, anotarte a futuro u ofrecerte como suplente.
                </p>
              )
            )}
          </div>
        </div>
      )}
    </>
  );
}
