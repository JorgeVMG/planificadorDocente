"use client";

import { useActionState } from "react";
import { guardarMateriaCatalogo, cambiarEstadoMateriaCatalogo } from "@/lib/acciones-plataforma";

function FormularioAlta() {
  const [estado, accion, cargando] = useActionState(guardarMateriaCatalogo, { intento: 0 });
  return <form key={estado.intento} action={accion} className="flex flex-wrap gap-2">
    <input name="nombre" required minLength={2} maxLength={100} placeholder="Ej.: Matemática"
      className="min-w-0 flex-1 rounded-md border border-zinc-300 px-3 py-2 text-sm" />
    <button disabled={cargando} className="rounded-md bg-sky-700 px-4 py-2 text-sm font-medium text-white">Agregar</button>
    {estado.error && <p className="w-full text-sm text-red-700">{estado.error}</p>}
  </form>;
}

function EstadoMateria({ materia }) {
  const [estado, accion, cargando] = useActionState(cambiarEstadoMateriaCatalogo, { error: null });
  return <form action={accion} className="flex items-center gap-3">
    <input type="hidden" name="id" value={materia.id} />
    <input type="hidden" name="activa" value={String(!materia.activa)} />
    <button disabled={cargando} className="text-sm font-medium text-sky-700 hover:underline">
      {materia.activa ? "Desactivar" : "Activar"}
    </button>
    {estado.error && <span className="text-xs text-red-700">{estado.error}</span>}
  </form>;
}

export default function GestionMaterias({ materias }) {
  return <div className="flex flex-col gap-6">
    <FormularioAlta />
    <ul className="divide-y divide-zinc-100 rounded-lg border border-zinc-200">
      {materias.map((materia) => <li key={materia.id} className="flex items-center justify-between gap-3 px-4 py-3">
        <span className={materia.activa ? "text-zinc-900" : "text-zinc-400"}>{materia.nombre}{!materia.activa && " · inactiva"}</span>
        <EstadoMateria materia={materia} />
      </li>)}
    </ul>
  </div>;
}
