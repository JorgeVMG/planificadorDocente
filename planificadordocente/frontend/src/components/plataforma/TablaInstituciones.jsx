/**
 * TABLA DE INSTITUCIONES (superadmin)
 * -----------------------------------------------------------------------------
 * Server Component: solo muestra datos. Lo único interactivo (el botón de
 * estado) es un componente de cliente aparte.
 */

import BotonEstadoInstitucion from "@/components/plataforma/BotonEstadoInstitucion";

const NOMBRE_GESTION = { publica: "Pública", privada: "Privada" };
const NOMBRE_NIVEL = { primario: "Primario", secundario: "Secundario", tecnico: "Técnico", superior: "Terciario", universitario: "Universitario" };

// La base guarda los instantes en UTC; se muestran en hora argentina.
const formatoFecha = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "short",
  timeZone: "America/Argentina/Buenos_Aires",
});

export default function TablaInstituciones({ instituciones }) {
  if (instituciones.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500">
        Todavía no hay instituciones. Dá de alta la primera con el formulario.
      </p>
    );
  }

  return (
    // overflow-x-auto: en el celular la tabla se desliza de costado en vez de romper la página.
    // relative: el texto oculto "Acciones" (sr-only) es position:absolute; sin un
    // contenedor "relative" se ubica respecto de la página y la estira de costado.
    <div className="relative overflow-x-auto rounded-lg border border-zinc-200 bg-white">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">Institución</th>
            <th scope="col" className="px-4 py-3 font-medium">Gestión / nivel</th>
            <th scope="col" className="px-4 py-3 text-right font-medium">Docentes</th>
            <th scope="col" className="px-4 py-3 font-medium">Estado</th>
            <th scope="col" className="px-4 py-3"><span className="sr-only">Acciones</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {instituciones.map((inst) => (
            <tr key={inst.id} className={inst.habilitada ? "" : "bg-zinc-50 text-zinc-500"}>
              <td className="px-4 py-3">
                <p className="font-medium text-zinc-900">{inst.nombre}</p>
                <p className="text-zinc-500">{inst.email}</p>
                <p className="text-xs text-zinc-400">
                  {inst.cue ? `CUE ${inst.cue} · ` : ""}Alta {formatoFecha.format(new Date(inst.fechaAlta))}
                </p>
              </td>
              <td className="px-4 py-3">
                {[NOMBRE_GESTION[inst.gestion], NOMBRE_NIVEL[inst.nivel]].filter(Boolean).join(" · ") || "—"}
              </td>
              <td className="px-4 py-3 text-right tabular-nums">{inst.cantidadDocentes}</td>
              <td className="px-4 py-3">
                <span
                  className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                    inst.habilitada ? "bg-emerald-50 text-emerald-700" : "bg-zinc-200 text-zinc-600"
                  }`}
                >
                  {inst.habilitada ? "Habilitada" : "Deshabilitada"}
                </span>
              </td>
              <td className="px-4 py-3">
                <BotonEstadoInstitucion id={inst.id} habilitada={inst.habilitada} nombre={inst.nombre} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}