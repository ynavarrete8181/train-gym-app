import { StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { colors } from "../../../styles/colors";
import { dinero } from "../utils/dinero";
import { METODOS_PAGO, redondear } from "./FormularioPago";

// El servidor intenta enviar el comprobante al correo del cliente al quedar pagada la venta.
const textoComprobante = (venta, correo) => {
  if (!venta?.cliente_id) return "Venta a consumidor final: no se envía comprobante por correo.";
  if (correo?.ok) return `Comprobante enviado a ${correo.correo_destino}.`;
  if (correo?.mensaje) return `Comprobante no enviado: ${correo.mensaje} Puedes reenviarlo desde la web.`;
  return "Venta registrada en tu caja.";
};

/** Confirmación tras un cobro: estado de la venta, vuelto y envío del comprobante. */
export default function ResultadoCobro({ venta, pago, saldoAnterior }) {
  const pagada = String(venta?.estado || "").toUpperCase() === "PAGADA";
  const correo = venta?.correo_comprobante;
  const vuelto = pago?.efectivo_recibido ? redondear(pago.efectivo_recibido - pago.monto) : 0;
  const metodo = METODOS_PAGO.find((m) => m.value === pago?.metodo_pago)?.label.toLowerCase();

  return <View style={styles.card}>
    <View style={styles.check}><MaterialCommunityIcons name="check" size={30} color={colors.success} /></View>
    <Text style={styles.titulo}>{pagada ? "Venta cobrada" : "Abono registrado"}</Text>
    <Text style={styles.muted}>{venta?.numero} · {dinero(pago?.monto)} en {metodo}</Text>
    {vuelto > 0 ? <Text style={styles.vuelto}>Vuelto: {dinero(vuelto)}</Text> : null}
    {!pagada && saldoAnterior != null ? <Text style={styles.muted}>Queda pendiente {dinero(saldoAnterior - pago.monto)}.</Text> : null}
    {pagada ? <Text style={[styles.muted, { textAlign: "center" }]}>{textoComprobante(venta, correo)}</Text> : null}
  </View>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.white, borderRadius: 18, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 10, alignItems: "center" },
  check: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.successSoft, alignItems: "center", justifyContent: "center" },
  titulo: { fontSize: 17, fontWeight: "900", color: colors.text },
  muted: { color: colors.textSoft, fontSize: 13 },
  vuelto: { color: colors.success, fontWeight: "900", fontSize: 16 },
});
