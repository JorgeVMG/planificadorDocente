/**
 * PÁGINA /institucion/avisos — la institución publica, edita y elimina avisos
 * (requisito "Publicar avisos importantes", rol Institución).
 * Todo el contenido está en PanelAvisos, compartido con el panel docente.
 * ?anio=&mes= filtran el período; ?origen=docentes abre la pestaña con los
 * avisos que publicaron los docentes de la institución (solo lectura).
 */

import { exigirUsuario } from "@/lib/sesion";
import PanelAvisos from "@/components/avisos/PanelAvisos";

export const metadata = {
  title: "Avisos | Mi Agenda Docente",
};

export default async function PaginaAvisosInstitucion({ searchParams }) {
  await exigirUsuario("institucion");
  const { editar, anio, mes, origen } = await searchParams;
  return (
    <PanelAvisos rutaBase="/institucion/avisos" editarId={editar}
      anio={anio} mes={mes} origen={origen} conPestanaDocentes />
  );
}
