import { exigirUsuario } from "@/lib/sesion";
import { pedirApi } from "@/lib/api";
import Alerta from "@/components/ui/Alerta";
import GestionMaterias from "@/components/plataforma/GestionMaterias";

export const metadata = { title: "Materias | Plataforma | Mi Agenda Docente" };

export default async function PaginaMaterias() {
  await exigirUsuario("superadmin");
  const { ok, datos } = await pedirApi("/plataforma/materias");
  return <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
    <header><h1 className="text-2xl font-semibold text-zinc-900">Materias</h1>
      <p className="text-sm text-zinc-500">Catálogo compartido por todas las escuelas. Las materias inactivas dejan de ofrecerse en cursos nuevos.</p></header>
    {!ok ? <Alerta>{datos.error ?? "No se pudo cargar el catálogo."}</Alerta> : <>
      <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold">Agregar materia</h2><GestionMaterias materias={datos.materias} />
      </section>
    </>}
  </main>;
}
