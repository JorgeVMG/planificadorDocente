/**
 * PÁGINA /docente — inicio del panel docente
 * -----------------------------------------------------------------------------
 * Un resumen para abrir el día; el detalle vive en cada sección del menú.
 *   1. "Hoy": la fecha y las clases del día, más exámenes y eventos (FranjaHoy).
 *   2. Lo que espera una respuesta suya: invitaciones de instituciones
 *      (se responden en "Cursadas").
 *   3. Los próximos exámenes y entregas de TP (se controlan en "Exámenes y TP").
 * Las consultas a la API son independientes: van en paralelo con Promise.all.
 */

import Link from "next/link";
import { exigirUsuario } from "@/lib/sesion";
import { pedirApi } from "@/lib/api";
import Alerta from "@/components/ui/Alerta";
import FranjaHoy from "@/components/docente/FranjaHoy";
import { hoyArgentina, formatoFechaCorta, NOMBRE_EVALUACION } from "@/lib/formatos";

export const metadata = {
  title: "Inicio | Mi Agenda Docente",
};

const CUANTOS_PROXIMOS = 5;

export default async function PaginaDocente() {
  const usuario = await exigirUsuario("profesor");
  const nombre = usuario.perfil?.nombre?.split(" ")[0] ?? "";

  // Promise.all: arranca los pedidos a la vez y espera a que terminen todos.
  // Uno detrás del otro tardaría la suma de los tiempos.
  const hoy = hoyArgentina();
  const [materias, invitaciones, agendaDeHoy, evaluaciones] = await Promise.all([
    pedirApi("/docente/cursadas"),
    pedirApi("/docente/propuestas"),
    pedirApi(`/docente/agenda?desde=${hoy}&hasta=${hoy}`),
    pedirApi("/docente/evaluaciones"),
  ]);
  const cursadas = materias.ok ? materias.datos.cursadas : [];
  const propuestas = invitaciones.ok ? invitaciones.datos.propuestas : [];
  // Solo los originales: una variante comparte la fecha con su examen.
  const proximas = (evaluaciones.ok ? evaluaciones.datos.evaluaciones : [])
    .filter((e) => e.fecha && e.fecha >= hoy && !e.actividad_referencia_id)
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .slice(0, CUANTOS_PROXIMOS);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-8">
      <h1 className="text-2xl font-bold text-tinta">Hola{nombre ? `, ${nombre}` : ""}</h1>

      {!materias.ok && <Alerta>{materias.datos.error ?? "No se pudieron cargar tus materias."}</Alerta>}

      {materias.ok && <FranjaHoy hoy={hoy} cursadas={cursadas} agenda={agendaDeHoy.ok ? agendaDeHoy.datos : null} />}

      {propuestas.length > 0 && (
        <section aria-labelledby="titulo-invitaciones"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4">
          <div>
            <h2 id="titulo-invitaciones" className="font-semibold text-amber-950">
              {propuestas.length === 1 ? "Tenés una invitación para dictar" : `Tenés ${propuestas.length} invitaciones para dictar`}
            </h2>
            <p className="text-sm text-amber-900">
              {propuestas.map((p) => `${p.materia} en ${p.aula} (${p.institucion})`).join(" · ")}
            </p>
          </div>
          <Link href="/docente/cursadas#titulo-invitaciones"
            className="rounded-md bg-amber-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-950">
            Responder
          </Link>
        </section>
      )}

      {materias.ok && cursadas.length === 0 && propuestas.length === 0 && (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-6 text-sm text-zinc-600">
          <p className="font-medium text-zinc-900">Todavía no tenés materias asignadas.</p>
          <p className="mt-1">
            En Mis aulas, pestaña{" "}
            <Link href="/docente/cursadas?vista=explorar" className="font-medium text-sky-700 hover:underline">Explorar instituciones</Link>,
            buscá tu institución y pedí la materia, o esperá a que una institución te invite.
          </p>
        </div>
      )}

      {cursadas.length > 0 && (
        <section aria-labelledby="titulo-proximas" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="titulo-proximas" className="text-lg font-semibold text-zinc-900">Próximos exámenes y entregas</h2>
            <Link href="/docente/evaluaciones" className="text-sm font-medium text-sky-700 hover:underline">
              Ver todos en Exámenes y TP
            </Link>
          </div>
          {proximas.length === 0 ? (
            <p className="rounded-xl border border-dashed border-zinc-300 bg-white p-4 text-sm text-zinc-600">
              No tenés exámenes ni entregas de TP con fecha de acá en adelante.
            </p>
          ) : (
            <ul className="divide-y divide-renglon rounded-xl bg-white ring-1 ring-renglon">
              {proximas.map((e) => (
                <li key={e.id}>
                  <Link href={`/docente/evaluaciones#evaluacion-${e.id}`}
                    className="grid grid-cols-[6.5rem_1fr] items-baseline gap-3 px-5 py-3 hover:bg-hoja">
                    <span className="text-sm tabular-nums text-zinc-600 first-letter:uppercase">
                      {e.fecha === hoy ? "Hoy" : formatoFechaCorta(e.fecha)}
                    </span>
                    <span className="min-w-0">
                      <span className="font-medium text-zinc-900">{e.titulo}</span>
                      <span className="block text-sm text-zinc-500">
                        {NOMBRE_EVALUACION[e.tipo]} · {e.materia} · {e.aula}
                      </span>
                    </span>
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
