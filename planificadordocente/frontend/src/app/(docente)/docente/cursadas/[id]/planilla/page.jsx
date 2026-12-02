/**
 * PÁGINA /docente/cursadas/[id]/planilla — pestaña "Planilla"
 * -----------------------------------------------------------------------------
 * Vista de solo lectura con todo el seguimiento del curso en una tabla
 * (asistencia por día, notas, promedio y última anotación). Unifica la
 * planilla que armó Jorge con las demás pestañas del aula: misma API
 * (/docente/cursadas/:id/planilla), mismo encabezado y mismos permisos.
 */

import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirUsuario } from "@/lib/sesion";
import { pedirApi } from "@/lib/api";
import EncabezadoCursada from "@/components/aula/EncabezadoCursada";
import ErrorDeCarga, { esIdValido } from "@/components/aula/ErrorDeCarga";
import TablaPlanilla from "@/components/aula/TablaPlanilla";

export const metadata = {
  title: "Planilla | Mi Agenda Docente",
};

export default async function PaginaPlanilla({ params }) {
  await exigirUsuario("profesor");
  const { id } = await params;
  if (!esIdValido(id)) notFound();

  const respuesta = await pedirApi(`/docente/cursadas/${id}/planilla`);
  if (!respuesta.ok) return <ErrorDeCarga respuesta={respuesta} />;
  const { cursada, dias, evaluaciones, alumnos } = respuesta.datos;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8">
      <EncabezadoCursada cursada={cursada} activa="planilla" />

      {alumnos.length === 0 ? (
        <p className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500">
          No hay alumnos en el curso. Cargalos en la pestaña{" "}
          <Link href={`/docente/cursadas/${cursada.id}/alumnos`} className="font-medium text-sky-700 hover:underline">Alumnos</Link>.
        </p>
      ) : (
        <section aria-labelledby="titulo-planilla" className="flex min-w-0 flex-col gap-3">
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 id="titulo-planilla" className="text-lg font-semibold text-zinc-900">Seguimiento del curso</h2>
              {/* <a> y no <Link>: es una descarga (route handler), no una página */}
              <a href={`/docente/cursadas/${cursada.id}/planilla/pdf`} className="shrink-0 text-sm text-sky-700 underline underline-offset-4 hover:text-sky-900">
                Descargar PDF
              </a>
            </div>
            <p className="text-sm text-zinc-500">
              {alumnos.length} {alumnos.length === 1 ? "alumno" : "alumnos"} · Solo lectura: para cargar o corregir
              datos usá las pestañas{" "}
              <Link href={`/docente/cursadas/${cursada.id}/asistencia`} className="font-medium text-sky-700 hover:underline">Asistencia</Link>{" "}
              y{" "}
              <Link href={`/docente/cursadas/${cursada.id}/notas`} className="font-medium text-sky-700 hover:underline">Notas</Link>.
            </p>
          </div>
          <TablaPlanilla dias={dias} evaluaciones={evaluaciones} alumnos={alumnos} />
        </section>
      )}
    </main>
  );
}
