/**
 * PÁGINA /como-funciona — "Visualizar información docente" (entrega 100%)
 * -----------------------------------------------------------------------------
 * Requisito: "el usuario podrá acceder a una página para aprender cómo
 * utilizar el sistema y cuáles son las ideas detrás del proyecto".
 *
 * Página pública (SIN login) y estática: Server Component sin datos de la API.
 * Tres guías (docentes, instituciones, alumnos y familias) y, al final, las
 * ideas del proyecto. Las anclas (#docentes, #alumnos...) las usa la portada.
 *
 * Para cambiar un texto alcanza con editar las listas de abajo.
 */

import Link from "next/link";
import { Logo } from "@/components/ui/Logo";

export const metadata = {
  title: "Cómo funciona | Mi Agenda Docente",
  description: "Guía de uso de Mi Agenda Docente para docentes, instituciones, alumnos y familias, y las ideas detrás del proyecto.",
};

const GUIAS = [
  {
    ancla: "docentes",
    perfil: "Docentes",
    titulo: "Tu agenda de papel, en un solo lugar",
    intro: "Con una sola cuenta llevás todas tus materias, aunque trabajes en varias escuelas.",
    pasos: [
      ["Creá tu cuenta", "Registrate con tu nombre, email y DNI. Después completá tus datos personales en «Mi cuenta»."],
      ["Sumá tus aulas", "Un aula es el espacio de una materia en un curso. En «Mis aulas», pestaña «Explorar instituciones», filtrá por nivel, buscá tu escuela y pedí la materia que dictás (o anotate a futuro, u ofrecete como suplente). También podés abrir el link que te pasó la institución. La escuela acepta el pedido y la materia aparece en «Mis aulas»."],
      ["Organizá tu semana", "La «Agenda» muestra tus horarios de lunes a domingo junto con exámenes, licencias y tus eventos personales: salidas, turnos médicos o licencias."],
      ["Planificá el año", "En cada materia cargá la fundamentación, los objetivos y los criterios de acreditación, y armá el cronograma de temas, exámenes y trabajos prácticos con cuántas clases dura cada uno."],
      ["Llevá la planilla", "Cargá a tus alumnos, tomá asistencia, registrá notas y hacé anotaciones. Las anotaciones son privadas: solo las ves vos."],
      ["Avisá y pedí licencias", "Publicá avisos con fecha de vigencia en el mural del curso. Si vas a faltar, pedí la licencia en «Mis licencias»: la institución asigna un suplente o suspende la clase."],
      ["Preparate con tiempo", "En «Notificaciones» elegí con cuántos días de anticipación querés que te recordemos los temas y evaluaciones, en la plataforma o por email."],
      ["Usá el asistente de IA", "En «Exámenes y TP» pedí variantes de una consigna o una revisión. La IA solo propone: nada se guarda hasta que vos lo revisás y lo aceptás."],
      ["Descargá tu documentación", "Exportá a PDF la planilla, la planificación, tus exámenes y tus datos personales, listos para imprimir o presentar."],
    ],
  },
  {
    ancla: "instituciones",
    perfil: "Instituciones",
    titulo: "Los cursos de la escuela, ordenados",
    intro: "La cuenta de cada institución la da de alta el administrador de la plataforma: no hace falta registrarse.",
    pasos: [
      ["Completá los datos de la escuela", "En «Mi cuenta» cargá ubicación, contacto, autoridades y una reseña."],
      ["Creá los cursos", "En «Cursos» armá cada curso con su turno, nivel y año lectivo. Al elegir un curso ves su ficha: docentes, horario semanal y alumnos."],
      ["Cargá las materias", "En «Materias» agregá las materias de la escuela, sumá cada una a los cursos donde se dicta y cargá sus horarios."],
      ["Sumá a los docentes", "Desde «Materias» invitá a un docente a una materia o compartile el link de la materia. También podés aceptar o rechazar los pedidos que llegan a «Solicitudes»."],
      ["Planificá el calendario", "En «Calendario» cargá los actos, jornadas y salidas: aparecen en la agenda de los docentes, que planifican a partir de lo que pedís. Ahí también ves los exámenes, entregas y licencias de tus docentes."],
      ["Publicá avisos", "Los avisos de la institución aparecen en el mural de los cursos que elijas, hasta la fecha de vigencia."],
    ],
  },
  {
    ancla: "alumnos",
    perfil: "Alumnos y familias",
    titulo: "El mural del curso, sin registrarse",
    intro: "Para consultar el mural no hace falta cuenta ni contraseña.",
    pasos: [
      ["Buscá tu curso", "Entrá a «Murales» y buscá por nombre del curso, de la escuela o de una materia. También podés escanear el código QR pegado en el aula."],
      ["Mirá las novedades", "Vas a ver los avisos vigentes, los días en que falta un docente y los horarios de cada materia."],
      ["Anticipate a las fechas", "El cronograma muestra los temas, exámenes y entregas de trabajos prácticos de cada materia."],
    ],
  },
];

const IDEAS = [
  ["Nace de una agenda de papel", "El proyecto digitaliza el planificador anual que usan los docentes: horarios, planificación, planillas y avisos, que hoy viven en cuadernos y hojas sueltas."],
  ["Refleja cómo funciona una escuela", "La institución arma sus cursos y materias; el docente pide o recibe la materia y recién entonces trabaja sobre ella. Nadie inventa cursos por su cuenta."],
  ["Una persona, una cuenta", "Un docente que trabaja en varias escuelas entra con un solo usuario y ve todas sus materias juntas."],
  ["Cada dato tiene un responsable", "Las notas, la asistencia y las anotaciones son del docente que las cargó. El mural público nunca muestra notas, asistencia ni datos personales de los alumnos."],
  ["La IA propone, el docente decide", "Todo lo que genera el asistente pasa por la revisión del docente antes de guardarse. A la IA solo se le envía la consigna, nunca datos de alumnos."],
  ["Una misma base para la web y la app", "El sitio y la aplicación móvil usan la misma información, así que lo que cargás en uno lo ves en la otra."],
];

export default function PaginaComoFunciona() {
  return (
    <div className="flex min-h-screen flex-col bg-zinc-50">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <Logo />
          <nav className="flex items-center gap-4 text-sm">
            <Link href="/murales" className="font-medium text-zinc-700 hover:text-sky-700">Murales</Link>
            <Link href="/login" className="rounded-md bg-sky-700 px-3 py-1.5 font-medium text-white hover:bg-sky-800">
              Iniciar sesión
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-12 px-4 py-10">
        <section>
          <h1 className="text-3xl font-semibold tracking-tight text-zinc-900">Cómo funciona Mi Agenda Docente</h1>
          <p className="mt-3 max-w-2xl leading-7 text-zinc-600">
            Una guía corta para cada tipo de usuario y, al final, las ideas con las que se pensó el proyecto.
          </p>
          <nav aria-label="Secciones de la guía" className="mt-5 flex flex-wrap gap-2 text-sm">
            {GUIAS.map((guia) => (
              <a key={guia.ancla} href={`#${guia.ancla}`} className="rounded-full border border-zinc-300 bg-white px-3 py-1.5 font-medium text-zinc-700 hover:border-sky-700 hover:text-sky-700">
                {guia.perfil}
              </a>
            ))}
            <a href="#ideas" className="rounded-full border border-zinc-300 bg-white px-3 py-1.5 font-medium text-zinc-700 hover:border-sky-700 hover:text-sky-700">
              Ideas del proyecto
            </a>
          </nav>
        </section>

        {GUIAS.map((guia) => (
          <section key={guia.ancla} id={guia.ancla} aria-labelledby={`titulo-${guia.ancla}`} className="scroll-mt-6">
            <p className="text-xs font-bold uppercase tracking-widest text-sky-700">{guia.perfil}</p>
            <h2 id={`titulo-${guia.ancla}`} className="mt-1 text-2xl font-semibold text-zinc-900">{guia.titulo}</h2>
            <p className="mt-2 max-w-2xl text-zinc-600">{guia.intro}</p>
            <ol className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {guia.pasos.map(([titulo, texto], indice) => (
                <li key={titulo} className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                  <span className="grid size-7 place-items-center rounded-full bg-sky-700 text-sm font-bold text-white">{indice + 1}</span>
                  <h3 className="mt-3 font-semibold text-zinc-900">{titulo}</h3>
                  <p className="mt-1 text-sm leading-6 text-zinc-600">{texto}</p>
                </li>
              ))}
            </ol>
          </section>
        ))}

        <section id="ideas" aria-labelledby="titulo-ideas" className="scroll-mt-6 rounded-2xl bg-[#202b3c] px-6 py-10 text-white sm:px-10">
          <p className="text-xs font-bold uppercase tracking-widest text-sky-300">El proyecto</p>
          <h2 id="titulo-ideas" className="mt-1 text-2xl font-semibold">Las ideas detrás de Mi Agenda Docente</h2>
          <dl className="mt-6 grid grid-cols-1 gap-x-10 gap-y-6 md:grid-cols-2">
            {IDEAS.map(([titulo, texto]) => (
              <div key={titulo}>
                <dt className="font-semibold text-sky-200">{titulo}</dt>
                <dd className="mt-1 text-sm leading-6 text-sky-100/80">{texto}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-white p-6">
          <p className="font-medium text-zinc-900">¿Listo para empezar?</p>
          <div className="flex flex-wrap gap-3 text-sm">
            <Link href="/registro" className="rounded-md bg-sky-700 px-4 py-2 font-medium text-white hover:bg-sky-800">Crear cuenta de docente</Link>
            <Link href="/murales" className="rounded-md border border-zinc-300 px-4 py-2 font-medium text-zinc-700 hover:border-sky-700 hover:text-sky-700">Buscar un mural</Link>
          </div>
        </section>
      </main>
    </div>
  );
}
