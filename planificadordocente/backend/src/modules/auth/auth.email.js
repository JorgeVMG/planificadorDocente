
import {
    enviarCorreo,
    correoDisponible,
    escaparHtml,
} from "../../utils/correo.js";

/**
 * Envía un correo de bienvenida después del registro.
 */
export async function enviarCorreoBienvenida({ nombre, apellido, email }) {
    if (!correoDisponible()) {
        return {
            enviado: false,
            motivo: "SMTP no está configurado",
        };
    }

    const nombreCompleto = `${nombre} ${apellido}`.trim();

    const nombreSeguro = escaparHtml(nombreCompleto);
    const emailSeguro = escaparHtml(email);

    const asunto = "¡Tu cuenta de Mi Agenda Docente fue creada!";

    const texto = `
Hola ${nombreCompleto},

Tu cuenta de Mi Agenda Docente fue creada correctamente.

Ya podés ingresar a la plataforma utilizando tu correo electrónico:
${email}

¡Te damos la bienvenida!

Mi Agenda Docente
`;

    const html = `
    <div style="
      max-width: 600px;
      margin: 0 auto;
      padding: 30px;
      font-family: Arial, sans-serif;
      color: #27272a;
    ">
      <h1 style="color: #0284c7;">
        ¡Bienvenido a Mi Agenda Docente!
      </h1>

      <p>Hola <strong>${nombreSeguro}</strong>,</p>

      <p>
        Tu cuenta fue creada correctamente.
        Ya podés comenzar a utilizar Mi Agenda Docente.
      </p>

      <div style="
        background: #f4f4f5;
        padding: 15px;
        border-radius: 8px;
        margin: 20px 0;
      ">
        <p style="margin: 0;">
          <strong>Correo registrado:</strong> ${emailSeguro}
        </p>
      </div>

      <p>
        ¡Gracias por formar parte de nuestra plataforma!
      </p>

      <hr style="border: 0; border-top: 1px solid #e4e4e7;">

      <p style="color: #71717a; font-size: 12px;">
        Mi Agenda Docente
      </p>
    </div>
  `;

    return enviarCorreo({
        para: email,
        asunto,
        texto,
        html,
    });
}
