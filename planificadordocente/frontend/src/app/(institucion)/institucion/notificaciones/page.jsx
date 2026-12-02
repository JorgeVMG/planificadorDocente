/**
 * PÁGINA /institucion/notificaciones — lo importante que hacen los docentes
 * -----------------------------------------------------------------------------
 * A la izquierda, si la institución recibe también los avisos por correo; a la
 * derecha, la lista. Se llega desde la campanita ("Ver todas") o el menú.
 */

import { exigirUsuario } from "@/lib/sesion";
import { pedirApi } from "@/lib/api";
import Alerta from "@/components/ui/Alerta";
import ListaNotificaciones from "@/components/panel/ListaNotificaciones";
import FormularioMailInstitucion from "@/components/institucion/FormularioMailInstitucion";

export const metadata = {
  title: "Notificaciones | Mi Agenda Docente",
};

export default async function PaginaNotificacionesInstitucion() {
  await exigirUsuario("institucion");
  const [lista, prefs] = await Promise.all([pedirApi("/notificaciones"), pedirApi("/notificaciones/preferencias")]);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8">
      <header>
        <h1 className="text-2xl font-semibold text-zinc-900">Notificaciones</h1>
        <p className="text-sm text-zinc-500">
          Te avisamos lo importante que hacen tus docentes: pedidos para entrar a una materia, ausencias, exámenes y TP, y planificaciones.
        </p>
      </header>

      <div className="grid grid-cols-1 items-start gap-6 @4xl:grid-cols-[22rem_1fr]">
        <section aria-labelledby="titulo-preferencias" className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
          <h2 id="titulo-preferencias" className="mb-3 text-lg font-semibold text-zinc-900">Cómo te avisamos</h2>
          {prefs.ok ? (
            <FormularioMailInstitucion preferencias={prefs.datos.preferencias} />
          ) : (
            <Alerta>{prefs.datos.error ?? "No se pudieron cargar tus preferencias."}</Alerta>
          )}
        </section>

        {lista.ok ? (
          <ListaNotificaciones
            notificaciones={lista.datos.notificaciones}
            noLeidas={lista.datos.noLeidas}
            textoVacio="No tenés avisos. Cuando un docente pida una materia, cargue una ausencia o un examen, aparece acá."
          />
        ) : (
          <Alerta>{lista.datos.error ?? "No se pudieron cargar las notificaciones."}</Alerta>
        )}
      </div>
    </main>
  );
}
