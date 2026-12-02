/**
 * FRANJA "HOY" del inicio del docente
 * -----------------------------------------------------------------------------
 * Como cada página de una agenda de papel: la fecha bien grande y, al lado,
 * lo que hay ese día. Las clases salen de los horarios de sus materias; si
 * está de licencia en esa materia hoy, la clase aparece tachada (y dice si la da
 * un suplente); si la cubre como suplente, se aclara. Debajo,
 * lo demás del día (temas, exámenes, entregas y eventos de la agenda).
 * Server Component: solo muestra.
 *
 *   hoy        "AAAA-MM-DD" en Argentina
 *   cursadas   GET /docente/cursadas
 *   agenda     GET /docente/agenda del día (puede venir null si falló)
 */

import Link from "next/link";
import { NOMBRE_TIPO_EVENTO } from "@/lib/formatos";

// Mismo orden que el ENUM horarios.dia_semana; getUTCDay(): 0 = domingo.
const DIA_POR_NUMERO = [null, "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
const NOMBRE_ACTIVIDAD = { tema: "Tema", examen: "Examen", trabajo_practico: "Entrega de TP" };

const formato = (texto, opciones) =>
  new Intl.DateTimeFormat("es-AR", { timeZone: "UTC", ...opciones }).format(new Date(`${texto}T00:00:00Z`));

/** El próximo día (desde mañana) con alguna clase, para no dejar la franja vacía. */
function proximoDiaConClases(hoy, cursadas) {
  const fecha = new Date(`${hoy}T00:00:00Z`);
  for (let i = 1; i <= 7; i++) {
    fecha.setUTCDate(fecha.getUTCDate() + 1);
    const dia = DIA_POR_NUMERO[fecha.getUTCDay()];
    const clases = cursadas.flatMap((c) => c.horarios.filter((h) => h.dia === dia).map((h) => ({ ...h, materia: c.materia })));
    if (clases.length > 0) {
      clases.sort((a, b) => a.horaInicio.localeCompare(b.horaInicio));
      return { nombre: formato(fecha.toISOString().slice(0, 10), { weekday: "long" }), primera: clases[0] };
    }
  }
  return null;
}

/** Qué decir debajo de una clase de hoy afectada por una licencia (o null). */
function textoDeLicencia(licencia) {
  if (!licencia) return null;
  if (licencia.cubre) return `Cubrís esta clase como suplente (${licencia.institucion}).`;
  if (licencia.resolucion === "suplente") return `Estás de licencia: la da ${licencia.suplente}.`;
  if (licencia.resolucion === "suspendida") return "Estás de licencia: la clase está suspendida.";
  return "Estás de licencia: la institución todavía no la resolvió.";
}

export default function FranjaHoy({ hoy, cursadas, agenda }) {
  const diaHoy = DIA_POR_NUMERO[new Date(`${hoy}T00:00:00Z`).getUTCDay()];
  // Días de licencia de hoy, por materia: los propios (no das la clase) y los que cubrís como suplente.
  const licenciaDeHoy = new Map((agenda?.ausencias ?? []).filter((a) => a.fecha === hoy).map((a) => [a.cursadaId, a]));

  const clases = cursadas
    .flatMap((c) => c.horarios.filter((h) => h.dia === diaHoy).map((h) => ({ ...h, cursada: c })))
    .sort((a, b) => a.horaInicio.localeCompare(b.horaInicio));

  const otros = [
    ...(agenda?.actividades ?? []).map((a) => ({
      clave: `a${a.id}`,
      texto: `${NOMBRE_ACTIVIDAD[a.tipo] ?? a.tipo}: ${a.titulo}`,
      detalle: `${a.materia} · ${a.aula}`,
      // Exámenes y TP: a su tarjeta en "Exámenes y TP"; los temas, a la materia.
      href: a.tipo === "tema" ? `/docente/cursadas/${a.cursadaId}` : `/docente/evaluaciones#evaluacion-${a.id}`,
    })),
    ...(agenda?.eventos ?? []).map((e) => ({
      clave: `e${e.id}`,
      texto: e.titulo,
      detalle: [NOMBRE_TIPO_EVENTO[e.tipo], e.horaInicio && `${e.horaInicio}–${e.horaFin}`].filter(Boolean).join(", "),
      href: "/docente/agenda",
    })),
  ];

  const proximo = clases.length === 0 ? proximoDiaConClases(hoy, cursadas) : null;

  return (
    <section aria-labelledby="titulo-hoy" className="grid gap-x-8 gap-y-4 rounded-2xl bg-white p-6 ring-1 ring-renglon sm:grid-cols-[9rem_1fr]">
      <h2 id="titulo-hoy" className="flex flex-row items-baseline gap-2 text-tinta sm:flex-col sm:gap-0">
        <span className="text-sm text-zinc-500 first-letter:uppercase">{formato(hoy, { weekday: "long" })}</span>
        <span className="text-6xl font-bold leading-none tabular-nums">{formato(hoy, { day: "numeric" })}</span>
        <span className="text-sm text-zinc-500">de {formato(hoy, { month: "long" })}</span>
      </h2>

      <div className="flex min-w-0 flex-col gap-4">
        {clases.length > 0 ? (
          <ol aria-label="Clases de hoy" className="flex flex-col">
            {clases.map((h) => {
              const licencia = licenciaDeHoy.get(h.cursada.cursadaId);
              const ausente = Boolean(licencia) && !licencia.cubre;
              return (
                <li key={h.id} className="grid grid-cols-[7.5rem_1fr] items-baseline gap-3 border-b border-renglon py-2.5 last:border-b-0">
                  <span className={`tabular-nums ${ausente ? "text-zinc-400 line-through" : "text-zinc-600"}`}>
                    {h.horaInicio}–{h.horaFin}
                  </span>
                  <span className="min-w-0">
                    <Link href={`/docente/cursadas/${h.cursada.cursadaId}`}
                      className={`font-semibold hover:underline ${ausente ? "text-zinc-400 line-through" : "text-zinc-900"}`}>
                      {h.cursada.materia} {h.cursada.aula}
                    </Link>
                    <span className="block text-sm text-zinc-500">
                      {textoDeLicencia(licencia) ?? h.cursada.institucion}
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="py-2 text-zinc-600">
            Hoy no tenés clases.
            {proximo && (
              <> La próxima es el {proximo.nombre}: {proximo.primera.materia} a las {proximo.primera.horaInicio}.</>
            )}
          </p>
        )}

        {otros.length > 0 && (
          <div className="rounded-xl bg-hoja px-4 py-3">
            <p className="text-sm font-semibold text-tinta">También hoy</p>
            <ul className="mt-1 flex flex-col gap-1 text-sm">
              {otros.map((o) => (
                <li key={o.clave}>
                  <Link href={o.href} className="text-zinc-800 hover:underline">{o.texto}</Link>
                  {o.detalle && <span className="text-zinc-500"> ({o.detalle})</span>}
                </li>
              ))}
            </ul>
          </div>
        )}

        <Link href="/docente/agenda" className="self-start text-sm font-medium text-sky-700 hover:underline">
          Ver la semana completa
        </Link>
      </div>
    </section>
  );
}
