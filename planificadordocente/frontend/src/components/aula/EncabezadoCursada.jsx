/**
 * ENCABEZADO DE UNA MATERIA + PESTAÑAS DEL AULA
 * -----------------------------------------------------------------------------
 * Todas las pantallas de /docente/cursadas/[id] empiezan igual: volver, nombre
 * de la materia, curso e institución, y las pestañas:
 *
 *   Planificación | Alumnos | Asistencia | Notas | Planilla | Mural
 *
 * Server Component: solo muestra. La pestaña resaltada la indica cada página
 * con la prop `activa` (no hace falta leer la URL en el navegador).
 *
 * cursada = { id, materia, aula, turno, anioLectivo, institucion }
 */

import Link from "next/link";
import { NOMBRE_TURNO } from "@/components/institucion/textos";

const PESTANAS = [
  { clave: "planificacion", etiqueta: "Planificación", ruta: "" },
  { clave: "alumnos", etiqueta: "Alumnos", ruta: "/alumnos" },
  { clave: "asistencia", etiqueta: "Asistencia", ruta: "/asistencia" },
  { clave: "notas", etiqueta: "Notas", ruta: "/notas" },
  { clave: "planilla", etiqueta: "Planilla", ruta: "/planilla" },
  { clave: "mural", etiqueta: "Mural", ruta: "/mural" },
];

export default function EncabezadoCursada({ cursada, activa }) {
  const base = `/docente/cursadas/${cursada.id}`;

  return (
    <header className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <p className="text-sm text-zinc-500">{cursada.institucion}</p>
        <h1 className="text-2xl font-semibold text-zinc-900">{cursada.materia}</h1>
        <p className="text-sm text-zinc-600">
          {cursada.aula}
          {cursada.turno ? ` · Turno ${NOMBRE_TURNO[cursada.turno]?.toLowerCase()}` : ""}
          {cursada.anioLectivo ? ` · ${cursada.anioLectivo}` : ""}
        </p>
      </div>

      {/* overflow-x-auto: en el celular las pestañas se deslizan en vez de romper la página */}
      <nav aria-label="Secciones de la materia" className="-mx-4 overflow-x-auto px-4">
        <ul className="flex min-w-max gap-1 border-b border-zinc-200">
          {PESTANAS.map((p) => {
            const esActiva = p.clave === activa;
            return (
              <li key={p.clave}>
                <Link
                  href={`${base}${p.ruta}`}
                  aria-current={esActiva ? "page" : undefined}
                  className={`-mb-px block border-b-2 px-3 py-2 text-sm font-medium ${
                    esActiva
                      ? "border-sky-700 text-sky-800"
                      : "border-transparent text-zinc-500 hover:border-zinc-300 hover:text-zinc-800"
                  }`}
                >
                  {p.etiqueta}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </header>
  );
}
