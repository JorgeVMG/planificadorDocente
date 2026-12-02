
"use client";

import { useEffect, useState } from "react";

const integrantes = [
  {
    nombre: "Palacios Murias J.M.",
    iniciales: "KT",
    url: "https://github.com/kottypalacios",
  },
  {
    nombre: "Tolosa Julian",
    iniciales: "TJ",
    url: "https://github.com/Cocacota",
  },
  {
    nombre: "González J.V.M.",
    iniciales: "GJ",
    url: "https://github.com/JorgeVMG",
  },
];

export default function GitHubIntegrantes() {
  const [abierto, setAbierto] = useState(false);

  useEffect(() => {
    if (!abierto) return;

    const cerrarConEscape = (e) => {
      if (e.key === "Escape") setAbierto(false);
    };

    document.addEventListener("keydown", cerrarConEscape);

    return () =>
      document.removeEventListener("keydown", cerrarConEscape);
  }, [abierto]);

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="flex items-center gap-2 rounded-lg border border-sky-200/20 px-4 py-2.5 text-sm font-medium text-sky-100 transition-colors hover:border-sky-300/40 hover:bg-white/10 hover:text-white"
        aria-haspopup="dialog"
        aria-expanded={abierto}
      >
        <svg
          viewBox="0 0 24 24"
          className="size-5 fill-current"
          aria-hidden="true"
        >
          <path d="M12 .9a11.1 11.1 0 0 0-3.51 21.63c.55.1.76-.24.76-.53v-2.08c-3.1.67-3.76-1.32-3.76-1.32-.5-1.28-1.24-1.62-1.24-1.62-1.02-.7.08-.69.08-.69 1.13.08 1.73 1.16 1.73 1.16 1 .1.76 2.03 3.4 1.47.1-.72.4-1.2.72-1.48-2.48-.28-5.08-1.24-5.08-5.52 0-1.22.44-2.22 1.16-3-.12-.28-.5-1.42.11-2.96 0 0 .95-.3 3.05 1.14a10.6 10.6 0 0 1 5.56 0c2.1-1.44 3.04-1.14 3.04-1.14.61 1.54.23 2.68.12 2.96.72.78 1.15 1.78 1.15 3 0 4.3-2.6 5.23-5.1 5.5.4.35.76 1.02.76 2.06V22c0 .29.2.63.77.52A11.1 11.1 0 0 0 12 .9Z" />
        </svg>

        Nuestro equipo
      </button>

      {abierto && (
        <div
          className="fixed inset-0 z-100 flex items-center justify-center bg-[#202b3c]/70 px-4 py-6 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setAbierto(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-github"
            className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 text-[#202b3c] shadow-2xl sm:p-9"
          >
            <button
              type="button"
              onClick={() => setAbierto(false)}
              aria-label="Cerrar ventana"
              className="absolute right-4 top-4 grid size-9 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            >
              ✕
            </button>

            <div className="text-center">
              <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-[#202b3c] text-white">
                <svg
                  viewBox="0 0 24 24"
                  className="size-8 fill-current"
                  aria-hidden="true"
                >
                  <path d="M12 .9a11.1 11.1 0 0 0-3.51 21.63c.55.1.76-.24.76-.53v-2.08c-3.1.67-3.76-1.32-3.76-1.32-.5-1.28-1.24-1.62-1.24-1.62-1.02-.7.08-.69.08-.69 1.13.08 1.73 1.16 1.73 1.16 1 .1.76 2.03 3.4 1.47.1-.72.4-1.2.72-1.48-2.48-.28-5.08-1.24-5.08-5.52 0-1.22.44-2.22 1.16-3-.12-.28-.5-1.42.11-2.96 0 0 .95-.3 3.05 1.14a10.6 10.6 0 0 1 5.56 0c2.1-1.44 3.04-1.14 3.04-1.14.61 1.54.23 2.68.12 2.96.72.78 1.15 1.78 1.15 3 0 4.3-2.6 5.23-5.1 5.5.4.35.76 1.02.76 2.06V22c0 .29.2.63.77.52A11.1 11.1 0 0 0 12 .9Z" />
                </svg>
              </div>

              <h2
                id="titulo-github"
                className="mt-5 text-2xl font-bold"
              >
                Nuestro equipo
              </h2>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                Conocé a quienes formaron parte del desarrollo de MiAgenda.
              </p>
            </div>

            <div className="mt-8 flex justify-center gap-5 sm:gap-8">
              {integrantes.map((integrante, index) => (
                <a
                  key={integrante.nombre}
                  href={integrante.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`GitHub de ${integrante.nombre}`}
                  className="group flex flex-col items-center gap-3"
                >
                  <span
                    className={`grid size-16 place-items-center rounded-full border-4 border-slate-100 text-lg font-bold text-white shadow-md transition-all duration-200 group-hover:-translate-y-1 group-hover:scale-110 group-hover:border-sky-200 ${
                      index === 1
                        ? "bg-sky-700"
                        : index === 2
                          ? "bg-indigo-700"
                          : "bg-[#202b3c]"
                    }`}
                  >
                    {integrante.iniciales}
                  </span>

                  <span className="text-xs font-semibold text-slate-600 transition-colors group-hover:text-sky-700">
                    {integrante.nombre}
                  </span>
                </a>
              ))}
            </div>

            <div className="mt-8 border-t border-slate-100 pt-5 text-center">
              <p className="text-xs text-slate-400">
                MiAgenda · Proyecto de desarrollo colaborativo
              </p>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
