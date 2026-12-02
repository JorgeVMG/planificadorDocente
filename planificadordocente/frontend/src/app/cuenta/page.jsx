/**
 * PÁGINA /cuenta — "Mi cuenta": todo lo personal en un solo lugar
 * -----------------------------------------------------------------------------
 *   - Datos personales (solo docentes): nombre, apellido, teléfono, domicilio,
 *     título y fecha de nacimiento. DNI y email se ven pero no se editan.
 *     (Antes estaban aparte, en /docente/datos: ese link viejo redirige acá.)
 *   - Datos de la institución (solo instituciones): identificación, ubicación
 *     y contacto, autoridades y reseña (migración 007).
 *   - Contraseña: para los tres tipos de cuenta.
 *
 * Única página privada que NO usa exigirUsuario(): es justamente el lugar al
 * que exigirUsuario manda a quien tiene una contraseña temporal. Si la usara,
 * se redirigiría a sí misma para siempre. Por eso, con contraseña temporal, la
 * contraseña va primero.
 */

import { redirect } from "next/navigation";
import { obtenerUsuario } from "@/lib/sesion";
import { pedirApi } from "@/lib/api";
import { NOMBRE_DEL_PANEL } from "@/lib/menu";
import Alerta from "@/components/ui/Alerta";
import FormularioPassword from "@/components/cuenta/FormularioPassword";
import FormularioPerfil from "@/components/docente/FormularioPerfil";
import FormularioDatosInstitucion from "@/components/institucion/FormularioDatosInstitucion";

export const metadata = {
  title: "Mi cuenta | Mi Agenda Docente",
};

export default async function PaginaCuenta() {
  const usuario = await obtenerUsuario();
  if (!usuario) redirect("/login?siguiente=/cuenta");

  const obligatorio = usuario.debe_cambiar_password === true;
  const esDocente = usuario.tipo === "profesor";
  const esInstitucion = usuario.tipo === "institucion";
  const perfil = esDocente ? await pedirApi("/docente/perfil") : null;
  const institucion = esInstitucion ? await pedirApi("/institucion/perfil") : null;

  const datosInstitucion = esInstitucion && (
    <section id="datos-institucion" aria-labelledby="titulo-institucion" className="scroll-mt-20 rounded-xl bg-white p-6 ring-1 ring-renglon">
      <h2 id="titulo-institucion" className="text-lg font-semibold text-zinc-900">Datos de la institución</h2>
      <p className="mb-5 text-sm text-zinc-500">
        Se muestran en el Inicio del panel. Salvo el nombre, todo es opcional: podés completarlo de a poco.
      </p>
      {institucion.ok ? (
        <FormularioDatosInstitucion perfil={institucion.datos.perfil} />
      ) : (
        <Alerta>{institucion.datos.error ?? "No se pudieron cargar los datos de la institución."}</Alerta>
      )}
    </section>
  );

  const datosPersonales = esDocente && (
    <section id="datos-personales" aria-labelledby="titulo-datos" className="scroll-mt-20 rounded-xl bg-white p-6 ring-1 ring-renglon">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="titulo-datos" className="text-lg font-semibold text-zinc-900">Datos personales</h2>
        {/* <a> y no <Link>: es una descarga (route handler), no una página */}
        {perfil.ok && (
          <a href="/docente/perfil/pdf" className="text-sm text-sky-700 underline underline-offset-4 hover:text-sky-900">
            Descargar declaración jurada
          </a>
        )}
      </div>
      <p className="mb-4 text-sm text-zinc-500">Completá estos datos para generar tu declaración jurada. Las escuelas, cursos y horarios se toman de tus aulas.</p>
      {perfil.ok ? (
        <FormularioPerfil perfil={perfil.datos.perfil} />
      ) : (
        <Alerta>{perfil.datos.error ?? "No se pudieron cargar tus datos."}</Alerta>
      )}
    </section>
  );

  const contrasena = (
    <section id="contrasena" aria-labelledby="titulo-contrasena" className="scroll-mt-20 rounded-xl bg-white p-6 ring-1 ring-renglon">
      <h2 id="titulo-contrasena" className="text-lg font-semibold text-zinc-900">Contraseña</h2>
      <p className="mb-4 text-sm text-zinc-500">Entrás con {usuario.email}.</p>
      <FormularioPassword obligatorio={obligatorio} />
    </section>
  );

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <header>
        <h1 className="text-2xl font-semibold text-zinc-900">Mi cuenta</h1>
        <p className="text-sm text-zinc-500">
          {usuario.email} · Panel {NOMBRE_DEL_PANEL[usuario.tipo].toLowerCase()}
        </p>
      </header>

      {obligatorio && (
        <Alerta tipo="info">
          Estás usando la contraseña que te dio el administrador de la plataforma. Antes de seguir,
          elegí una propia: solo vos la vas a conocer.
        </Alerta>
      )}

      {obligatorio ? (
        <>
          {contrasena}
          {datosPersonales}
          {datosInstitucion}
        </>
      ) : (
        <>
          {datosPersonales}
          {datosInstitucion}
          {contrasena}
        </>
      )}
    </main>
  );
}
