"use client";
/**
 * CAMPO DE TEXTO CON AUTOCOMPLETADO (reutilizable)
 * -----------------------------------------------------------------------------
 * Mientras el usuario escribe, pide sugerencias a `url?q=<texto>` y muestra
 * como máximo 10 debajo del campo. Se elige con el mouse o con el teclado
 * (↑ ↓ para moverse, Enter para elegir, Esc para cerrar).
 *
 * Cómo busca, paso a paso:
 *   1. Cada tecla reinicia un temporizador de 250 ms ("debounce"): si el
 *      usuario escribe rápido, se pide UNA vez cuando hace una pausa, no una
 *      vez por letra.
 *   2. Si llega una búsqueda nueva antes de que termine la anterior, la
 *      anterior se cancela (AbortController): nunca se pisan los resultados.
 *   3. Con menos de `minimo` caracteres no se busca. Con minimo = 0, la lista
 *      aparece apenas se toca el campo (sin escribir nada).
 *
 * No usa useEffect: la búsqueda arranca en el evento onChange, que es cuando
 * realmente cambia el texto.
 *
 * Props:
 *   id, etiqueta     el <label> (etiquetaOculta: solo para lectores de pantalla)
 *   nombre           name del input: lo escrito viaja con el formulario
 *   url              ruta que devuelve { sugerencias: [{ clave, texto, detalle? }] }
 *   alElegir(s)      se llama con la sugerencia elegida
 *   alEscribir(t)    se llama cada vez que cambia el texto (para "des-elegir")
 *   compacto         versión chica, para formularios dentro de tarjetas
 *   ...resto         otros atributos del <input> (maxLength, required...)
 */

import { useRef, useState } from "react";

const MAXIMO = 10;
const ESPERA_MS = 250;

const ESTILO_NORMAL = "px-3 py-2";
const ESTILO_COMPACTO = "px-2 py-1 text-sm";

export default function CampoAutocompletar({
  id,
  etiqueta,
  etiquetaOculta = false,
  nombre,
  url,
  minimo = 2,
  valorInicial = "",
  error,
  alElegir,
  alEscribir,
  compacto = false,
  ...resto
}) {
  const [texto, setTexto] = useState(valorInicial);
  const [sugerencias, setSugerencias] = useState([]);
  const [abierto, setAbierto] = useState(false);
  const [activa, setActiva] = useState(-1); // índice resaltado con el teclado
  const [cargando, setCargando] = useState(false);

  // useRef: valores que hay que recordar entre renders sin volver a dibujar.
  const temporizador = useRef(null);
  const pedidoEnCurso = useRef(null);

  const idLista = `${id}-sugerencias`;
  const idError = `${id}-error`;

  function buscar(valor) {
    clearTimeout(temporizador.current);
    pedidoEnCurso.current?.abort();

    const consulta = valor.trim();
    if (consulta.length < minimo) {
      setSugerencias([]);
      setAbierto(false);
      return;
    }

    temporizador.current = setTimeout(async () => {
      const controlador = new AbortController();
      pedidoEnCurso.current = controlador;
      setCargando(true);
      try {
        const respuesta = await fetch(`${url}?q=${encodeURIComponent(consulta)}`, { signal: controlador.signal });
        const datos = await respuesta.json();
        setSugerencias((datos.sugerencias ?? []).slice(0, MAXIMO));
      } catch (error) {
        if (error.name === "AbortError") return; // la reemplazó una búsqueda más nueva
        setSugerencias([]);
      }
      setActiva(-1);
      setAbierto(true);
      setCargando(false);
    }, ESPERA_MS);
  }

  function manejarCambio(evento) {
    const valor = evento.target.value;
    setTexto(valor);
    alEscribir?.(valor);
    buscar(valor);
  }

  function elegir(sugerencia) {
    setTexto(sugerencia.texto);
    setAbierto(false);
    setSugerencias([]);
    alElegir?.(sugerencia);
  }

  function manejarTecla(evento) {
    if (!abierto || sugerencias.length === 0) return;
    if (evento.key === "ArrowDown") {
      evento.preventDefault();
      setActiva((i) => (i + 1) % sugerencias.length);
    } else if (evento.key === "ArrowUp") {
      evento.preventDefault();
      setActiva((i) => (i <= 0 ? sugerencias.length - 1 : i - 1));
    } else if (evento.key === "Enter" && activa >= 0) {
      evento.preventDefault(); // elige la sugerencia en vez de enviar el formulario
      elegir(sugerencias[activa]);
    } else if (evento.key === "Escape") {
      setAbierto(false);
    }
  }

  return (
    <div className="relative flex min-w-0 flex-1 flex-col gap-1">
      <label htmlFor={id} className={etiquetaOculta ? "sr-only" : "text-sm font-medium text-zinc-700"}>
        {etiqueta}
      </label>

      <input
        id={id}
        name={nombre}
        type="text"
        value={texto}
        onChange={manejarCambio}
        onKeyDown={manejarTecla}
        onFocus={() => {
          if (sugerencias.length > 0) setAbierto(true);
          else if (minimo === 0) buscar(texto); // mostrar opciones sin escribir
        }}
        onBlur={() => setAbierto(false)}
        autoComplete="off" // que el navegador no muestre SUS sugerencias encima de las nuestras
        // Accesibilidad: el lector de pantalla anuncia que es un buscador con lista.
        role="combobox"
        aria-expanded={abierto}
        aria-controls={idLista}
        aria-autocomplete="list"
        aria-activedescendant={activa >= 0 ? `${idLista}-${activa}` : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? idError : undefined}
        className={`w-full rounded-md border bg-white text-zinc-900 outline-none focus:ring-2 ${
          compacto ? ESTILO_COMPACTO : ESTILO_NORMAL
        } ${error ? "border-red-500 focus:ring-red-200" : "border-zinc-300 focus:border-sky-600 focus:ring-sky-100"}`}
        {...resto}
      />

      {abierto && (
        <ul
          id={idLista}
          role="listbox"
          aria-label={`Sugerencias para ${etiqueta}`}
          className="absolute left-0 right-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-md border border-zinc-200 bg-white py-1 shadow-lg"
        >
          {sugerencias.length === 0 && (
            <li className="px-3 py-2 text-sm text-zinc-500">{cargando ? "Buscando..." : "Sin resultados"}</li>
          )}
          {sugerencias.map((s, indice) => (
            <li
              key={s.clave}
              id={`${idLista}-${indice}`}
              role="option"
              aria-selected={indice === activa}
              // onMouseDown + preventDefault: evita que el input pierda el foco
              // (y cierre la lista) antes de registrar el clic.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => elegir(s)}
              onMouseEnter={() => setActiva(indice)}
              className={`cursor-pointer px-3 py-2 text-sm ${indice === activa ? "bg-sky-50" : ""}`}
            >
              <span className="block font-medium text-zinc-900">{s.texto}</span>
              {s.detalle && <span className="block text-xs text-zinc-500">{s.detalle}</span>}
            </li>
          ))}
          {sugerencias.length === MAXIMO && (
            <li className="border-t border-zinc-100 px-3 py-1.5 text-xs text-zinc-500">
              Se muestran los primeros {MAXIMO}. Escribí más para afinar.
            </li>
          )}
        </ul>
      )}

      {error && <p id={idError} className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
