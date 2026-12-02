/**
 * PÁGINA /institucion/calendario — CALENDARIO de la institución
 * -----------------------------------------------------------------------------
 * Un solo calendario con todo lo que pasa en la escuela:
 *   - los eventos que propone la institución (actos patrios, aniversarios,
 *     jornadas, salidas): se cargan acá y aparecen en la agenda de todos sus
 *     docentes, que planifican a partir de lo que se pide;
 *   - lo que cargan los docentes en sus aulas: exámenes, entregas de trabajos
 *     prácticos, temas con fecha y ausencias (solo lectura).
 *
 * Server Component: comprueba la sesión y dibuja el encabezado. El calendario
 * es un componente de cliente que pide sus datos según el mes que se mira
 * (ver CalendarioInstitucion).
 */

import { exigirUsuario } from "@/lib/sesion";
import CalendarioInstitucion from "@/components/institucion/CalendarioInstitucion";

export const metadata = {
  title: "Calendario | Mi Agenda Docente",
};

export default async function PaginaCalendarioInstitucion() {
  await exigirUsuario("institucion");

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8">
      <header>
        <h1 className="text-2xl font-semibold text-zinc-900">Calendario</h1>
        <p className="max-w-3xl text-sm text-zinc-500">
          Los actos, jornadas y demás fechas que propone la institución, junto con los exámenes, entregas, temas y
          ausencias que cargan los docentes. Lo que agregás acá aparece en la agenda de todos los docentes de la escuela.
        </p>
      </header>

      <CalendarioInstitucion />
    </main>
  );
}
