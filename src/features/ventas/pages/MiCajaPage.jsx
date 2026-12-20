import { useCallback, useMemo, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import { useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppHeader from "../../../components/common/AppHeader";
import AppButton from "../../../components/common/AppButton";
import AppInput from "../../../components/common/AppInput";
import AppSegmentedSelector from "../../../components/common/AppSegmentedSelector";
import { normalizeApiError } from "../../../services/apiClient";
import { colors } from "../../../styles/colors";
import { getScreenBottomPadding } from "../../../styles/layout";
import { abrirCaja, cerrarCaja, obtenerMiCaja } from "../services/recepcionVentasService";
import { aNumero, dinero } from "../utils/dinero";

const hora = (fecha) => (fecha ? String(fecha).slice(11, 16) : "");

/** Abrir, ver y cerrar el turno de caja propio (mismas reglas que la web). */
export default function MiCajaPage() {
  const insets = useSafeAreaInsets();
  const [turno, setTurno] = useState(null);
  const [catalogos, setCatalogos] = useState({});
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [sedeId, setSedeId] = useState(null);
  const [cajaId, setCajaId] = useState(null);
  const [saldoInicial, setSaldoInicial] = useState("0");
  const [contado, setContado] = useState("");
  const [observaciones, setObservaciones] = useState("");

  const cargar = useCallback(async () => {
    setCargando(true);
    setError("");
    try {
      const caja = await obtenerMiCaja();
      setTurno(caja.turno);
      setCatalogos(caja.catalogos || {});
    } catch (e) {
      setError(normalizeApiError(e, "No se pudo consultar tu caja."));
    } finally {
      setCargando(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));

  // Sede y caja por defecto: la primera disponible, hasta que se elija otra.
  const sedes = useMemo(() => catalogos.sedes || [], [catalogos.sedes]);
  const sedeElegida = sedeId ?? sedes[0]?.id ?? null;
  const cajas = useMemo(() => (catalogos.cajas || []).filter((c) => !sedeElegida || Number(c.sede_id) === Number(sedeElegida)), [catalogos.cajas, sedeElegida]);
  const cajaElegida = cajas.some((c) => c.id === cajaId) ? cajaId : (cajas[0]?.id ?? null);

  const abrir = async () => {
    const saldo = aNumero(saldoInicial);
    if (!cajaElegida) return setError("Elige la caja que vas a abrir.");
    if (!Number.isFinite(saldo) || saldo < 0) return setError("Escribe el fondo inicial (0 si no hay).");
    setEnviando(true);
    setError("");
    try {
      await abrirCaja({ cajaId: cajaElegida, saldoInicial: saldo, observaciones });
      setObservaciones("");
      await cargar();
    } catch (e) {
      setError(normalizeApiError(e, "No se pudo abrir la caja."));
    } finally {
      setEnviando(false);
    }
  };

  const cerrar = () => {
    const efectivo = aNumero(contado);
    if (!Number.isFinite(efectivo) || efectivo < 0) return setError("Cuenta el efectivo de la caja y escríbelo.");
    const esperado = Number(turno.efectivo_esperado_actual || 0);
    const diferencia = Math.round((efectivo - esperado) * 100) / 100;
    Alert.alert("Cerrar caja",
      `Efectivo esperado ${dinero(esperado)}, contado ${dinero(efectivo)}.${diferencia ? ` Diferencia ${dinero(diferencia)}.` : " Sin diferencia."}`,
      [{ text: "Cancelar", style: "cancel" }, { text: "Sí, cerrar", onPress: async () => {
        setEnviando(true);
        setError("");
        try {
          await cerrarCaja(turno.id, { efectivoContado: efectivo, observaciones });
          setContado("");
          setObservaciones("");
          await cargar();
        } catch (e) {
          setError(normalizeApiError(e, "No se pudo cerrar la caja."));
        } finally {
          setEnviando(false);
        }
      } }]);
  };

  return (
    <View style={styles.root}>
      <AppHeader showBack title="Mi caja" subtitle={turno ? `${turno.caja_nombre} · ${turno.sede_nombre}` : "Abre tu turno para cobrar"} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: getScreenBottomPadding(insets.bottom, 24) }]}
          refreshControl={<RefreshControl refreshing={cargando} onRefresh={cargar} tintColor={colors.accent} />}>
          {error ? <Text style={styles.error}>{error}</Text> : null}

          {!cargando && !turno ? <View style={styles.card}>
            <Text style={styles.cardTitle}>Abrir caja</Text>
            {sedes.length > 1 ? <>
              <Text style={styles.label}>Sede</Text>
              <AppSegmentedSelector options={sedes.map((s) => ({ value: s.id, label: s.nombre }))} value={sedeElegida} onChange={setSedeId} compact />
            </> : null}
            <Text style={styles.label}>Caja</Text>
            {cajas.length
              ? <AppSegmentedSelector options={cajas.map((c) => ({ value: c.id, label: `${c.nombre} · ${c.codigo}` }))} value={cajaElegida} onChange={setCajaId} compact />
              : <Text style={styles.muted}>No hay cajas activas en esta sede.</Text>}
            <AppInput label="Fondo inicial ($)" value={saldoInicial} onChangeText={setSaldoInicial} keyboardType="decimal-pad" />
            <AppInput label="Observación (opcional)" value={observaciones} onChangeText={setObservaciones} />
            <AppButton mode="contained" onPress={abrir} loading={enviando} disabled={enviando}>Abrir caja</AppButton>
          </View> : null}

          {turno ? <>
            <View style={styles.card}>
              <View style={styles.row}><Text style={styles.cardTitle}>Turno abierto</Text><Text style={styles.ok}>Desde {hora(turno.fecha_apertura)}</Text></View>
              <Fila texto="Fondo inicial" valor={dinero(turno.saldo_inicial)} />
              <Fila texto="Efectivo cobrado" valor={dinero(turno.efectivo_cobrado)} />
              <Fila texto="Transferencias" valor={dinero(turno.transferencia_cobrada)} />
              <Fila texto="Tarjeta" valor={dinero(turno.tarjeta_cobrada)} />
              <Fila texto={`Total cobrado (${turno.cantidad_cobros || 0} cobros)`} valor={dinero(turno.total_cobrado)} fuerte />
              <Fila texto="Efectivo esperado en caja" valor={dinero(turno.efectivo_esperado_actual)} fuerte />
            </View>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Cerrar caja</Text>
              <Text style={styles.muted}>Cuenta el efectivo que hay en la caja antes de cerrar.</Text>
              <AppInput label="Efectivo contado ($)" value={contado} onChangeText={setContado} keyboardType="decimal-pad" />
              <AppInput label="Observación (opcional)" value={observaciones} onChangeText={setObservaciones} />
              <AppButton mode="outlined" onPress={cerrar} loading={enviando} disabled={enviando}>Cerrar caja</AppButton>
            </View>
          </> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function Fila({ texto, valor, fuerte }) {
  return <View style={styles.row}>
    <Text style={[styles.filaTexto, fuerte && styles.fuerte]}>{texto}</Text>
    <Text style={[styles.filaValor, fuerte && styles.fuerte]}>{valor}</Text>
  </View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, gap: 14 },
  card: { backgroundColor: colors.white, borderRadius: 18, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 10 },
  cardTitle: { fontSize: 17, fontWeight: "900", color: colors.text },
  label: { fontSize: 12, fontWeight: "800", color: colors.textSoft },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  filaTexto: { color: colors.textSoft, fontSize: 13 },
  filaValor: { color: colors.text, fontSize: 14, fontWeight: "700" },
  fuerte: { color: colors.text, fontWeight: "900" },
  ok: { color: colors.success, fontWeight: "800", fontSize: 12 },
  muted: { color: colors.textSoft, fontSize: 13 },
  error: { color: colors.danger, fontWeight: "700" },
});
