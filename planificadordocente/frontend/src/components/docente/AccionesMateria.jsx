/**
 * QUÉ PUEDE HACER EL DOCENTE CON UNA MATERIA (Mis aulas → Explorar)
 * -----------------------------------------------------------------------------
 * La API manda dos situaciones por materia (ver backend docente/postulaciones.js):
 *
 *   situacion (para dar la materia):
 *     disponible  libre                         → "Postularme"
 *     rechazada   libre, le rechazaron el pedido → "Pedir otra vez"
 *     pendiente   pidió la materia libre        → "Pedido enviado" + Retirar
 *     invitado    la institución lo invitó      → Aceptar / Rechazar
 *     asignada    ya es su materia
 *     ocupada     la da otro docente            → "Anotarme a futuro"
 *     en_espera   se anotó a futuro             → "Anotado a futuro" + Retirar
 *
 *   situacionSuplente:
 *     disponible / rechazada → "Ofrecerme de suplente"
 *     pendiente              → "Ofrecido como suplente" + Retirar
 *     aceptado / fijo        → la institución lo aceptó
 *     no_aplica              → no se muestra nada (materia libre, o es suya)
 *
 * Server Component: solo decide qué mostrar. Los botones con estado son de cliente.
 */

import BotonPostularme from "@/components/docente/BotonPostularme";
import BotonesPropuesta from "@/components/docente/BotonesPropuesta";
import BotonConfirmar from "@/components/ui/BotonConfirmar";
import { retirarSolicitud } from "@/lib/acciones-docente";

const COLOR = {
  verde: "bg-emerald-50 text-verde",
  ambar: "bg-amber-50 text-amber-800",
  violeta: "bg-violet-50 text-violet-800",
  gris: "bg-white text-zinc-600 ring-1 ring-renglon",
  celeste: "bg-sky-50 text-celeste",
};

function Etiqueta({ color, children }) {
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${COLOR[color]}`}>{children}</span>;
}

/** Una etiqueta de estado con el botón "Retirar" al lado. */
function Esperando({ color, texto, pedidoId, materia }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Etiqueta color={color}>{texto}</Etiqueta>
      {pedidoId && (
        <BotonConfirmar accion={retirarSolicitud} id={pedidoId} etiqueta="Retirar" descripcion={`Retirar el pedido de ${materia}`} />
      )}
    </span>
  );
}

function AccionTitular({ m }) {
  switch (m.situacion) {
    case "disponible":
      return <BotonPostularme cursadaId={m.cursadaId} materia={m.materia} />;
    case "rechazada":
      return (
        <span className="flex flex-col items-end gap-1">
          <span className="text-xs text-bordo">La institución rechazó tu pedido anterior.</span>
          <BotonPostularme cursadaId={m.cursadaId} materia={m.materia} textoBoton="Pedir otra vez" />
        </span>
      );
    case "pendiente":
      return <Esperando color="ambar" texto="Pedido enviado" pedidoId={m.pedidoId} materia={m.materia} />;
    case "invitado":
      return (
        <span className="flex flex-col items-end gap-2">
          <Etiqueta color="violeta">Te invitaron a esta materia</Etiqueta>
          <BotonesPropuesta id={m.propuestaId} materia={m.materia} />
        </span>
      );
    case "asignada":
      return <Etiqueta color="verde">Es tu materia</Etiqueta>;
    case "en_espera":
      return <Esperando color="ambar" texto="Anotado a futuro" pedidoId={m.pedidoId} materia={m.materia} />;
    default: // "ocupada"
      return (
        <BotonPostularme
          cursadaId={m.cursadaId}
          materia={m.materia}
          variante="secundario"
          textoBoton="Anotarme a futuro"
          textoEnviar="Anotarme"
          explicacion="Hoy la da otro docente. Tu pedido queda en espera y la institución lo puede aceptar cuando la materia quede libre."
        />
      );
  }
}

function AccionSuplente({ m }) {
  switch (m.situacionSuplente) {
    case "disponible":
    case "rechazada":
      return (
        <BotonPostularme
          cursadaId={m.cursadaId}
          materia={m.materia}
          tipo="suplente"
          variante="secundario"
          textoBoton={m.situacionSuplente === "rechazada" ? "Ofrecerme de suplente otra vez" : "Ofrecerme de suplente"}
          textoEnviar="Ofrecerme"
          explicacion="Si la institución te acepta, te puede asignar cuando el titular falte o se tome una licencia."
        />
      );
    case "pendiente":
      return <Esperando color="celeste" texto="Ofrecido como suplente" pedidoId={m.pedidoSuplenteId} materia={m.materia} />;
    case "aceptado":
      return <Etiqueta color="celeste">Aceptado como suplente</Etiqueta>;
    case "fijo":
      return <Etiqueta color="celeste">Sos el suplente fijo</Etiqueta>;
    default: // "no_aplica"
      return null;
  }
}

export default function AccionesMateria({ materia }) {
  const conDocente = ["ocupada", "en_espera"].includes(materia.situacion);
  return (
    <div className="flex flex-col items-end gap-2">
      {conDocente && <Etiqueta color="gris">Tiene docente</Etiqueta>}
      <div className="flex flex-wrap justify-end gap-2">
        <AccionTitular m={materia} />
        <AccionSuplente m={materia} />
      </div>
    </div>
  );
}
