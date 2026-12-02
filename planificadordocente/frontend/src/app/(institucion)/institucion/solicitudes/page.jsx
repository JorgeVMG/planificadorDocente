/**
 * PÁGINA /institucion/solicitudes — pedidos de los docentes
 * -----------------------------------------------------------------------------
 * Cada fila es un docente que pidió algo sobre una materia (con su link o
 * desde "Mis aulas → Explorar"). Desde la migración 011 hay tres clases de
 * pedido, y la página los separa en grupos:
 *
 *   Para dar una materia   la materia está libre. Al aceptar, la API lo vincula
 *                          con la institución, lo asigna y rechaza a los demás
 *                          que pedían la misma materia.
 *   Suplentes              se ofrece para cubrir una materia. Al aceptar queda
 *                          vinculado (aparece al resolver una licencia) y, si
 *                          la materia no tenía, como suplente fijo.
 *   A futuro               pide una materia que hoy tiene docente. No se puede
 *                          aceptar hasta que quede libre; sí rechazar.
 *
 * Las invitaciones que hace la institución no están acá: las contesta el
 * docente, y se siguen desde Cursos.
 */

import { exigirUsuario } from "@/lib/sesion";
import { pedirApi } from "@/lib/api";
import Alerta from "@/components/ui/Alerta";
import BotonConfirmar from "@/components/ui/BotonConfirmar";
import BotonAceptarSolicitud from "@/components/institucion/BotonAceptarSolicitud";
import { NOMBRE_TURNO } from "@/components/institucion/textos";
import { rechazarSolicitud } from "@/lib/acciones-solicitudes";

export const metadata = {
  title: "Solicitudes | Mi Agenda Docente",
};

// "6 oct, 10:44" en hora argentina (el servidor puede estar en otra zona).
const formatoFecha = new Intl.DateTimeFormat("es-AR", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Argentina/Buenos_Aires",
});

const GRUPOS = [
  {
    clave: "titular",
    titulo: "Para dar una materia",
    filtro: (s) => s.tipo !== "suplente" && !s.enEspera,
  },
  {
    clave: "suplente",
    titulo: "Se ofrecen como suplentes",
    detalle: "Al aceptar, el docente queda vinculado a la institución y lo vas a poder elegir al resolver una licencia.",
    filtro: (s) => s.tipo === "suplente",
  },
  {
    clave: "futuro",
    titulo: "Anotados a futuro",
    detalle: "Piden materias que hoy tienen docente. Los vas a poder aceptar cuando la materia quede libre.",
    filtro: (s) => s.tipo !== "suplente" && s.enEspera,
  },
];

function FilaSolicitud({ s, competidores }) {
  const quien = `${s.docente.nombre} en ${s.cursada.materia} de ${s.cursada.aula}`;
  const comoSuplente = s.tipo === "suplente";
  return (
    <li className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <p className="font-semibold text-tinta">{s.docente.nombre}</p>
        <p className="break-words text-sm text-zinc-500">DNI {s.docente.dni}, {s.docente.email}</p>
        <p className="mt-2 text-sm text-zinc-700">
          {comoSuplente ? "Suplente de " : "Pide "}
          <span className="font-medium">{s.cursada.materia}</span> en {s.cursada.aula}, turno{" "}
          {NOMBRE_TURNO[s.cursada.turno]?.toLowerCase()}, {s.cursada.anioLectivo}
        </p>
        {comoSuplente && s.cursada.tieneSuplenteFijo && (
          <p className="mt-1 text-xs text-zinc-500">
            La materia ya tiene suplente fijo: si lo aceptás, queda como suplente disponible.
          </p>
        )}
        {s.mensaje && (
          <blockquote className="mt-2 border-l-2 border-renglon pl-3 text-sm italic text-zinc-600">{s.mensaje}</blockquote>
        )}
        <p className="mt-2 text-xs text-zinc-400">
          {/* <time> le dice al navegador (y a lectores) que esto es una fecha */}
          <time dateTime={s.fecha}>{formatoFecha.format(new Date(s.fecha))}</time>
          {competidores > 1 && (
            <span className="ml-2 text-amber-700">
              {competidores} docentes piden esta materia: al aceptar a uno se rechaza al resto
            </span>
          )}
        </p>
      </div>
      <div className="flex shrink-0 items-start gap-4">
        {!s.enEspera && <BotonAceptarSolicitud id={s.id} descripcion={`Aceptar a ${quien}`} />}
        <BotonConfirmar accion={rechazarSolicitud} id={s.id} etiqueta="Rechazar" descripcion={`Rechazar a ${quien}`} />
      </div>
    </li>
  );
}

export default async function PaginaSolicitudes() {
  await exigirUsuario("institucion");
  const { ok, datos } = await pedirApi("/institucion/solicitudes");
  const solicitudes = ok ? datos.solicitudes : [];

  // ¿Cuántos piden la misma materia libre? Sirve para avisar que aceptar a uno
  // rechaza a los demás (solo pasa con los pedidos para dar la materia).
  const porCursada = {};
  for (const s of solicitudes.filter(GRUPOS[0].filtro)) porCursada[s.cursada.id] = (porCursada[s.cursada.id] ?? 0) + 1;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-8">
      <header>
        <h1 className="text-2xl font-semibold text-tinta">Solicitudes</h1>
        <p className="text-sm text-zinc-500">
          {solicitudes.length === 0
            ? "No hay pedidos pendientes."
            : `${solicitudes.length} ${solicitudes.length === 1 ? "pedido pendiente" : "pedidos pendientes"}, del más antiguo al más nuevo.`}
        </p>
      </header>

      {!ok && <Alerta>{datos.error ?? "No se pudieron cargar las solicitudes."}</Alerta>}

      {ok && solicitudes.length === 0 && (
        <p className="rounded-lg border border-dashed border-[#c5d2dd] bg-white p-8 text-center text-sm text-zinc-500">
          Cuando un docente pida una materia, se ofrezca como suplente o se anote para más adelante, lo vas a ver acá.
          Desde Materias podés copiar el link de cada materia o invitar a un docente directamente.
        </p>
      )}

      {GRUPOS.map((g) => {
        const filas = solicitudes.filter(g.filtro);
        if (filas.length === 0) return null;
        return (
          <section key={g.clave} aria-labelledby={`grupo-${g.clave}`} className="flex flex-col gap-3">
            <div>
              <h2 id={`grupo-${g.clave}`} className="text-lg font-semibold text-tinta">
                {g.titulo} <span className="font-normal text-zinc-500">({filas.length})</span>
              </h2>
              {g.detalle && <p className="text-sm text-zinc-500">{g.detalle}</p>}
            </div>
            <ul className="divide-y divide-renglon overflow-hidden rounded-xl border border-renglon bg-white">
              {filas.map((s) => (
                <FilaSolicitud key={s.id} s={s} competidores={g.clave === "titular" ? porCursada[s.cursada.id] : 0} />
              ))}
            </ul>
          </section>
        );
      })}
    </main>
  );
}
