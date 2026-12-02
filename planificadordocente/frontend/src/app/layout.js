import { Lexend } from "next/font/google";
import "./globals.css";

// Lexend: diseñada a partir de investigación sobre fluidez lectora y muy usada
// en educación. Una sola familia para todo el sitio; next/font la descarga en
// el build y la sirve desde el propio sitio (sin pedidos a Google en cada
// visita). (Se probó Atkinson Hyperlegible Next, pero su cero cruzado —"2Ø26",
// "Ø8:ØØ"— distraía en una agenda llena de fechas y horarios.)
const lexend = Lexend({
  variable: "--font-texto",
  subsets: ["latin"],
  display: "swap",
});

export const metadata = {
  title: "Mi Agenda — Planificador Docente",
  description: "Asistencia, calificaciones y planificación para docentes de Neuquén.",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="es"
      className={`${lexend.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
