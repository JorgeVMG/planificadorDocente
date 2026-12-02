/**
 * PÁGINA /docente/cursadas/[id]/mural — pestaña "Mural"
 * -----------------------------------------------------------------------------
 * Los avisos vigentes del curso: los que publicó la institución, los de los
 * docentes del curso y los "Sin clase..." de las ausencias registradas.
 *
 * Dos pedidos, uno detrás del otro porque el segundo necesita el resultado del
 * primero: la materia (para saber su curso, aula.id) y el mural de ese curso.
 */

import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirUsuario } from "@/lib/sesion";
import { pedirApi } from "@/lib/api";
import EncabezadoCursada from "@/components/aula/EncabezadoCursada";
import ErrorDeCarga, { esIdValido } from "@/components/aula/ErrorDeCarga";
import TarjetaAviso from "@/components/avisos/TarjetaAviso";
import Alerta from "@/components/ui/Alerta";

export const metadata = {
  title: "Mural | Mi Agenda Docente",
};

export default async function PaginaMural({ params }) {
  await exigirUsuario("profesor");
  const { id } = await params;
  if (!esIdValido(id)) notFound();

  const respuestaCursada = await pedirApi(`/docente/cursadas/${id}`);
  if (!respuestaCursada.ok) return <ErrorDeCarga respuesta={respuestaCursada} />;
  const { cursadaId, materia, aula } = respuestaCursada.datos.cursada;
  const cursada = {
    id: cursadaId,
    materia: materia.nombre,
    aula: aula.nombre,
    turno: aula.turno,
    anioLectivo: aula.anioLectivo,
    institucion: aula.institucion,
  };

  const mural = await pedirApi(`/avisos/mural/${aula.id}`);
  const avisos = mural.ok ? mural.datos.avisos : [];

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8">
      <EncabezadoCursada cursada={cursada} activa="mural" />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-zinc-600">Avisos vigentes para {aula.nombre}.</p>
        <div className="flex flex-wrap items-center gap-3">
          {/* El mismo mural, como lo ven alumnos y familias sin registrarse (con el QR para el aula). */}
          {aula.codigoPublico && (
            <Link href={`/murales/${aula.codigoPublico}`} target="_blank"
              className="rounded-md border border-sky-700 px-4 py-2 text-sm font-medium text-sky-700 hover:bg-sky-50">
              Ver mural público ↗
            </Link>
          )}
          <Link href={`/docente/avisos?aula=${aula.id}`}
            className="rounded-md bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800">
            + Publicar aviso
          </Link>
        </div>
      </div>

      {!mural.ok && <Alerta>{mural.datos.error ?? "No se pudo cargar el mural."}</Alerta>}

      {avisos.length === 0 ? (
        <p className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500">
          No hay avisos vigentes en este curso.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {avisos.map((aviso) => <TarjetaAviso key={aviso.id} aviso={aviso} />)}
        </div>
      )}
    </main>
  );
}
