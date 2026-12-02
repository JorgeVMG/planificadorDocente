/**
 * PÁGINA /docente/cursadas/[id]/asistencia?fecha=AAAA-MM-DD — pestaña "Asistencia"
 * -----------------------------------------------------------------------------
 * Arriba se elige el día (por defecto, hoy). El selector es un formulario GET:
 * al enviarlo cambia el ?fecha= de la URL y la página se vuelve a pedir con
 * esa fecha. No necesita estado en el navegador.
 * Abajo, la planilla del día y los últimos días en que ya se tomó asistencia.
 */

import Link from "next/link";
import Form from "next/form";
import { notFound } from "next/navigation";
import { exigirUsuario } from "@/lib/sesion";
import { pedirApi } from "@/lib/api";
import EncabezadoCursada from "@/components/aula/EncabezadoCursada";
import ErrorDeCarga, { esIdValido } from "@/components/aula/ErrorDeCarga";
import PlanillaAsistencia from "@/components/aula/PlanillaAsistencia";
import Alerta from "@/components/ui/Alerta";
import { formatoFecha, formatoFechaCorta } from "@/lib/formatos";

export const metadata = {
  title: "Asistencia | Mi Agenda Docente",
};

export default async function PaginaAsistencia({ params, searchParams }) {
  await exigirUsuario("profesor");
  const { id } = await params;
  if (!esIdValido(id)) notFound();

  // Solo se reenvía la fecha si tiene el formato correcto; si no, la API usa hoy.
  const { fecha: fechaPedida } = await searchParams;
  const consulta = /^\d{4}-\d{2}-\d{2}$/.test(fechaPedida ?? "") ? `?fecha=${fechaPedida}` : "";

  const respuesta = await pedirApi(`/docente/cursadas/${id}/asistencia${consulta}`);
  if (!respuesta.ok && respuesta.status !== 400) return <ErrorDeCarga respuesta={respuesta} />;
  if (!respuesta.ok) {
    return (
      <main className="mx-auto w-full max-w-6xl px-4 py-8">
        <Alerta>La fecha no es válida.</Alerta>
      </main>
    );
  }

  const { cursada, fecha, hoy, tomada, alumnos, fechasTomadas } = respuesta.datos;
  const base = `/docente/cursadas/${cursada.id}/asistencia`;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8">
      <EncabezadoCursada cursada={cursada} activa="asistencia" />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <Form action={base} className="flex items-end gap-2">
          <div className="flex flex-col gap-1">
            <label htmlFor="fecha" className="text-sm font-medium text-zinc-700">Día</label>
            {/* max = hoy: no se toma asistencia de un día que todavía no llegó */}
            <input id="fecha" name="fecha" type="date" defaultValue={fecha} max={hoy}
              className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-zinc-900" />
          </div>
          <button type="submit" className="rounded-md border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100">
            Ver
          </button>
        </Form>

        <p className="text-sm text-zinc-600">
          {formatoFecha(fecha)} ·{" "}
          {tomada
            ? <span className="font-medium text-emerald-700">asistencia ya tomada (podés corregirla)</span>
            : <span className="font-medium text-amber-700">todavía sin tomar</span>}
        </p>
      </div>

      {alumnos.length === 0 ? (
        <p className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500">
          No hay alumnos en el curso. Cargalos en la pestaña{" "}
          <Link href={`/docente/cursadas/${cursada.id}/alumnos`} className="font-medium text-sky-700 hover:underline">Alumnos</Link>.
        </p>
      ) : (
        // key = fecha: al cambiar de día, la planilla se dibuja de cero con lo guardado de ese día.
        <PlanillaAsistencia key={fecha} cursadaId={cursada.id} fecha={fecha} alumnos={alumnos} />
      )}

      {fechasTomadas.length > 0 && (
        <section aria-labelledby="titulo-dias" className="flex flex-col gap-2">
          <h2 id="titulo-dias" className="text-sm font-semibold text-zinc-700">Días con asistencia tomada</h2>
          <ul className="flex flex-wrap gap-2">
            {fechasTomadas.map((f) => (
              <li key={f}>
                <Link href={`${base}?fecha=${f}`}
                  aria-current={f === fecha ? "date" : undefined}
                  className={`rounded-full border px-3 py-0.5 text-sm tabular-nums ${
                    f === fecha ? "border-sky-600 bg-sky-50 text-sky-800" : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                  }`}>
                  {formatoFechaCorta(f)}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
