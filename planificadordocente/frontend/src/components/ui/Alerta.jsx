/**
 * ALERTA
 * -----------------------------------------------------------------------------
 * Caja de mensaje para errores generales (no de un campo puntual).
 * role="alert" hace que el lector de pantalla la lea apenas aparece.
 */

export default function Alerta({ children, tipo = "error" }) {
  const estilos = {
    error: "border-red-200 bg-red-50 text-red-800",
    info: "border-sky-200 bg-sky-50 text-sky-800",
  };

  return (
    <div role="alert" className={`rounded-md border px-3 py-2 text-sm ${estilos[tipo]}`}>
      {children}
    </div>
  );
}