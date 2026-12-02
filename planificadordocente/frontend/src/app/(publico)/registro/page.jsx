/**
 * PÁGINA /registro (solo docentes)
 * -----------------------------------------------------------------------------
 * Server Component: antes de mostrar nada, si el usuario ya tiene sesión lo
 * manda a su panel. El formulario (componente de cliente) va adentro.
 *
 * Acepta ?siguiente=/unirse/abc123 (igual que /login): un docente nuevo que
 * llegó por un link de invitación crea la cuenta y vuelve a ese link.
 */

import { redirect } from "next/navigation";
import { obtenerUsuario } from "@/lib/sesion";
import { PANEL_POR_TIPO, rutaInternaSegura } from "@/lib/rutas";
import FormularioRegistro from "@/components/auth/FormularioRegistro";

export const metadata = {
  title: "Crear cuenta docente | Mi Agenda Docente",
};

export default async function PaginaRegistro({ searchParams }) {
  const { siguiente: pedido } = await searchParams;
  const siguiente = rutaInternaSegura(pedido);

  const usuario = await obtenerUsuario();
  if (usuario) redirect(siguiente ?? PANEL_POR_TIPO[usuario.tipo]);

  return (
    <main className="flex flex-1 items-center justify-center bg-zinc-50 px-4 py-12">
      <section className="w-full max-w-lg rounded-xl border border-zinc-200 bg-white p-8 shadow-sm">
        <h1 className="mb-1 text-2xl font-semibold text-zinc-900">Crear cuenta docente</h1>
        <p className="mb-6 text-sm text-zinc-500">
          Registrate para organizar tus cursos. Si sos una institución, el administrador de la
          plataforma te da el acceso.
        </p>
        <FormularioRegistro siguiente={siguiente} />
      </section>
    </main>
  );
}