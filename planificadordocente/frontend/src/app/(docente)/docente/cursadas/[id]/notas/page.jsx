/**
 * PÁGINA /docente/cursadas/[id]/notas — pestaña "Notas"
 * -----------------------------------------------------------------------------
 * Izquierda: cargar una evaluación nueva con la nota de cada alumno.
 * Derecha: la planilla de notas (alumnos × evaluaciones) con el promedio.
 */

import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirUsuario } from "@/lib/sesion";
import { pedirApi } from "@/lib/api";
import EncabezadoCursada from "@/components/aula/EncabezadoCursada";
import ErrorDeCarga, { esIdValido } from "@/components/aula/ErrorDeCarga";
import FormularioEvaluacion from "@/components/aula/FormularioEvaluacion";
import TablaNotas from "@/components/aula/TablaNotas";

export const metadata = {
  title: "Notas | Mi Agenda Docente",
};

export default async function PaginaNotas({ params }) {
  await exigirUsuario("profesor");
  const { id } = await params;
  if (!esIdValido(id)) notFound();

  const respuesta = await pedirApi(`/docente/cursadas/${id}/notas`);
  if (!respuesta.ok) return <ErrorDeCarga respuesta={respuesta} />;
  const { cursada, evaluaciones, alumnos } = respuesta.datos;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8">
      <EncabezadoCursada cursada={cursada} activa="notas" />

      {alumnos.length === 0 ? (
        <p className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500">
          No hay alumnos en el curso. Cargalos en la pestaña{" "}
          <Link href={`/docente/cursadas/${cursada.id}/alumnos`} className="font-medium text-sky-700 hover:underline">Alumnos</Link>.
        </p>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 @4xl:grid-cols-[20rem_1fr]">
          <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-lg font-semibold text-zinc-900">Nueva evaluación</h2>
            <FormularioEvaluacion cursadaId={cursada.id} alumnos={alumnos} />
          </section>

          <section aria-labelledby="titulo-notas" className="flex min-w-0 flex-col gap-3">
            <h2 id="titulo-notas" className="text-lg font-semibold text-zinc-900">Planilla de notas</h2>
            <TablaNotas cursadaId={cursada.id} evaluaciones={evaluaciones} alumnos={alumnos} />
          </section>
        </div>
      )}
    </main>
  );
}
