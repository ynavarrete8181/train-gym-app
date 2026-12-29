import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "react-native-paper";
import Svg, { Circle, Line, Polyline, Text as SvgText } from "react-native-svg";
import { colors } from "../../../styles/colors";
import { fechaCorta } from "../../../utils/fechas";
import { kilos, TIPOS_RM_CORTOS } from "../utils/rm";
import { planificacionStyles } from "./planificacionStyles";

const ALTO = 150;
const MARGEN = { izq: 32, der: 60, arriba: 14, abajo: 24 };
const dia = (fecha) => new Date(`${String(fecha).slice(0, 10)}T12:00:00Z`).getTime();

/** Tres marcas redondas que cubren todos los valores (misma regla que la web). */
function marcasEje(valores) {
  const minimo = Math.min(...valores);
  const maximo = Math.max(...valores);
  const paso = [2.5, 5, 10, 20, 25, 50, 100, 200, 500].find((p) => Math.ceil(maximo / p) - Math.floor(minimo / p) <= 3) || 500;
  const desde = Math.floor(minimo / paso) * paso;
  const hasta = Math.max(Math.ceil(maximo / paso) * paso, desde + paso);
  return Array.from({ length: Math.round((hasta - desde) / paso) + 1 }, (_, i) => desde + i * paso);
}

/** Evolución del RM de un ejercicio. Punto hueco: a ojo; lleno: prueba. Tocar muestra el detalle. */
export default function LineaRm({ nombre, puntos }) {
  const [ancho, setAncho] = useState(0);
  const [activo, setActivo] = useState(null);
  const ejes = marcasEje(puntos.map((p) => p.rm));
  const inicio = dia(puntos[0].fecha);
  const tramo = dia(puntos.at(-1).fecha) - inicio;
  const y = (rm) => ALTO - MARGEN.abajo - ((rm - ejes[0]) / (ejes.at(-1) - ejes[0])) * (ALTO - MARGEN.arriba - MARGEN.abajo);
  // Si todo se tomó el mismo día, se reparten en orden.
  const x = (p, i) => MARGEN.izq + (tramo ? (dia(p.fecha) - inicio) / tramo : i / (puntos.length - 1)) * (ancho - MARGEN.izq - MARGEN.der);
  const coords = puntos.map((p, i) => ({ ...p, x: x(p, i), y: y(p.rm) }));
  const ultimo = coords.at(-1);
  const elegido = coords[activo ?? coords.length - 1];
  const tocar = (evento) => {
    const px = evento.nativeEvent.locationX;
    setActivo(coords.reduce((mejor, c, i) => (Math.abs(c.x - px) < Math.abs(coords[mejor].x - px) ? i : mejor), 0));
  };

  return <View onLayout={(e) => setAncho(e.nativeEvent.layout.width)}>
    {ancho ? <Pressable onPress={tocar} accessibilityRole="image" accessibilityLabel={`RM de ${nombre}: ${puntos.map((p) => `${fechaCorta(p.fecha)}, ${kilos(p.rm)}`).join("; ")}`}>
      <Svg width={ancho} height={ALTO} pointerEvents="none">
        {ejes.map((valor) => <Line key={valor} x1={MARGEN.izq} x2={ancho - MARGEN.der + 8} y1={y(valor)} y2={y(valor)} stroke="#E2E8F0" strokeWidth={1} />)}
        {ejes.map((valor) => <SvgText key={`t${valor}`} x={MARGEN.izq - 6} y={y(valor) + 4} fontSize={10.5} fill={colors.muted} textAnchor="end">{String(valor).replace(".", ",")}</SvgText>)}
        {activo == null ? null : <Line x1={elegido.x} x2={elegido.x} y1={MARGEN.arriba} y2={ALTO - MARGEN.abajo} stroke="#CBD5E1" strokeWidth={1} />}
        <Polyline points={coords.map((c) => `${c.x},${c.y}`).join(" ")} fill="none" stroke={colors.primaryStrong} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {coords.map((c, i) => <Circle key={i} cx={c.x} cy={c.y} r={4.5} fill={c.tipo === "INICIAL" ? colors.white : colors.primaryStrong} stroke={c.tipo === "INICIAL" ? colors.primaryStrong : colors.white} strokeWidth={2} />)}
        <SvgText x={ultimo.x + 9} y={ultimo.y + 4} fontSize={12} fontWeight="700" fill={colors.text}>{kilos(ultimo.rm)}</SvgText>
        <SvgText x={MARGEN.izq} y={ALTO - 6} fontSize={10.5} fill={colors.muted}>{fechaCorta(puntos[0].fecha)}</SvgText>
        {tramo ? <SvgText x={ancho - MARGEN.der + 8} y={ALTO - 6} fontSize={10.5} fill={colors.muted} textAnchor="end">{fechaCorta(ultimo.fecha)}</SvgText> : null}
      </Svg>
    </Pressable> : null}
    <Text style={planificacionStyles.meta}>{fechaCorta(elegido.fecha)} · {kilos(elegido.rm)} · {TIPOS_RM_CORTOS[elegido.tipo] || elegido.tipo}{elegido.tipo === "ESTIMADO" ? ` (${kilos(elegido.peso)} × ${elegido.repeticiones})` : ""}</Text>
  </View>;
}
