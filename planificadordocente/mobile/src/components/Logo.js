import { memo } from "react";
import Svg, { Rect, Line } from "react-native-svg";

import { GRILLA, MARCA } from "../lib/marca.mjs";

/**
 * LOGO DE LA APP
 * -----------------------------------------------------------------------------
 * Dibuja la marca definida en `lib/marca.js` como SVG, así que escala a
 * cualquier tamaño sin perder nitidez y se ve igual en iOS, Android y web.
 *
 *   <Logo />              48px, el tamaño por defecto
 *   <Logo tamano={24} />  en un encabezado
 *   <Logo variante="monocromo" />  un solo color, para fondos oscuros
 *   <Logo color="#075985" />  trazo azul para superficies claras
 */
function Logo({ tamano = 48, variante = "primario", color: colorTrazo, estilo, ...resto }) {
  const { formas } = MARCA[variante] ?? MARCA.primario;

  return (
    <Svg
      width={tamano}
      height={tamano}
      viewBox={`0 0 ${GRILLA} ${GRILLA}`}
      fill="none"
      style={estilo}
      {...resto}
    >
      {formas.map((forma, i) =>
        forma.tipo === "rect" ? (
          <Rect
            key={i}
            x={forma.x}
            y={forma.y}
            width={forma.ancho}
            height={forma.alto}
            rx={forma.radio}
            fill={forma.relleno ?? "none"}
            stroke={colorTrazo ?? forma.trazo}
            strokeWidth={forma.grosor}
          />
        ) : (
          <Line
            key={i}
            x1={forma.x1}
            y1={forma.y1}
            x2={forma.x2}
            y2={forma.y2}
            stroke={colorTrazo ?? forma.trazo}
            strokeWidth={forma.grosor}
            // Sin tapas redondeadas el check se ve cortado al ángulo, y justo
            // en el vértice, que es la parte que primero se pixeliza a 24px.
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ),
      )}
    </Svg>
  );
}

export default memo(Logo);
