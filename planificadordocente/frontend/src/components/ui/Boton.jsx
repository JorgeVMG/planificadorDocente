/**
 * BOTÓN REUTILIZABLE
 * -----------------------------------------------------------------------------
 * Con la prop `cargando` se deshabilita y cambia el texto, para que nadie haga
 * doble clic y mande el formulario dos veces.
 */

export default function Boton({
  children,
  cargando = false,
  textoCargando = "Procesando...",
  variante = "primario",
  type = "submit",
  ...resto
}) {
  const estilos = {
    primario: "bg-sky-700 text-white hover:bg-sky-800",
    secundario: "border border-zinc-300 text-zinc-700 hover:bg-zinc-100",
  };

  return (
    <button
      type={type}
      disabled={cargando}
      aria-busy={cargando}
      className={`rounded-md px-4 py-2 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${estilos[variante]}`}
      {...resto}
    >
      {cargando ? textoCargando : children}
    </button>
  );
}