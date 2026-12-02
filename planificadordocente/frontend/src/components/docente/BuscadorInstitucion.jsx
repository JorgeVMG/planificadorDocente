"use client";
/**
 * BUSCADOR DE INSTITUCIÓN (Mis aulas → Explorar) con autocompletado
 * -----------------------------------------------------------------------------
 * Al escribir aparecen hasta 10 instituciones. Al elegir una, se navega a
 * ?vista=explorar&buscar=<nombre>&ver=<id> y la página muestra sus cursos.
 *
 * Sigue siendo un <Form> GET: si el usuario aprieta "Buscar" (o Enter sin
 * elegir sugerencia), se ve la lista de resultados. Los campos ocultos
 * conservan los otros filtros (nivel, solo con materias libres).
 */

import Form from "next/form";
import { useRouter } from "next/navigation";
import CampoAutocompletar from "@/components/ui/CampoAutocompletar";
import { RUTA_EXPLORAR, hrefExplorar } from "@/components/docente/enlacesExplorar";

export default function BuscadorInstitucion({ textoInicial, nivel = "", libres = false }) {
  const router = useRouter();

  function irAInstitucion(sugerencia) {
    router.push(hrefExplorar({ buscar: sugerencia.texto, nivel, libres, ver: sugerencia.clave }), { scroll: false });
  }

  return (
    <Form action={RUTA_EXPLORAR} className="flex min-w-0 flex-1 items-end gap-2">
      <input type="hidden" name="vista" value="explorar" />
      {nivel && <input type="hidden" name="nivel" value={nivel} />}
      {libres && <input type="hidden" name="libres" value="1" />}
      <div className="min-w-0 flex-1">
        <CampoAutocompletar
          id="buscar"
          nombre="buscar"
          etiqueta="Nombre de la institución"
          url="/api/autocompletar/instituciones"
          valorInicial={textoInicial}
          placeholder="Ej.: EPET 20"
          minLength={2}
          maxLength={100}
          alElegir={irAInstitucion}
        />
      </div>
      <button type="submit" className="rounded-md bg-celeste px-4 py-2 font-medium text-white hover:bg-sky-800">
        Buscar
      </button>
    </Form>
  );
}
