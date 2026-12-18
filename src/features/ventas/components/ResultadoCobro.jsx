import { StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { colors } from "../../../styles/colors";
import { dinero } from "../utils/dinero";

// El servidor intenta enviar el comprobante al correo del cliente al quedar pagada la venta.
const textoComprobante = (venta, correo) => {
  if (!venta?.cliente_id) return "Venta a consumidor final: no se envía comprobante por correo.";
  if (correo?.ok) return `Comprobante enviado a ${correo.correo_destino}.`;
  if (correo?.mensaje) return `Comprobante no enviado: ${correo.mensaje} Puedes reenviarlo desde la web.`;
  return "Venta registrada en tu caja.";
};

/** Confirmación tras un cobro: estado de la venta, formas de pago, cambio y comprobante. */
export default function ResultadoCobro({ venta, pagos = [], metodosTexto, saldoAnterior, nota }) {
  const pagada = String(venta?.estado || "").toUpperCase() === "PAGADA";
  const cobrado = pagos.reduce((suma, p) => suma + Number(p.monto || 0), 0);
  const cambio = pagos.reduce((suma, p) => suma + Number(p.cambio_entregado || 0), 0);

  return <View style={styles.card}>
    <View style={styles.check}><MaterialCommunityIcons name="check" size={30} color={colors.success} /></View>
    <Text style={styles.titulo}>{pagada ? "Venta cobrada" : "Abono registrado"}</Text>
    <Text style={[styles.muted, { textAlign: "center" }]}>{venta?.numero} · {dinero(cobrado)}</Text>
    {metodosTexto ? <Text style={[styles.muted, { textAlign: "center" }]}>{metodosTexto}</Text> : null}
    {cambio > 0 ? <Text style={styles.vuelto}>Cambio a entregar: {dinero(cambio)}</Text> : null}
    {!pagada && saldoAnterior != null ? <Text style={styles.muted}>Queda pendiente {dinero(saldoAnterior - cobrado)}.</Text> : null}
    {nota ? <Text style={[styles.muted, { textAlign: "center" }]}>{nota}</Text>
      : pagada ? <Text style={[styles.muted, { textAlign: "center" }]}>{textoComprobante(venta, venta?.correo_comprobante)}</Text> : null}
  </View>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.white, borderRadius: 18, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 10, alignItems: "center" },
  check: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.successSoft, alignItems: "center", justifyContent: "center" },
  titulo: { fontSize: 17, fontWeight: "900", color: colors.text },
  muted: { color: colors.textSoft, fontSize: 13 },
  vuelto: { color: colors.success, fontWeight: "900", fontSize: 16 },
});
