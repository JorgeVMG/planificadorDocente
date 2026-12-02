/**
 * PÁGINA /docente/agenda — sección "Agenda"
 * -----------------------------------------------------------------------------
 * El control visual de horarios y actividades: la semana completa del docente, juntando TODAS sus instituciones. Usa el
 * mismo endpoint que el inicio (GET /docente/cursadas): los horarios ya vienen
 * dentro de cada materia, así que no hizo falta tocar la API.
 *
 * Además avisa si dos clases se superponen: pasa cuando dos escuelas distintas
 * le asignan el mismo horario, y ninguna de las dos puede darse cuenta sola.
 *
 * Todo se ve en un calendario (FullCalendar, ver CalendarioDocente): clases de
 * cada semana, temas, exámenes y entregas de TP, ausencias y eventos
 * especiales (salidas, turnos médicos, licencias...), con vistas de semana,
 * mes, día y lista, y la posibilidad de agendar desde el mismo calendario.
 */

import Link from "next/link";
import { exigirUsuario } from "@/lib/sesion";
import { pedirApi } from "@/lib/api";
import Alerta from "@/components/ui/Alerta";
import { DIAS } from "@/components/institucion/textos";
import CalendarioDocente from "@/components/docente/CalendarioDocente";
import { aMinutos, formatoDuracion } from "@/lib/horarios";

export const metadata = {
  title: "Agenda | Mi Agenda Docente",
};

/** Pares de clases del mismo día que se pisan, para listarlas en el aviso. */
function buscarSuperposiciones(cursadas) {
  const bloques = cursadas.flatMap((c) =>
    c.horarios.map((h) => ({ ...h, materia: c.materia, aula: c.aula, institucion: c.institucion }))  );
  const choques = [];
  bloques.forEach((a, i) => {
    for (const b of bloques.slice(i + 1)) {
      const sePisan =
        a.dia === b.dia && aMinutos(a.horaInicio) < aMinutos(b.horaFin) && aMinutos(b.horaInicio) < aMinutos(a.horaFin);
      if (sePisan) choques.push([a, b]);
    }
  });
  return choques;
}

export default async function PaginaAgenda() {
  await exigirUsuario("profesor");
  const { ok, datos } = await pedirApi("/docente/cursadas");
  const cursadas = ok ? datos.cursadas : [];

  const conHorario = cursadas.filter((c) => c.horarios.length > 0);
  const minutos = cursadas.reduce(
    (total, c) => total + c.horarios.reduce((t, h) => t + aMinutos(h.horaFin) - aMinutos(h.horaInicio), 0),
    0
  );
  const instituciones = new Set(cursadas.map((c) => c.institucion)).size;
  const choques = buscarSuperposiciones(cursadas);
  const nombreDia = Object.fromEntries(DIAS.map((d) => [d.valor, d.etiqueta]));

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8">
      <header>
        <h1 className="text-2xl font-semibold text-zinc-900">Agenda</h1>
        {conHorario.length > 0 && (
          <p className="text-sm text-zinc-500">
            {formatoDuracion(minutos)} de clase por semana · {cursadas.length}{" "}
            {cursadas.length === 1 ? "materia" : "materias"} · {instituciones}{" "}
            {instituciones === 1 ? "institución" : "instituciones"}
          </p>
        )}
      </header>

      {!ok && <Alerta>{datos.error ?? "No se pudieron cargar tus horarios."}</Alerta>}

      {choques.length > 0 && (
        <Alerta>
          <p className="font-medium">Tenés clases superpuestas:</p>
          <ul className="mt-1 list-disc pl-5">
            {choques.map(([a, b]) => (
              <li key={`${a.id}-${b.id}`}>
                {nombreDia[a.dia]}: {a.materia} ({a.aula}, {a.institucion}, {a.horaInicio}–{a.horaFin}) con{" "}
                {b.materia} ({b.aula}, {b.institucion}, {b.horaInicio}–{b.horaFin})              </li>
            ))}
          </ul>
        </Alerta>
      )}

      {/* Sin clases igual se muestra el calendario: sirve para los eventos personales. */}
      {ok && conHorario.length === 0 && (
        <p className="rounded-xl border border-dashed border-zinc-300 bg-white p-4 text-sm text-zinc-600">
          {cursadas.length === 0
            ? "Cuando una institución te asigne una materia, sus clases aparecen en el calendario."
            : "Tus materias todavía no tienen horarios cargados por la institución."}{" "}
          <Link href="/docente/cursadas" className="font-medium text-sky-700 hover:underline">Ver mis aulas</Link>
        </p>
      )}

      <CalendarioDocente cursadas={cursadas} />
    </main>
  );
}