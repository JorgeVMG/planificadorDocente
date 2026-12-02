/**
 * PANEL "AVISOS": formulario + avisos de un mes, con filtro por año y mes
 * -----------------------------------------------------------------------------
 * Es el contenido de /institucion/avisos y de /docente/avisos (cambia qué
 * cursos le devuelve la API a cada uno, y la institución tiene además la
 * pestaña "Avisos de docentes").
 *
 * Para que la lista no acumule todo el historial se ve UN mes por vez: por
 * defecto el actual. La API recibe ?anio=&mes=&origen= y devuelve solo ese mes
 * más un resumen (cuántos avisos tiene cada mes y qué años hay en el historial).
 *
 * Server Component asíncrono: pide los datos a la API y dibuja.
 *   anio, mes, origen   filtro que vino en la URL (puede faltar)
 *   editarId            ?editar=<id> → el formulario se llena con ese aviso
 *   aulaInicial         ?aula=<id>   → ese curso viene marcado
 *   conPestanaDocentes  true en la institución: muestra "Avisos de docentes"
 */

import Link from "next/link";
import { pedirApi } from "@/lib/api";
import { hrefAvisos } from "@/lib/enlaces-avisos";
import { NOMBRES_MES } from "@/lib/formatos";
import Alerta from "@/components/ui/Alerta";
import BotonConfirmar from "@/components/ui/BotonConfirmar";
import FiltroPeriodo from "@/components/avisos/FiltroPeriodo";
import FormularioAviso from "@/components/avisos/FormularioAviso";
import TarjetaAviso from "@/components/avisos/TarjetaAviso";
import { eliminarAviso } from "@/lib/acciones-avisos";

const PESTANAS = [
  { origen: "propios", etiqueta: "Mis avisos" },
  { origen: "docentes", etiqueta: "Avisos de docentes" },
];

function Pestanas({ rutaBase, origenActual }) {
  return (
    <nav aria-label="Qué avisos ver" className="flex gap-1 rounded-lg bg-zinc-100 p-1">
      {PESTANAS.map(({ origen, etiqueta }) => {
        const activa = origen === origenActual;
        return (
          // Al cambiar de pestaña se vuelve al mes actual: los meses con avisos son otros.
          <Link key={origen} href={hrefAvisos(rutaBase, { origen })} aria-current={activa ? "page" : undefined}
            className={`flex-1 rounded-md px-3 py-1.5 text-center text-sm font-medium transition-colors ${
              activa ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-600 hover:text-zinc-900"
            }`}>
            {etiqueta}
          </Link>
        );
      })}
    </nav>
  );
}

export default async function PanelAvisos({ rutaBase, anio, mes, origen, editarId, aulaInicial, conPestanaDocentes = false }) {
  // hrefAvisos("", ...) arma solo la parte "?anio=...&mes=..." para la API.
  const filtro = hrefAvisos("", { anio, mes, origen: conPestanaDocentes ? origen : undefined });
  const { ok, datos } = await pedirApi(`/avisos${filtro}`);
  const avisos = ok ? datos.avisos : [];
  const aulas = ok ? datos.aulas : [];
  const periodo = ok ? datos.periodo : null;
  const deDocentes = periodo?.origen === "docentes";
  const enEdicion = deDocentes ? null : (avisos.find((a) => String(a.id) === editarId) ?? null);
  const nombreDelMes = periodo ? `${NOMBRES_MES[periodo.mes - 1]} de ${periodo.anio}` : "";

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-8">
      <header>
        <h1 className="text-2xl font-semibold text-zinc-900">Avisos</h1>
        <p className="text-sm text-zinc-500">
          Avisá a uno o más cursos cuando algo cambie el desarrollo normal de las clases. Se muestran en el mural
          de cada curso mientras estén vigentes.
        </p>
      </header>

      {!ok && <Alerta>{datos.error ?? "No se pudieron cargar los avisos."}</Alerta>}

      <div className="grid grid-cols-1 items-start gap-8 @4xl:grid-cols-[22rem_1fr]">
        <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm @4xl:sticky @4xl:top-4">
          <h2 className="mb-3 text-lg font-semibold text-zinc-900">{enEdicion ? "Editar aviso" : "Nuevo aviso"}</h2>
          {/* key: al pasar de "nuevo" a "editar" (o entre dos avisos) el formulario se dibuja de cero */}
          <FormularioAviso key={enEdicion?.id ?? "nuevo"} aulas={aulas} aviso={enEdicion}
            aulaInicial={aulaInicial ? Number(aulaInicial) : null} rutaBase={rutaBase}
            paraInstitucion={conPestanaDocentes} />
        </section>

        <section aria-labelledby="titulo-lista-avisos" className="flex min-w-0 flex-col gap-4">
          {conPestanaDocentes && <Pestanas rutaBase={rutaBase} origenActual={periodo?.origen ?? "propios"} />}

          {periodo && <FiltroPeriodo rutaBase={rutaBase} periodo={periodo} resumen={datos.resumen} />}

          <h2 id="titulo-lista-avisos" className="flex items-baseline justify-between gap-2 text-lg font-semibold text-zinc-900">
            <span className="first-letter:uppercase">{periodo ? nombreDelMes : "Mis avisos"}</span>
            {avisos.length > 0 && (
              <span className="text-sm font-normal text-zinc-500">
                {avisos.length} {avisos.length === 1 ? "aviso" : "avisos"}
              </span>
            )}
          </h2>

          {avisos.length === 0 ? (
            <p className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50/50 p-8 text-center text-sm text-zinc-500">
              {!periodo
                ? "No se pudieron mostrar los avisos."
                : deDocentes
                  ? `Tus docentes no publicaron avisos en ${nombreDelMes}.`
                  : `No hay avisos en ${nombreDelMes}.`}
            </p>
          ) : (
            avisos.map((aviso) => (
              <TarjetaAviso key={aviso.id} aviso={aviso} mostrarCursos mostrarAutor={deDocentes}>
                {!deDocentes && (
                  <div className="flex items-center gap-4 border-t border-zinc-100 pt-3">
                    {/* El link conserva año y mes: el aviso sigue a la vista mientras se edita */}
                    <Link href={hrefAvisos(rutaBase, { anio: periodo.anio, mes: periodo.mes, editar: aviso.id })}
                      className="text-sm font-medium text-sky-700 hover:underline">
                      Editar
                    </Link>
                    <BotonConfirmar accion={eliminarAviso.bind(null, rutaBase)} id={aviso.id}
                      etiqueta="Eliminar" descripcion={`Eliminar el aviso ${aviso.titulo}`} />
                  </div>
                )}
              </TarjetaAviso>
            ))
          )}
        </section>
      </div>
    </main>
  );
}
