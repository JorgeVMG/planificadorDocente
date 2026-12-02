/**
 * PÁGINA /docente/cursadas/[id]/alumnos — pestaña "Alumnos" (requisito "crear planillas alumnos")
 * -----------------------------------------------------------------------------
 * Izquierda: formulario para cargar alumnos al curso.
 * Derecha: la planilla con asistencia, promedio y anotaciones de cada uno.
 * Un solo pedido a la API trae la materia y la planilla completa.
 */

import { notFound } from "next/navigation";
import { exigirUsuario } from "@/lib/sesion";
import { pedirApi } from "@/lib/api";
import EncabezadoCursada from "@/components/aula/EncabezadoCursada";
import ErrorDeCarga, { esIdValido } from "@/components/aula/ErrorDeCarga";
import FormularioAlumno from "@/components/aula/FormularioAlumno";
import TablaAlumnos from "@/components/aula/TablaAlumnos";

export const metadata = {
  title: "Alumnos | Mi Agenda Docente",
};

export default async function PaginaAlumnos({ params }) {
  await exigirUsuario("profesor");
  const { id } = await params; // en Next 15+ params es asíncrono
  if (!esIdValido(id)) notFound();

  const respuesta = await pedirApi(`/docente/cursadas/${id}/alumnos`);
  if (!respuesta.ok) return <ErrorDeCarga respuesta={respuesta} />;
  const { cursada, alumnos } = respuesta.datos;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8">
      <EncabezadoCursada cursada={cursada} activa="alumnos" />

      <div className="grid grid-cols-1 items-start gap-6 @4xl:grid-cols-[18rem_1fr]">
        <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-lg font-semibold text-zinc-900">Agregar alumno</h2>
          <FormularioAlumno cursadaId={cursada.id} />
          <p className="mt-3 text-xs text-zinc-500">
            Los alumnos son del curso ({cursada.aula}): los ven todas las materias de ese curso.
          </p>
        </section>

        <section aria-labelledby="titulo-planilla" className="flex min-w-0 flex-col gap-3">
          <h2 id="titulo-planilla" className="text-lg font-semibold text-zinc-900">
            Planilla <span className="text-zinc-500">({alumnos.length} {alumnos.length === 1 ? "alumno" : "alumnos"})</span>
          </h2>
          <TablaAlumnos cursadaId={cursada.id} alumnos={alumnos} />
        </section>
      </div>
    </main>
  );
}
