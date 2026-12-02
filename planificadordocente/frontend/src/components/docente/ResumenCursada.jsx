/**
 * RESUMEN DE UNA MATERIA (cursada) vista por el docente
 * -----------------------------------------------------------------------------
 * Materia, aula, turno, institución y horarios. Lo usan la página /unirse y el
 * inicio del docente. Server Component: solo muestra, no tiene estado.
 *
 * `children` permite agregar algo abajo (un aviso, un botón) sin duplicar el
 * resto de la tarjeta.
 *
 * `sinInstitucion` (opcional): no repite el nombre de la institución. Lo usa
 * "Mis aulas", donde las tarjetas ya están agrupadas bajo su institución.
 *
 * `cursada.cubre` (de GET /docente/cursadas): la dicta como suplente de una
 * licencia vigente; se marca para que no se confunda con sus materias.
 *
 * `color` (opcional, { solido, suave } de lib/instituciones.js): pinta la
 * tarjeta con el color de su institución (borde de arriba y horarios). Lo usa
 * "Mis aulas"; sin color, la tarjeta se ve como siempre.
 *
 * `hrefDetalle` (opcional): si viene, toda la tarjeta es un link al aula.
 * Corrección: antes la tarjeta se dibujaba SOLO cuando había hrefDetalle, y las
 * invitaciones del inicio y la página /unirse quedaban vacías. Además, si la
 * tarjeta tiene botones (children) no se envuelve en un link: un <button>
 * adentro de un <a> es HTML inválido.
 */

import Link from "next/link";
import { NOMBRE_TURNO, DIA_CORTO } from "@/components/institucion/textos";

export default function ResumenCursada({ cursada, children, hrefDetalle, sinInstitucion = false, color }) {
  // Con color, las clases usan variables CSS (--inst y --inst-suave) que se
  // definen en el style del <article>: así Tailwind no necesita una clase por color.
  const conColor = Boolean(color);
  const hover = conColor ? "group-hover:border-[color:var(--inst)]" : "group-hover:border-sky-400";
  const tarjeta = (
    <article
      style={conColor ? { "--inst": color.solido, "--inst-suave": color.suave } : undefined}
      className={`flex h-full flex-col gap-3 rounded-xl border border-renglon bg-white p-5 ${
        conColor ? "border-t-4 border-t-[color:var(--inst)]" : ""
      } ${hrefDetalle ? `transition-colors ${hover}` : ""}`}
    >
      <div>
        {!sinInstitucion && <p className="text-sm text-zinc-500">{cursada.institucion}</p>}
        <h3 className="text-lg font-semibold text-zinc-900">{cursada.materia}</h3>
        {cursada.cubre && (
          <p className="mt-1 inline-block rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-celeste">
            La cubrís como suplente por una licencia
          </p>
        )}
        <p className="text-sm text-zinc-600">
          {cursada.aula} · Turno {NOMBRE_TURNO[cursada.turno]?.toLowerCase()} · {cursada.anioLectivo}
        </p>
      </div>

      {cursada.horarios.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label={`Horarios de ${cursada.materia}`}>
          {cursada.horarios.map((h) => (
            <li key={h.id} className={`rounded-full border px-3 py-0.5 text-sm tabular-nums text-zinc-700 ${
              conColor ? "border-transparent bg-[color:var(--inst-suave)]" : "border-renglon bg-hoja"
            }`}>
              {DIA_CORTO[h.dia]} {h.horaInicio}–{h.horaFin}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-zinc-500">La institución todavía no cargó horarios.</p>
      )}

      {hrefDetalle && (
        <p className={`mt-auto text-sm font-medium group-hover:underline ${conColor ? "text-[color:var(--inst)]" : "text-sky-700"}`}>
          Abrir aula
        </p>
      )}

      {children}
    </article>
  );

  if (hrefDetalle && !children) {
    return (
      <Link href={hrefDetalle} className="group block">
        {tarjeta}
      </Link>
    );
  }
  return tarjeta;
}
