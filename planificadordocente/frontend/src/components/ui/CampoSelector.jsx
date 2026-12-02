export default function CampoSelector({
  nombre,
  etiqueta,
  opciones,
  textoVacio = "Elegí una opción",
  error,
  valorInicial = "",
  ...resto
}) {
  const idError = `${nombre}-error`;

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={nombre} className="text-sm font-medium text-zinc-700">
        {etiqueta}
      </label>

      <select
        id={nombre}
        name={nombre}
        defaultValue={valorInicial}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? idError : undefined}
        className={`rounded-md border bg-white px-3 py-2 text-zinc-900 outline-none focus:ring-2 ${
          error
            ? "border-red-500 focus:ring-red-200"
            : "border-zinc-300 focus:border-sky-600 focus:ring-sky-100"
        }`}
        {...resto}
      >
        {/* value="" = "no elegido": la API lo trata como campo vacío */}
        <option value="">{textoVacio}</option>
        {opciones.map((opcion) => (
          <option key={opcion.valor} value={opcion.valor}>
            {opcion.etiqueta}
          </option>
        ))}
      </select>

      {error && (
        <p id={idError} className="text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}