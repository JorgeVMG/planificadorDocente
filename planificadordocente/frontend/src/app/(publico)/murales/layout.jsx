/**
 * LAYOUT DE LOS MURALES PÚBLICOS (/murales y /murales/[codigo])
 * -----------------------------------------------------------------------------
 * Páginas SIN login: las abren alumnos y familias. Encabezado simple con el
 * logo, la búsqueda y el acceso para docentes. No lleva <html> ni <body>: eso
 * vive solo en el layout raíz.
 */

import Link from "next/link";
import { Logo } from "@/components/ui/Logo";

export default function LayoutMurales({ children }) {
  return (
    <div className="flex min-h-screen flex-col bg-zinc-50">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <Logo />
          <nav className="flex items-center gap-4 text-sm">
            <Link href="/murales" className="font-medium text-zinc-700 hover:text-sky-700">Buscar un curso</Link>
            <Link href="/login" className="rounded-md bg-sky-700 px-3 py-1.5 font-medium text-white hover:bg-sky-800">
              Soy docente
            </Link>
          </nav>
        </div>
      </header>
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}
