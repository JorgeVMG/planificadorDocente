"use client";
/**
 * INVITAR A UN DOCENTE A UNA MATERIA (tarjeta del curso)
 * -----------------------------------------------------------------------------
 * Un campo con autocompletado sobre TODOS los docentes de la plataforma: al
 * tocarlo aparecen los primeros 10 y, al escribir nombre o apellido, se filtra
 * (siempre hasta 10). Los que ya trabajan en la institución lo indican.
 *
 * Al elegir una sugerencia se guarda su id en un input oculto (profesorId).
 * Si después se sigue escribiendo, la elección se borra y el botón "Invitar"
 * se deshabilita hasta elegir otra vez.
 *
 * El docente NO queda asignado al instante: le llega la invitación a su Inicio
 * y tiene que aceptarla. Por eso el botón dice "Invitar" y no "Asignar".
 *
 * Son DOS componentes a propósito. El de afuera tiene useActionState; el de
 * adentro (Campos) tiene el useState y se monta con key={intento}. Así, tras
 * cada envío, React descarta el estado viejo: si salió bien, el campo vuelve a
 * quedar vacío; si falló, arranca con lo que se había elegido.
 */

import { useActionState, useState } from "react";
import { invitarDocente } from "@/lib/acciones-invitaciones";
import CampoAutocompletar from "@/components/ui/CampoAutocompletar";

export default function FormularioInvitar({ cursadaId, materia }) {
  const [estado, accion, cargando] = useActionState(invitarDocente, { intento: 0, valores: {}, errores: {} });
  return (
    <form action={accion} noValidate className="flex flex-col gap-1">
      <Campos key={estado?.intento} estado={estado} cargando={cargando} cursadaId={cursadaId} materia={materia} />
    </form>
  );
}

function Campos({ estado, cargando, cursadaId, materia }) {
  const valores = estado?.valores ?? {};
  const errores = estado?.errores ?? {};

  // El id del docente elegido, o null si todavía no eligió.
  const [elegido, setElegido] = useState(valores.profesorId || null);
  const error = errores.profesorId ?? estado?.mensaje;

  return (
    <>
      <input type="hidden" name="cursadaId" value={cursadaId} />
      {elegido && <input type="hidden" name="profesorId" value={elegido} />}

      <div className="flex flex-wrap items-start gap-2">
        <CampoAutocompletar
          id={`docente-inv-${cursadaId}`}
          nombre="texto"
          etiqueta={`Invitar a un docente a ${materia}`}
          etiquetaOculta
          url="/api/autocompletar/docentes"
          placeholder="Invitar docente: tocá para ver o escribí el nombre"
          minimo={0}
          valorInicial={valores.texto ?? ""}
          maxLength={100}
          compacto
          error={error}
          alElegir={(s) => setElegido(s.profesorId)}
          alEscribir={() => setElegido(null)}
        />
        <button
          type="submit"
          disabled={cargando || !elegido}
          className="rounded-md border border-sky-700 px-2 py-1 text-sm font-medium text-sky-700 hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {cargando ? "Invitando..." : "Invitar"}
        </button>
      </div>
    </>
  );
}
