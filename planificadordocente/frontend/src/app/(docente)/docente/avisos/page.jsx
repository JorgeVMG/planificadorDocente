/**
 * PÁGINA /docente/avisos — el docente publica, edita y elimina avisos en los
 * cursos donde dicta (requisito "Publicar avisos importantes", rol Profesor).
 * ?aula=<id> llega desde el mural de un curso y deja ese curso marcado.
 * ?anio=&mes= filtran el período (por defecto, el mes actual).
 */

import { exigirUsuario } from "@/lib/sesion";
import PanelAvisos from "@/components/avisos/PanelAvisos";

export const metadata = {
  title: "Avisos | Mi Agenda Docente",
};

export default async function PaginaAvisosDocente({ searchParams }) {
  await exigirUsuario("profesor");
  const { editar, aula, anio, mes } = await searchParams;
  return <PanelAvisos rutaBase="/docente/avisos" editarId={editar} aulaInicial={aula} anio={anio} mes={mes} />;
}
