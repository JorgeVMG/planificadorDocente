/**
 * PÁGINA /docente/evaluaciones/asistente — chat del asistente de IA
 * -----------------------------------------------------------------------------
 * El docente le pide al asistente, conversando, que arme un examen o un TP;
 * controla cada ejercicio (aprobar, rechazar, modificar); guarda lo aprobado y
 * descarga el PDF. Al costado ve el historial de la materia: lo que ya tomó,
 * que el asistente usa para no repetir ejercicios.
 *
 * ?materia=11 deja elegida esa materia (viene del filtro de "Exámenes y TP").
 */

import Link from "next/link";
import { exigirUsuario } from "@/lib/sesion";
import { pedirApi } from "@/lib/api";
import Alerta from "@/components/ui/Alerta";
import AsistenteExamenes from "@/components/docente/AsistenteExamenes";

export const metadata = {
  title: "Asistente de IA | Mi Agenda Docente",
};

export default async function PaginaAsistente({ searchParams }) {
  await exigirUsuario("profesor");
  const parametros = await searchParams;

  const [materias, evaluaciones, estadoIA] = await Promise.all([
    pedirApi("/docente/cursadas"),
    pedirApi("/docente/evaluaciones"),
    pedirApi("/docente/variantes/estado"),
  ]);
  const cursadas = materias.ok ? materias.datos.cursadas : [];
  const ia = estadoIA.ok ? { disponible: estadoIA.datos.disponible, proveedor: estadoIA.datos.proveedor } : { disponible: false, proveedor: "" };
  // Para el panel de historial: lo mínimo de cada examen o TP (sin la consigna completa).
  const historial = (evaluaciones.ok ? evaluaciones.datos.evaluaciones : []).map((e) => ({
    id: e.id,
    tipo: e.tipo,
    titulo: e.titulo,
    fecha: e.fecha,
    materia: e.materia,
    aula: e.aula,
    esVariante: Boolean(e.actividad_referencia_id),
  }));
  const materiaInicial = cursadas.some((c) => String(c.cursadaId) === parametros?.materia) ? parametros.materia : "";

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 py-8">
      <header className="flex flex-col gap-1">
        <Link href="/docente/evaluaciones" className="text-sm font-medium text-sky-700 hover:underline">
          ← Volver a Exámenes y TP
        </Link>
        <h1 className="text-2xl font-semibold text-zinc-900">Asistente de IA</h1>
        <p className="max-w-3xl text-sm text-zinc-600">
          Pedile un examen o un trabajo práctico. Vos controlás cada ejercicio: lo aprobás, lo rechazás o lo
          modificás. Con los aprobados se guarda y se genera el PDF. El asistente conoce lo que ya tomaste en la
          materia y evita repetirlo.
        </p>
      </header>

      {!materias.ok && <Alerta>{materias.datos.error ?? "No se pudieron cargar tus materias."}</Alerta>}

      {materias.ok && cursadas.length === 0 ? (
        <p className="rounded-xl border border-dashed border-zinc-300 bg-white p-6 text-sm text-zinc-600">
          Para usar el asistente necesitás una materia. Pedila en{" "}
          <Link href="/docente/cursadas?vista=explorar" className="font-medium text-sky-700 hover:underline">Explorar instituciones</Link>.
        </p>
      ) : (
        <AsistenteExamenes cursadas={cursadas} historial={historial} ia={ia} materiaInicial={materiaInicial} />
      )}
    </main>
  );
}
