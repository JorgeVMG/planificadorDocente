/**
 * PÁGINA /plataforma — panel del superadmin
 * -----------------------------------------------------------------------------
 * Server Component: verifica la sesión, pide las instituciones a la API y arma
 * la pantalla. El formulario y los botones de estado son componentes de cliente.
 * La barra de navegación y "Cerrar sesión" vienen del layout del grupo.
 */

import { exigirUsuario } from "@/lib/sesion";
import { pedirApi } from "@/lib/api";
import Alerta from "@/components/ui/Alerta";
import FormularioInstitucion from "@/components/plataforma/FormularioInstitucion";
import TablaInstituciones from "@/components/plataforma/TablaInstituciones";

export const metadata = {
  title: "Plataforma | Mi Agenda Docente",
};

export default async function PaginaPlataforma() {
  // El layout ya lo verifica, pero la página lo repite: es la verificación que
  // cuenta (ver la explicación en LayoutPanel).
  await exigirUsuario("superadmin");
  const { ok, datos } = await pedirApi("/plataforma/instituciones");
  const instituciones = ok ? datos.instituciones : [];

  const habilitadas = instituciones.filter((inst) => inst.habilitada).length;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-8">
      <header>
        <h1 className="text-2xl font-semibold text-zinc-900">Instituciones</h1>
        <p className="text-sm text-zinc-500">
          {instituciones.length} en total · {habilitadas} habilitadas
        </p>
      </header>

      {!ok && <Alerta>{datos.error ?? "No se pudieron cargar las instituciones."}</Alerta>}

      <div className="grid grid-cols-1 items-start gap-8 @5xl:grid-cols-[22rem_1fr]">
        {/* min-w-0: un hijo de grid no se achica por debajo de su contenido salvo que
            se lo pidamos; sin esto la tabla ancha estira toda la página en el celular.
            @5xl: la tabla necesita ~640px, así que el formulario se pone al costado recién
            cuando entran los dos; mientras tanto va arriba, sin estirarse de punta a punta. */}
        <section className="min-w-0 max-w-2xl rounded-xl border border-zinc-200 bg-white p-6 shadow-sm @5xl:max-w-none">
          <h2 className="mb-1 text-lg font-semibold text-zinc-900">Nueva institución</h2>
          <p className="mb-5 text-sm text-zinc-500">
            Queda habilitada al instante. Compartí el email y la contraseña con el departamento de la
            institución.
          </p>
          <FormularioInstitucion />
        </section>

        <section aria-labelledby="titulo-listado" className="min-w-0">
          <h2 id="titulo-listado" className="sr-only">Listado de instituciones</h2>
          <TablaInstituciones instituciones={instituciones} />
        </section>
      </div>
    </main>
  );
}
