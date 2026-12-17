import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppHeader from "../../../components/common/AppHeader";
import AppButton from "../../../components/common/AppButton";
import AppInput from "../../../components/common/AppInput";
import AppSegmentedSelector from "../../../components/common/AppSegmentedSelector";
import LoadingView from "../../../components/common/LoadingView";
import { normalizeApiError } from "../../../services/apiClient";
import { colors } from "../../../styles/colors";
import { getScreenBottomPadding } from "../../../styles/layout";
import { cobrarSaldoCuenta, obtenerDetalleCuenta } from "../services/recepcionVentasService";
import { aNumero, dinero } from "../utils/dinero";

const METODOS = [
  { value: "EFECTIVO", label: "Efectivo" },
  { value: "TRANSFERENCIA", label: "Transferencia" },
  { value: "TARJETA", label: "Tarjeta" },
];
const redondear = (n) => Math.round(n * 100) / 100;

/** Cobra el saldo (o un abono) de una cuenta abierta en el turno de caja propio. */
export default function CobrarCuentaPage() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [venta, setVenta] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [metodo, setMetodo] = useState("EFECTIVO");
  const [monto, setMonto] = useState("");
  const [recibido, setRecibido] = useState("");
  const [referencia, setReferencia] = useState("");
  const [resultado, setResultado] = useState(null);

  useEffect(() => {
    let vigente = true;
    obtenerDetalleCuenta(id)
      .then((detalle) => {
        if (!vigente) return;
        setVenta(detalle);
        setMonto(Number(detalle?.saldo_pendiente || 0).toFixed(2));
      })
      .catch((e) => { if (vigente) setError(normalizeApiError(e, "No se pudo abrir la cuenta.")); })
      .finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, [id]);

  if (cargando) return <LoadingView message="Abriendo la cuenta..." />;

  const saldo = Number(venta?.saldo_pendiente || 0);
  const importe = aNumero(monto);
  const entregado = aNumero(recibido);
  const vuelto = metodo === "EFECTIVO" && Number.isFinite(entregado) && Number.isFinite(importe) ? redondear(entregado - importe) : null;

  const cobrar = async () => {
    setError("");
    if (!Number.isFinite(importe) || importe <= 0) return setError("Escribe el monto a cobrar.");
    if (importe > saldo + 0.001) return setError(`El monto no puede superar el saldo de ${dinero(saldo)}.`);
    const pago = { metodo_pago: metodo, monto: redondear(importe) };
    if (metodo === "EFECTIVO") {
      const efectivo = Number.isFinite(entregado) ? entregado : importe;
      if (efectivo < importe) return setError("El efectivo recibido no puede ser menor al monto.");
      pago.efectivo_recibido = redondear(efectivo);
    } else if (referencia.trim()) {
      pago.referencia = referencia.trim();
    }
    setEnviando(true);
    try {
      const cobrada = await cobrarSaldoCuenta(id, pago);
      setResultado({ venta: cobrada, pago, vuelto: metodo === "EFECTIVO" ? redondear(pago.efectivo_recibido - pago.monto) : 0 });
    } catch (e) {
      setError(normalizeApiError(e, "No se pudo registrar el cobro."));
    } finally {
      setEnviando(false);
    }
  };

  if (resultado) {
    const pagada = String(resultado.venta?.estado || "").toUpperCase() === "PAGADA";
    const correo = resultado.venta?.correo_comprobante;
    return <View style={styles.root}>
      <AppHeader showBack title="Cobro registrado" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: getScreenBottomPadding(insets.bottom, 24) }]}>
        <View style={[styles.card, { alignItems: "center" }]}>
          <View style={styles.check}><MaterialCommunityIcons name="check" size={30} color={colors.success} /></View>
          <Text style={styles.cardTitle}>{pagada ? "Cuenta pagada" : "Abono registrado"}</Text>
          <Text style={styles.muted}>{venta?.numero} · {dinero(resultado.pago.monto)} en {METODOS.find((m) => m.value === resultado.pago.metodo_pago)?.label.toLowerCase()}</Text>
          {resultado.vuelto > 0 ? <Text style={styles.vuelto}>Vuelto: {dinero(resultado.vuelto)}</Text> : null}
          {!pagada ? <Text style={styles.muted}>Queda pendiente {dinero(saldo - resultado.pago.monto)}.</Text> : null}
          {pagada ? <Text style={styles.muted}>{correo?.ok === false ? "El comprobante no se pudo enviar por correo; reenvíalo desde la web." : "El comprobante se envió al correo del cliente."}</Text> : null}
        </View>
        <AppButton mode="contained" onPress={() => router.back()}>Volver a las cuentas</AppButton>
      </ScrollView>
    </View>;
  }

  return (
    <View style={styles.root}>
      <AppHeader showBack title="Cobrar" subtitle={venta?.cliente_nombre || "Cuenta"} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: getScreenBottomPadding(insets.bottom, 24) }]}>
          {venta ? <View style={styles.card}>
            <Text style={styles.cardTitle}>{venta.numero}</Text>
            {venta.membresia_codigo ? <Text style={styles.muted}>{venta.membresia_plan_nombre} · {venta.membresia_codigo}</Text> : null}
            {(venta.detalles || []).map((linea) => <View key={linea.id} style={styles.row}>
              <Text style={[styles.muted, { flex: 1 }]}>{Number(linea.cantidad)} × {linea.descripcion}</Text>
              <Text style={styles.valor}>{dinero(linea.total_linea)}</Text>
            </View>)}
            <View style={styles.separador} />
            <View style={styles.row}><Text style={styles.muted}>Total</Text><Text style={styles.valor}>{dinero(venta.total)}</Text></View>
            {Number(venta.total_pagado) > 0 ? <View style={styles.row}><Text style={styles.muted}>Pagado</Text><Text style={styles.valor}>{dinero(venta.total_pagado)}</Text></View> : null}
            <View style={styles.row}><Text style={styles.fuerte}>Saldo</Text><Text style={styles.saldo}>{dinero(saldo)}</Text></View>
          </View> : null}

          {venta ? <View style={styles.card}>
            <Text style={styles.label}>Método de pago</Text>
            <AppSegmentedSelector options={METODOS} value={metodo} onChange={(valor) => { setMetodo(valor); setError(""); }} compact />
            <AppInput label="Monto a cobrar ($)" value={monto} onChangeText={setMonto} keyboardType="decimal-pad" />
            {metodo === "EFECTIVO" ? <>
              <AppInput label="Efectivo recibido ($)" value={recibido} onChangeText={setRecibido} keyboardType="decimal-pad" placeholder={monto} />
              {vuelto !== null && vuelto >= 0 ? <Text style={styles.vuelto}>Vuelto: {dinero(vuelto)}</Text> : null}
            </> : <AppInput label={metodo === "TRANSFERENCIA" ? "Número de comprobante" : "Número de voucher (opcional)"} value={referencia} onChangeText={setReferencia} />}
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <AppButton mode="contained" onPress={cobrar} loading={enviando} disabled={enviando}>Cobrar {Number.isFinite(importe) ? dinero(importe) : ""}</AppButton>
          </View> : <Text style={styles.error}>{error}</Text>}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, gap: 14 },
  card: { backgroundColor: colors.white, borderRadius: 18, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 10 },
  cardTitle: { fontSize: 17, fontWeight: "900", color: colors.text },
  label: { fontSize: 12, fontWeight: "800", color: colors.textSoft },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  muted: { color: colors.textSoft, fontSize: 13 },
  valor: { color: colors.text, fontWeight: "700" },
  fuerte: { color: colors.text, fontWeight: "900", fontSize: 15 },
  saldo: { color: colors.text, fontWeight: "900", fontSize: 20 },
  separador: { height: 1, backgroundColor: colors.border },
  vuelto: { color: colors.success, fontWeight: "900", fontSize: 16 },
  check: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.successSoft, alignItems: "center", justifyContent: "center" },
  error: { color: colors.danger, fontWeight: "700" },
});
