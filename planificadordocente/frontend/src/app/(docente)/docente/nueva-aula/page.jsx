/**
 * PÁGINA /docente/nueva-aula — ahora es la pestaña "Explorar" de Mis aulas
 * -----------------------------------------------------------------------------
 * Buscar instituciones y postularse se mudó a /docente/cursadas?vista=explorar,
 * junto con los filtros por nivel y las postulaciones a futuro y como suplente.
 * Esta dirección se mantiene para que sigan andando el botón del menú, los
 * links viejos y los avisos ya enviados: redirige conservando lo buscado
 * (?buscar=) y la institución elegida (?institucion= pasa a ?ver=).
 */

import { redirect } from "next/navigation";
import { hrefExplorar } from "@/components/docente/enlacesExplorar";

export default async function PaginaNuevaAula({ searchParams }) {
  const { buscar = "", institucion = "" } = (await searchParams) ?? {};
  const ver = /^[1-9]\d*$/.test(String(institucion)) ? String(institucion) : "";
  redirect(hrefExplorar({ buscar: String(buscar).trim().slice(0, 100), ver }));
}
