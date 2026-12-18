import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import AppButton from "../../../components/common/AppButton";
import AppInput from "../../../components/common/AppInput";
import AppSegmentedSelector from "../../../components/common/AppSegmentedSelector";
import { colors } from "../../../styles/colors";
import { aNumero, dinero } from "../utils/dinero";

export const METODOS_PAGO = [
  { value: "EFECTIVO", label: "Efectivo" },
  { value: "TRANSFERENCIA", label: "Transferencia" },
  { value: "TARJETA", label: "Tarjeta" },
];
export const redondear = (n) => Math.round(n * 100) / 100;

/**
 * Método de pago, monto y efectivo recibido con vuelto. Arma el pago en el formato
 * del POS ({ metodo_pago, monto, efectivo_recibido | referencia }); el servidor
 * vuelve a validar todo. Con permitirAbono el monto se puede bajar (abono parcial).
 */
export default function FormularioPago({ total, permitirAbono = false, enviando, error, onCobrar }) {
  const [metodo, setMetodo] = useState("EFECTIVO");
  const [monto, setMonto] = useState(Number(total || 0).toFixed(2));
  const [recibido, setRecibido] = useState("");
  const [referencia, setReferencia] = useState("");
  const [errorLocal, setErrorLocal] = useState("");

  const importe = permitirAbono ? aNumero(monto) : Number(total || 0);
  const entregado = aNumero(recibido);
  const vuelto = metodo === "EFECTIVO" && Number.isFinite(entregado) && Number.isFinite(importe) ? redondear(entregado - importe) : null;

  const cobrar = () => {
    setErrorLocal("");
    if (!Number.isFinite(importe) || importe <= 0) return setErrorLocal("Escribe el monto a cobrar.");
    if (importe > Number(total) + 0.001) return setErrorLocal(`El monto no puede superar ${dinero(total)}.`);
    const pago = { metodo_pago: metodo, monto: redondear(importe) };
    if (metodo === "EFECTIVO") {
      const efectivo = Number.isFinite(entregado) ? entregado : importe;
      if (efectivo < importe) return setErrorLocal("El efectivo recibido no puede ser menor al monto.");
      pago.efectivo_recibido = redondear(efectivo);
    } else if (referencia.trim()) {
      pago.referencia = referencia.trim();
    }
    onCobrar(pago);
  };

  return <View style={styles.card}>
    <Text style={styles.label}>Método de pago</Text>
    <AppSegmentedSelector options={METODOS_PAGO} value={metodo} onChange={(valor) => { setMetodo(valor); setErrorLocal(""); }} compact />
    {permitirAbono ? <AppInput label="Monto a cobrar ($)" value={monto} onChangeText={setMonto} keyboardType="decimal-pad" /> : null}
    {metodo === "EFECTIVO" ? <>
      <AppInput label="Efectivo recibido ($)" value={recibido} onChangeText={setRecibido} keyboardType="decimal-pad" placeholder={Number(importe || 0).toFixed(2)} />
      {vuelto !== null && vuelto >= 0 ? <Text style={styles.vuelto}>Vuelto: {dinero(vuelto)}</Text> : null}
    </> : <AppInput label={metodo === "TRANSFERENCIA" ? "Número de comprobante" : "Número de voucher (opcional)"} value={referencia} onChangeText={setReferencia} />}
    {errorLocal || error ? <Text style={styles.error}>{errorLocal || error}</Text> : null}
    <AppButton mode="contained" onPress={cobrar} loading={enviando} disabled={enviando}>Cobrar {Number.isFinite(importe) ? dinero(importe) : ""}</AppButton>
  </View>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.white, borderRadius: 18, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 10 },
  label: { fontSize: 12, fontWeight: "800", color: colors.textSoft },
  vuelto: { color: colors.success, fontWeight: "900", fontSize: 16 },
  error: { color: colors.danger, fontWeight: "700" },
});
