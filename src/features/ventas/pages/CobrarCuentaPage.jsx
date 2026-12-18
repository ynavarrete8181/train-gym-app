import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppHeader from "../../../components/common/AppHeader";
import AppButton from "../../../components/common/AppButton";
import LoadingView from "../../../components/common/LoadingView";
import { normalizeApiError } from "../../../services/apiClient";
import { colors } from "../../../styles/colors";
import { getScreenBottomPadding } from "../../../styles/layout";
import { PagosCobroEditor, usePagosCobro } from "../components/PagosCobroEditor";
import ResultadoCobro from "../components/ResultadoCobro";
import { cobrarSaldoCuenta, obtenerDetalleCuenta } from "../services/recepcionVentasService";
import { dinero } from "../utils/dinero";

/** Cobra el saldo (o un abono) de una cuenta abierta en el turno de caja propio. */
export default function CobrarCuentaPage() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [venta, setVenta] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [resultado, setResultado] = useState(null);
  const saldo = Number(venta?.saldo_pendiente || 0);
  const cobro = usePagosCobro(saldo);

  useEffect(() => {
    let vigente = true;
    obtenerDetalleCuenta(id)
      .then((detalle) => { if (vigente) setVenta(detalle); })
      .catch((e) => { if (vigente) setError(normalizeApiError(e, "No se pudo abrir la cuenta.")); })
      .finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, [id]);

  if (cargando) return <LoadingView message="Abriendo la cuenta..." />;

  const cobrar = async () => {
    const problema = cobro.errorPagos();
    if (problema) return setError(problema);
    const pagos = cobro.pagosParaEnviar();
    setEnviando(true);
    setError("");
    try {
      setResultado({ venta: await cobrarSaldoCuenta(id, pagos), pagos, metodosTexto: cobro.metodosTexto });
    } catch (e) {
      setError(normalizeApiError(e, "No se pudo registrar el cobro."));
    } finally {
      setEnviando(false);
    }
  };

  const contenido = [styles.content, { paddingBottom: getScreenBottomPadding(insets.bottom, 24) }];

  if (resultado) {
    return <View style={styles.root}>
      <AppHeader showBack title="Cobro registrado" />
      <ScrollView contentContainerStyle={contenido}>
        <ResultadoCobro venta={resultado.venta} pagos={resultado.pagos} metodosTexto={resultado.metodosTexto} saldoAnterior={saldo} />
        <AppButton mode="contained" onPress={() => router.back()}>Volver a las cuentas</AppButton>
      </ScrollView>
    </View>;
  }

  return (
    <View style={styles.root}>
      <AppHeader showBack title="Cobrar" subtitle={venta?.cliente_nombre || "Cuenta"} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={contenido}>
          {venta ? <>
            <View style={styles.card}>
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
            </View>
            <PagosCobroEditor cobro={cobro} saldoCobro={saldo} />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <AppButton mode="contained" onPress={cobrar} loading={enviando} disabled={enviando}>Cobrar {dinero(cobro.totalPagos)}</AppButton>
          </> : <Text style={styles.error}>{error}</Text>}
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
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  muted: { color: colors.textSoft, fontSize: 13 },
  valor: { color: colors.text, fontWeight: "700" },
  fuerte: { color: colors.text, fontWeight: "900", fontSize: 15 },
  saldo: { color: colors.text, fontWeight: "900", fontSize: 20 },
  separador: { height: 1, backgroundColor: colors.border },
  error: { color: colors.danger, fontWeight: "700" },
});
