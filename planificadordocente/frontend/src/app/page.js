
import Link from "next/link";
import Image from "next/image";
import { obtenerUsuario } from "@/lib/sesion";
import { PANEL_POR_TIPO } from "@/lib/rutas";
import { redirect } from "next/navigation";
import { Logo } from "@/components/ui/Logo";
import GitHubIntegrantes from "@/components/ui/GitHubItegrantes";


// Guías de la portada. `video` es la dirección "embed" de YouTube
// (https://www.youtube.com/embed/CODIGO). Mientras sea null se muestran los
// pasos escritos: así la portada nunca queda con un reproductor roto.
const tutoriales = [
  {
    titulo: "Guía para docentes",
    descripcion:
      "Aprendé a gestionar tus aulas, organizar horarios, registrar asistencias y administrar las actividades desde MiAgenda.",
    perfil: "DOCENTES",
    video: null,
    icono: "📚",
    ancla: "docentes",
    pasos: [
      "Registrate con tu email y tu DNI.",
      "Pedí tus materias desde «Mis aulas» (Explorar instituciones) o con el link de la escuela.",
      "Cargá la planificación, tus alumnos, la asistencia y las notas.",
      "Publicá avisos y compartí el mural del curso con el código QR.",
    ],
  },
  {
    titulo: "Guía para alumnos",
    descripcion:
      "Descubrí cómo consultar el mural del curso, revisar avisos, actividades y mantenerte informado sobre las novedades.",
    perfil: "ALUMNOS Y FAMILIAS",
    video: null,
    icono: "🎓",
    ancla: "alumnos",
    pasos: [
      "Entrá a «Murales»: no hace falta registrarse.",
      "Buscá tu curso por nombre, escuela o materia (o escaneá el QR del aula).",
      "Mirá los avisos, las ausencias del docente y las fechas de exámenes y entregas.",
    ],
  },
];

export default async function Home() {
  const usuario = await obtenerUsuario();

  if (usuario) {
    redirect(PANEL_POR_TIPO[usuario.tipo]);
  }

  return (
    <main className="min-h-screen overflow-hidden bg-[#f8fafc] font-sans text-[#202b3c]">

      {/* ENCABEZADO */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#202b3c] shadow-md">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-5 px-5 py-4 sm:px-8">

            <Logo sobreOscuro />

          <nav className="flex items-center gap-3 sm:gap-7">
            <Link
              href="/murales"
              className="text-sm font-medium text-sky-100/85 transition-colors hover:text-white"
            >
              Murales
            </Link>

            <Link
              href="/como-funciona"
              className="hidden text-sm font-medium text-sky-100/85 transition-colors hover:text-white sm:inline"
            >
              Cómo funciona
            </Link>

            <Link
              href="/registro"
              className="hidden text-sm font-medium text-sky-100/85 transition-colors hover:text-white sm:inline"
            >
              Registrarse
            </Link>

            <Link
              href="/login"
              className="rounded-lg bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-sky-600"
            >
              Iniciar sesión
            </Link>
          </nav>
        </div>
      </header>

      {/* PRESENTACIÓN */}
      <section className="relative isolate overflow-hidden bg-[#202b3c] text-white">
        <div className="absolute -right-32 -top-32 -z-10 size-[450px] rounded-full bg-sky-700/20 blur-3xl" />
        <div className="absolute -bottom-40 -left-20 -z-10 size-[350px] rounded-full bg-indigo-500/10 blur-3xl" />

        <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-12 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:py-24">

          <div className="max-w-xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-sky-300/20 bg-sky-700/20 px-4 py-2 text-[11px] font-bold tracking-[1.8px] text-sky-200">
              ORGANIZACIÓN Y PLANIFICACIÓN DOCENTE
            </span>

            <h1 className="mt-7 text-4xl font-bold leading-[1.12] tracking-tight sm:text-5xl lg:text-[58px]">
              Organizá tus clases.
              <span className="mt-2 block text-sky-400">
                Simplificá tu día.
              </span>
            </h1>

            <p className="mt-6 max-w-lg text-base leading-8 text-sky-100/75 sm:text-lg">
              MiAgenda es una aplicación pensada para facilitar la
              organización de las actividades docentes. Reuní tus horarios,
              cursos, asistencias y calificaciones en un solo lugar.
            </p>

            <div className="mt-9 flex flex-wrap gap-3">
              <Link
                href="/login"
                className="rounded-lg bg-sky-700 px-6 py-3 font-semibold text-white shadow-lg shadow-sky-950/20 transition-all hover:-translate-y-0.5 hover:bg-sky-600"
              >
                Comenzar ahora →
              </Link>

              <Link
                href="/murales"
                className="rounded-lg border border-sky-200/30 bg-white/5 px-6 py-3 font-semibold text-sky-100 transition-colors hover:bg-white/10"
              >
                Explorar murales
              </Link>
            </div>

            <div className="mt-10 flex flex-wrap gap-x-7 gap-y-3 text-sm text-sky-100/65">
              <span>✓ Organización docente</span>
              <span>✓ Información centralizada</span>
              <span>✓ Acceso a murales</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[520px]">
            <div className="absolute -inset-5 -z-10 rounded-[35px] bg-sky-500/10 blur-2xl" />

            <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/10 p-3 shadow-2xl backdrop-blur-sm">
              <Image
                src="/agenda.png"
                alt="Ilustración de organización docente"
                width={600}
                height={450}
                priority
                className="h-auto w-full rounded-xl object-cover"
              />
            </div>

            <div className="absolute -bottom-5 -left-5 rounded-xl border border-slate-100 bg-white px-5 py-4 shadow-xl sm:-left-9">
              <p className="text-xs font-semibold tracking-wide text-slate-500">
                TU ORGANIZACIÓN
              </p>
              <p className="mt-1 font-bold text-[#202b3c]">
                Todo en un mismo lugar.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* TUTORIALES */}
      <section className="mx-auto max-w-[1200px] px-5 py-20 sm:px-8">

        <div className="mx-auto mb-12 max-w-2xl text-center">
          <span className="text-xs font-bold tracking-[2px] text-sky-700">
            APRENDE A UTILIZAR MIAGENDA
          </span>

          <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#202b3c] sm:text-4xl">
            Conocé cómo funciona
          </h2>

          <p className="mt-4 leading-7 text-slate-500">
            Preparamos guías para que puedas aprovechar las herramientas
            de MiAgenda desde el primer momento.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">

          {tutoriales.map((tutorial) => (
            <article
              key={tutorial.perfil}
              className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"
            >
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-6 py-5">
                <div>
                  <span className="text-[10px] font-bold tracking-[1.5px] text-sky-700">
                    {tutorial.perfil}
                  </span>

                  <h3 className="mt-1 text-xl font-bold text-[#202b3c]">
                    {tutorial.titulo}
                  </h3>
                </div>

                <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-sky-50 text-2xl">
                  {tutorial.icono}
                </span>
              </div>

              {tutorial.video ? (
                <div className="bg-[#202b3c] p-3">
                  <div className="aspect-video overflow-hidden rounded-lg bg-slate-900">
                    <iframe
                      src={tutorial.video}
                      title={tutorial.titulo}
                      className="h-full w-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                      loading="lazy"
                    />
                  </div>
                </div>
              ) : (
                <ol className="flex flex-col gap-3 bg-[#202b3c] px-6 py-6 text-sm leading-6 text-sky-100/85">
                  {tutorial.pasos.map((paso, indice) => (
                    <li key={paso} className="flex gap-3">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-sky-700 text-xs font-bold text-white">
                        {indice + 1}
                      </span>
                      <span>{paso}</span>
                    </li>
                  ))}
                </ol>
              )}

              <div className="p-6">
                <p className="text-sm leading-7 text-slate-500">
                  {tutorial.descripcion}
                </p>
                <Link
                  href={`/como-funciona#${tutorial.ancla}`}
                  className="mt-4 inline-block text-sm font-semibold text-sky-700 hover:text-sky-900"
                >
                  Ver la guía completa →
                </Link>
              </div>
            </article>
          ))}

        </div>
      </section>

      {/* LLAMADO A LA ACCIÓN */}
      <section className="px-5 pb-20 sm:px-8">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center rounded-2xl bg-[#202b3c] px-6 py-14 text-center text-white shadow-lg sm:px-12">
          <span className="text-xs font-bold tracking-[2px] text-sky-300">
            MIAGENDA DOCENTE
          </span>

          <h2 className="mt-4 text-3xl font-bold sm:text-4xl">
            Tu organización empieza acá.
          </h2>

          <p className="mt-4 max-w-xl leading-7 text-sky-100/70">
            Accedé a tu espacio de trabajo y comenzá a gestionar tus
            actividades docentes de manera organizada.
          </p>

          <Link
            href="/login"
            className="mt-8 rounded-lg bg-sky-700 px-7 py-3 font-semibold text-white transition-colors hover:bg-sky-600"
          >
            Ingresar a MiAgenda
          </Link>
        </div>
      </section>

      {/* PIE DE PÁGINA */}
      <footer className="border-t border-slate-200 bg-[#202b3c] text-white">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-6 px-5 py-8 sm:px-8 md:flex-row">

          <div className="text-center md:text-left">
            <p className="font-bold">Mi Agenda Docente</p>
            <p className="mt-1 text-xs text-sky-100/60">
              Organización y planificación en un solo lugar.
            </p>
          </div>

          <GitHubIntegrantes />

          <p className="text-xs text-sky-100/50">
            © {new Date().getFullYear()} MiAgenda. Todos los derechos reservados.
          </p>
        </div>
      </footer>
    </main>
  );
}
