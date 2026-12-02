
import { exigirUsuario } from "@/lib/sesion";
import { pedirApi } from "@/lib/api";
import Alerta from "@/components/ui/Alerta";
import DetalleCursada from "@/components/docente/DetalleCursada";

export const metadata = {
  title: "Aula | Mi Agenda Docente",
};

export default async function PaginaDetalleCursada({ params }) {
  // Comprueba la sesión y que el usuario sea docente.
  await exigirUsuario("profesor");

  // En Next.js 15+, params es asíncrono.
  const { id } = await params;
  const cursadaId = Number(id);

  if (!Number.isSafeInteger(cursadaId) || cursadaId <= 0) {
    return (
      <main className="mx-auto w-full max-w-4xl px-4 py-8">
        <Alerta>El identificador del aula no es válido.</Alerta>
      </main>
    );
  }

  // pedirApi agrega automáticamente el JWT de la sesión.
  const { ok, status, datos } = await pedirApi(`/docente/cursadas/${cursadaId}`);

  if (!ok) {
    const mensaje =
      status === 404
        ? "No se encontró el aula o no tenés acceso a ella."
        : datos.error ?? "No se pudo cargar la información del aula.";

    return (
      <main className="mx-auto w-full max-w-4xl px-4 py-8">
        <Alerta>{mensaje}</Alerta>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8">
      <DetalleCursada cursada={datos.cursada} />
    </main>
  );
}
