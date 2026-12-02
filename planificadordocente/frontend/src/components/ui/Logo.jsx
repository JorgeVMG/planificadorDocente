import Link from "next/link";

/**
 * LOGO DE MIAGENDA (link al inicio)
 *   sobreOscuro  true cuando va sobre un fondo oscuro (encabezado de la
 *                portada): el texto sale blanco. Por defecto sale en tinta,
 *                para fondos claros (murales, guía de uso).
 */
export const Logo = ({ sobreOscuro = false }) => {
    return (
        <Link href="/" className="inline-flex items-center text-[19px] font-extrabold tracking-[-0.7px] no-underline sm:text-[22px]">
            <span className="mr-2 grid h-[38px] w-9 place-items-center rounded-xl bg-sky-700 text-[21px] font-extrabold text-white">
              M
            </span>
            <span className={sobreOscuro ? "text-white" : "text-[#202b3c]"}>MiAgenda</span>
        </Link>
    );
};
