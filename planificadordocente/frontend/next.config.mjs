/** @type {import('next').NextConfig} */
const nextConfig = {
  // El indicador de Next en modo desarrollo ("N") va abajo a la derecha:
  // abajo a la izquierda tapaba la cuenta del usuario en el menú lateral.
  devIndicators: { position: "bottom-right" },

  // "Mis horarios" pasó a llamarse "Agenda": los links viejos (favoritos,
  // correos de recordatorio) siguen funcionando. permanent: false = 307, así el
  // navegador no lo guarda para siempre por si la ruta vuelve a cambiar.
  async redirects() {
    return [
      { source: "/docente/horarios", destination: "/docente/agenda", permanent: false },
      // "Mis datos" se unificó con la contraseña en "Mi cuenta".
      { source: "/docente/datos", destination: "/cuenta#datos-personales", permanent: false },
    ];
  },
};

export default nextConfig;
