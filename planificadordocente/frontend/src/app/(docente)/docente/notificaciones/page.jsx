/**
 * PÁGINA /docente/notificaciones — avisos de lo que hay que preparar
 * -----------------------------------------------------------------------------
 * Requisito "personalizar notificaciones": a la izquierda, las preferencias
 * (con cuántos días de anticipación y de qué); a la derecha, los avisos
 * (ListaNotificaciones, común con la institución). Se llega desde la campanita.
 */

import { exigirUsuario } from "@/lib/sesion";
import { pedirApi } from "@/lib/api";
import Alerta from "@/components/ui/Alerta";
import FormularioPreferencias from "@/components/docente/FormularioPreferencias";
import ListaNotificaciones from "@/components/panel/ListaNotificaciones";

export const metadata = {
  title: "Notificaciones | Mi Agenda Docente",
};

export default async function PaginaNotificaciones() {
  await exigirUsuario("profesor");
  const [lista, prefs] = await Promise.all([
    pedirApi("/notificaciones"),
    pedirApi("/notificaciones/preferencias"),
  ]);
  const notificaciones = lista.ok ? lista.datos.notificaciones : [];
  const noLeidas = lista.ok ? lista.datos.noLeidas : 0;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8">
      <header>
        <h1 className="text-2xl font-semibold text-zinc-900">Notificaciones</h1>
        <p className="text-sm text-zinc-500">
          Te avisamos con anticipación los temas y evaluaciones que tenés que preparar, y las novedades de tus instituciones.
        </p>
      </header>

      <div className="grid grid-cols-1 items-start gap-6 @4xl:grid-cols-[22rem_1fr]">
        <section aria-labelledby="titulo-preferencias" className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
          <h2 id="titulo-preferencias" className="mb-3 text-lg font-semibold text-zinc-900">Cómo te avisamos</h2>
          {prefs.ok ? (
            <FormularioPreferencias preferencias={prefs.datos.preferencias} />
          ) : (
            <Alerta>{prefs.datos.error ?? "No se pudieron cargar tus preferencias."}</Alerta>
          )}
        </section>

        {lista.ok ? (
          <ListaNotificaciones
            notificaciones={notificaciones}
            noLeidas={noLeidas}
            textoVacio="No tenés avisos. Cuando se acerque un tema o una evaluación de tu planificación, o la institución responda un pedido, aparece acá."
          />
        ) : (
          <Alerta>{lista.datos.error ?? "No se pudieron cargar las notificaciones."}</Alerta>
        )}
      </div>
    </main>
  );
}
