"use client";
/**
 * RESOLVER UN CURSO DE UNA LICENCIA (institución)
 * -----------------------------------------------------------------------------
 * Suplente (un docente de la institución, con autocompletado, o un nombre
 * escrito si no está en la plataforma) o "Suspender clase". Al guardar se
 * publica (o se reescribe) el aviso del mural de ese curso, sin el motivo.
 *
 * Un curso ya resuelto muestra cómo quedó y un botón "Cambiar".
 *
 *   licenciaId, curso   de la API (curso = licencia.cursos[i])
 */

import { useActionState, useState } from "react";
import { resolverCursoLicencia } from "@/lib/acciones-licencias";
import CampoAutocompletar from "@/components/ui/CampoAutocompletar";

const BOTON = "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50";

function textoActual(curso) {
  if (curso.resolucion === "suplente") return { texto: `Suplente: ${curso.suplente}`, clase: "text-celeste" };
  if (curso.resolucion === "suspendida") {
    return { texto: curso.automatica ? "Suspendida automáticamente" : "Clase suspendida", clase: "text-bordo" };
  }
  return null;
}

export default function ResolverCurso({ licenciaId, curso }) {
  const actual = textoActual(curso);
  const [editando, setEditando] = useState(!actual || curso.automatica);
  const [profesorId, setProfesorId] = useState("");
  const [escrito, setEscrito] = useState("");
  const [estado, accion, cargando] = useActionState(
    async (anterior, datos) => {
      const resultado = await resolverCursoLicencia(licenciaId, curso.id, anterior, datos);
      if (!resultado.error) setEditando(false);
      return resultado;
    },
    { error: null }
  );

  if (!editando && actual) {
    return (
      <span className="flex items-center gap-2">
        <span className={`text-xs ${actual.clase}`}>{actual.texto}</span>
        <button type="button" onClick={() => setEditando(true)} className="text-xs font-medium text-celeste hover:underline">
          Cambiar
        </button>
      </span>
    );
  }

  const idCampo = `suplente-${curso.id}`;
  return (
    <form action={accion} className="flex w-full flex-col gap-1 sm:w-auto">
      {actual && <span className={`text-xs ${actual.clase}`}>{actual.texto}</span>}
      <div className="flex flex-wrap items-start gap-1.5">
        <div className="w-full sm:w-48">
          <CampoAutocompletar id={idCampo} etiqueta={`Suplente de ${curso.materia}, ${curso.aula}`} etiquetaOculta compacto
            nombre="suplenteNombre" url={`/api/autocompletar/suplentes/${curso.cursadaId}`} minimo={0} maxLength={120}
            placeholder="Buscar suplente"
            alElegir={(s) => setProfesorId(String(s.profesorId))}
            alEscribir={(texto) => { setProfesorId(""); setEscrito(texto.trim()); }} />
        </div>
        <input type="hidden" name="suplenteProfesorId" value={profesorId} />
        <button type="submit" name="resolucion" value="suplente" disabled={cargando || (!profesorId && !escrito)}
          className={`${BOTON} border-celeste bg-celeste text-white hover:bg-sky-800`}>
          Asignar
        </button>
        <button type="submit" name="resolucion" value="suspendida" disabled={cargando}
          className={`${BOTON} border-[#e2b8bb] bg-white text-bordo hover:bg-[#f6e3e4]`}>
          Suspender clase
        </button>
        {actual && (
          <button type="button" onClick={() => setEditando(false)} className={`${BOTON} border-renglon bg-white text-zinc-600 hover:bg-hoja`}>
            Cancelar
          </button>
        )}
      </div>
      {!profesorId && escrito && (
        <span className="text-xs text-zinc-500">No está en la plataforma: se usa «{escrito}» como nombre.</span>
      )}
      {estado.error && <span role="alert" className="text-xs text-red-600">{estado.error}</span>}
    </form>
  );
}
