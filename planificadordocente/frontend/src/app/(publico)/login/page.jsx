/**
 * PÁGINA /login
 * -----------------------------------------------------------------------------
 * Server Component (sin "use client"): se renderiza en el servidor, así puede
 * leer la sesión antes de mostrar nada. El paréntesis de (publico) no aparece
 * en la URL: este archivo responde en /login.
 *
 * Acepta /login?siguiente=/unirse/abc123: después de ingresar, el usuario
 * vuelve a esa página (lo pone el proxy cuando alguien sin sesión abre un link).
 */

import Link from "next/link";
import { redirect } from "next/navigation";
import { obtenerUsuario } from "@/lib/sesion";
import { PANEL_POR_TIPO, rutaInternaSegura } from "@/lib/rutas";
import FormularioLogin from "@/components/auth/FormularioLogin";

export const metadata = {
  title: "Ingresar | Mi Agenda Docente",
};

export default async function PaginaLogin({ searchParams }) {
  // En Next 15+ searchParams es una Promesa: hay que esperarla.
  const { siguiente: pedido } = await searchParams;
  const siguiente = rutaInternaSegura(pedido); // null si no vino o no es segura

  // Si ya tiene sesión válida, no tiene sentido mostrarle el login.
  const usuario = await obtenerUsuario();
  if (usuario) redirect(siguiente ?? PANEL_POR_TIPO[usuario.tipo]);

  const viene = siguiente?.startsWith("/unirse/");

  return (
    <main className="flex flex-1 items-center justify-center bg-zinc-50 px-4 py-12">
      <section className="w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-8 shadow-sm">
        <h1 className="mb-1 text-2xl font-semibold text-zinc-900">Mi Agenda Docente</h1>
        <p className="mb-6 text-sm text-zinc-500">
          {viene
            ? "Ingresá con tu cuenta docente para ver la materia a la que te invitaron."
            : "Ingresá con tu email y tu contraseña."}
        </p>
        <FormularioLogin siguiente={siguiente} />
        {/* <Link> navega sin recargar la página entera (a diferencia de <a>) */}
        <p className="mt-4 text-center text-sm text-zinc-500">
          ¿No tenés cuenta?{" "}
          <Link
            href={siguiente ? `/registro?siguiente=${encodeURIComponent(siguiente)}` : "/registro"}
            className="font-medium text-sky-700 hover:underline"
          >
            Registrate
          </Link>
        </p>
        <p className="mt-2 text-center text-sm text-zinc-500">
          ¿Sos alumno o familia?{" "}
          <Link href="/murales" className="font-medium text-sky-700 hover:underline">
            Buscá el mural de tu curso
          </Link>
        </p>
      </section>
    </main>
  );
}