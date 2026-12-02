/**
 * PESTAÑAS DE "MIS AULAS": Mis aulas · Explorar instituciones · Mis postulaciones
 * -----------------------------------------------------------------------------
 * Como los separadores de una agenda (el mismo recurso que el menú lateral):
 * la pestaña elegida tiene el color de la hoja y se une con el contenido de
 * abajo; las demás quedan detrás, en blanco.
 *
 * Son links comunes a ?vista=...: la vista vive en la dirección, así que se
 * puede recargar, volver con "Atrás" o compartir el link. Server Component.
 *
 *   elegida   "aulas" | "explorar" | "postulaciones"
 *   cantidades { aulas: n, postulaciones: n } (pedidos que esperan respuesta)
 *   children  el contenido de la pestaña elegida (la "hoja")
 */

import Link from "next/link";

const RUTA = "/docente/cursadas";

const PESTANAS = [
  { vista: "aulas", etiqueta: "Mis aulas", href: RUTA },
  { vista: "explorar", etiqueta: "Explorar instituciones", href: `${RUTA}?vista=explorar` },
  { vista: "postulaciones", etiqueta: "Mis postulaciones", href: `${RUTA}?vista=postulaciones` },
];

export default function PestanasMisAulas({ elegida, cantidades = {}, children }) {
  const actual = PESTANAS.find((p) => p.vista === elegida) ?? PESTANAS[0];

  return (
    <div className="flex flex-col">
      {/* overflow-x-auto: en un celular las tres pestañas se desplazan de costado.
          relative z-10 + -mb-px: la pestaña elegida tapa el borde de arriba de la hoja y se une con ella. */}
      <nav aria-label="Secciones de Mis aulas" className="relative z-10 -mb-px overflow-x-auto">
        <ul className="flex min-w-max items-end gap-1">
          {PESTANAS.map((p) => {
            const activa = p.vista === actual.vista;
            const cantidad = cantidades[p.vista];
            return (
              <li key={p.vista}>
                <Link
                  href={p.href}
                  scroll={false}
                  aria-current={activa ? "page" : undefined}
                  className={`flex items-center gap-2 rounded-t-xl border px-4 text-sm transition-colors ${
                    activa
                      ? "border-renglon border-b-hoja bg-hoja py-3 font-semibold text-tinta"
                      : "border-transparent py-2.5 text-zinc-600 hover:border-renglon hover:bg-white hover:text-tinta"
                  }`}
                >
                  {p.etiqueta}
                  {cantidad > 0 && (
                    <span
                      className={`rounded-full px-1.5 text-xs tabular-nums ${
                        activa ? "bg-tinta text-white" : "bg-renglon text-tinta"
                      }`}
                    >
                      {cantidad}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <section
        aria-label={actual.etiqueta}
        className="flex flex-col gap-6 rounded-xl rounded-tl-none border border-renglon bg-hoja p-4 sm:p-6"
      >
        {children}
      </section>
    </div>
  );
}
