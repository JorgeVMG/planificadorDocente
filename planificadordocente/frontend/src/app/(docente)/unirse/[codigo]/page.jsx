/**
 * PÁGINA /unirse/<codigo> — el link de invitación de una materia
 * -----------------------------------------------------------------------------
 * La institución copia este link desde su panel y se lo manda al docente.
 *
 * - Sin sesión: el proxy lo manda a /login?siguiente=/unirse/<codigo> y, al
 *   ingresar (o registrarse), vuelve acá.
 * - Con sesión de docente: ve la materia y, según su situación, el botón para
 *   pedir acceso o un aviso.
 *
 * Está dentro del grupo (docente) para usar su layout (barra de navegación).
 * [codigo] entre corchetes = segmento dinámico: Next lo entrega en `params`.
 */

import Link from "next/link";
import { exigirUsuario } from "@/lib/sesion";
import { pedirApi } from "@/lib/api";
import Alerta from "@/components/ui/Alerta";
import ResumenCursada from "@/components/docente/ResumenCursada";
import FormularioSolicitud from "@/components/docente/FormularioSolicitud";
import BotonesPropuesta from "@/components/docente/BotonesPropuesta";

export const metadata = {
  title: "Invitación | Mi Agenda Docente",
};

// Qué se muestra debajo de la materia según `situacion` (la calcula la API).
function Situacion({ invitacion, codigo }) {
  switch (invitacion.situacion) {
    case "disponible":
      return <FormularioSolicitud codigo={codigo} />;
    case "rechazada":
      return (
        <div className="flex flex-col gap-3">
          <Alerta>La institución rechazó tu pedido anterior. Podés volver a pedir acceso.</Alerta>
          <FormularioSolicitud codigo={codigo} textoBoton="Pedir acceso otra vez" />
        </div>
      );
    case "pendiente":
      return (
        <Alerta tipo="info">
          Pedido enviado. Cuando la institución lo acepte, la materia aparece en tu inicio.
        </Alerta>
      );
    case "invitado":
      // La institución ya lo invitó a esta materia: no hace falta pedirla.
      return (
        <div className="flex flex-col gap-3">
          <Alerta tipo="info">La institución ya te invitó a esta materia. Aceptá para quedar a cargo.</Alerta>
          <BotonesPropuesta id={invitacion.propuestaId} materia={invitacion.materia} />
        </div>
      );
    case "asignada":
      return <Alerta tipo="info">Ya sos el docente de esta materia.</Alerta>;
    case "en_espera":
      // Se anotó "a futuro" desde Mis aulas → Explorar: la da otro docente.
      return (
        <Alerta tipo="info">
          Estás anotado para dar esta materia cuando quede libre. Lo ves en Mis aulas, pestaña Mis postulaciones.
        </Alerta>
      );
    default: // "ocupada"
      return <Alerta>Esta materia ya tiene un docente asignado.</Alerta>;
  }
}

export default async function PaginaUnirse({ params }) {
  await exigirUsuario("profesor");
  // En Next 15+ params es una Promesa, igual que searchParams.
  const { codigo } = await params;
  const { ok, status, datos } = await pedirApi(`/docente/invitaciones/${encodeURIComponent(codigo)}`);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-8">
      <header>
        <h1 className="text-2xl font-semibold text-zinc-900">Invitación a una materia</h1>
        <p className="text-sm text-zinc-500">
          Revisá los datos y pedí acceso. La institución tiene que aceptarte.
        </p>
      </header>

      {ok ? (
        <ResumenCursada cursada={datos.invitacion}>
          <div className="border-t border-zinc-100 pt-4">
            <Situacion invitacion={datos.invitacion} codigo={codigo} />
          </div>
        </ResumenCursada>
      ) : (
        <Alerta>
          {status === 404 ? "El link no es válido o la materia ya no existe." : datos.error}
        </Alerta>
      )}

      <Link href="/docente" className="text-sm font-medium text-sky-700 hover:underline">
        ← Volver al inicio
      </Link>
    </main>
  );
}