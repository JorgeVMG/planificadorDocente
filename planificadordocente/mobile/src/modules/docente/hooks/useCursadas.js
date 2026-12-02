import { useCallback, useEffect, useState } from "react";

import { obtenerCursadas } from "../api/cursadas.js";

export default function useCursadas() {
  const [cursadas, setCursadas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [actualizando, setActualizando] = useState(false);
  const [error, setError] = useState(null);

  const cargar = useCallback(async (refrescar = false) => {
    if (refrescar) setActualizando(true);
    else setCargando(true);
    setError(null);

    try {
      setCursadas(await obtenerCursadas());
    } catch (fallo) {
      setError(fallo instanceof Error ? fallo.message : "No se pudieron cargar tus materias.");
    } finally {
      setCargando(false);
      setActualizando(false);
    }
  }, []);

  useEffect(() => {
    let activa = true;

    obtenerCursadas()
      .then((datos) => {
        if (activa) setCursadas(datos);
      })
      .catch((fallo) => {
        if (activa) {
          setError(fallo instanceof Error ? fallo.message : "No se pudieron cargar tus materias.");
        }
      })
      .finally(() => {
        if (activa) setCargando(false);
      });

    return () => {
      activa = false;
    };
  }, []);

  return { cursadas, cargando, actualizando, error, recargar: () => cargar(true), reintentar: cargar };
}
