import { memo } from "react";
import Svg, { Circle, Path, Rect } from "react-native-svg";

/**
 * ICONOS
 * -----------------------------------------------------------------------------
 * Set mínimo dibujado con SVG en vez de una fuente de íconos (Ionicons,
 * MaterialIcons...). Motivo concreto: una fuente de íconos son varios cientos
 * de KB en el bundle para usar ocho íconos, y además trae estilos propios que
 * después hay que overridear. Estos 8 pesan cero y se ven idénticos en iOS,
 * Android y web, que es donde una fuente se empieza a ver dispareja.
 *
 * Todos son decorativos: se dibujan con `accessible={false}` para que el lector
 * de pantalla salte al texto de al lado. Si un ícono fuera la única
 * información, habría que darle etiqueta.
 *
 * Cada uno es un `memo` con nombre propio. `memo` sobre una flecha anónima
 * dispara la regla react/display-name, y sin nombre React no puede nombrar el
 * componente en el warning de "cada hijo en una lista debería tener key" ni en
 * las herramientas de desarrollo.
 */

function Base({ tamano = 20, color = "#000", children, ...resto }) {
  return (
    <Svg
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessible={false}
      importantForAccessibility="no"
      {...resto}
    >
      {children}
    </Svg>
  );
}

export const IconoCorreo = memo(function IconoCorreo(p) {
  return (
    <Base {...p}>
      <Rect x={2.5} y={4.5} width={19} height={15} rx={2.5} />
      <Path d="M3 6.5l9 6 9-6" />
    </Base>
  );
});

export const IconoCandado = memo(function IconoCandado(p) {
  return (
    <Base {...p}>
      <Rect x={4.5} y={10} width={15} height={10.5} rx={2.5} />
      <Path d="M8 10V7a4 4 0 018 0v3" />
    </Base>
  );
});

export const IconoAlerta = memo(function IconoAlerta(p) {
  return (
    <Base {...p}>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M12 7.5v5.5M12 16.2v.6" />
    </Base>
  );
});

export const IconoInfo = memo(function IconoInfo(p) {
  return (
    <Base {...p}>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M12 11v5.5M12 7.6v.6" />
    </Base>
  );
});

export const IconoCheck = memo(function IconoCheck(p) {
  return (
    <Base {...p}>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M8 12.3l2.7 2.7L16 9.7" />
    </Base>
  );
});

export const IconoSalir = memo(function IconoSalir(p) {
  return (
    <Base {...p}>
      <Path d="M15 4.5h3.5a2 2 0 012 2v11a2 2 0 01-2 2H15" />
      <Path d="M10 16l-4-4 4-4M6.5 12H16" />
    </Base>
  );
});

export const IconoCalendario = memo(function IconoCalendario(p) {
  return (
    <Base {...p}>
      <Rect x={3.5} y={5} width={17} height={15.5} rx={2.5} />
      <Path d="M3.5 9.5h17M8 3v4M16 3v4" />
    </Base>
  );
});

export const IconoReloj = memo(function IconoReloj(p) {
  return (
    <Base {...p}>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M12 7v5.3l3.2 2" />
    </Base>
  );
});

export const IconoEscuela = memo(function IconoEscuela(p) {
  return (
    <Base {...p}>
      <Path d="M12 3.5L21.5 8 12 12.5 2.5 8 12 3.5z" />
      <Path d="M6 10.2v5.3c0 1.8 2.7 3 6 3s6-1.2 6-3v-5.3M21.5 8v5.5" />
    </Base>
  );
});
