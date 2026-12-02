/**
 * CAMPO DE TEXTO REUTILIZABLE
 * -----------------------------------------------------------------------------
 * Etiqueta + input + mensaje de error, con la accesibilidad resuelta una vez.
 * No lleva "use client": no tiene estado propio. Si lo importa un componente de
 * cliente, se vuelve de cliente automáticamente.
 */

export default function CampoTexto({
  nombre,          // atributo name: es la clave con la que llega en FormData
  etiqueta,
  tipo = "text",
  error,
  valorInicial,
  ...resto         // cualquier otro atributo (required, autoComplete...) pasa directo
}) {
  const idError = `${nombre}-error`;

  return (
    <div className="flex flex-col gap-1">
      {/* htmlFor une la etiqueta con el input: al tocar el texto, se enfoca el campo */}
      <label htmlFor={nombre} className="text-sm font-medium text-zinc-700">
        {etiqueta}
      </label>

      <input
        id={nombre}
        name={nombre}
        type={tipo}
        defaultValue={valorInicial}
        // aria-invalid + aria-describedby: un lector de pantalla anuncia el error
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? idError : undefined}
        className={`rounded-md border px-3 py-2 text-zinc-900 outline-none focus:ring-2 ${
          error
            ? "border-red-500 focus:ring-red-200"
            : "border-zinc-300 focus:border-sky-600 focus:ring-sky-100"
        }`}
        {...resto}
      />

      {error && (
        <p id={idError} className="text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}