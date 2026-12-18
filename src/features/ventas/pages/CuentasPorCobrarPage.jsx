import { useCallback, useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from "react-native";
import { Text, TextInput } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppHeader from "../../../components/common/AppHeader";
import AppInput from "../../../components/common/AppInput";
import AppButton from "../../../components/common/AppButton";
import EmptyState from "../../../components/common/EmptyState";
import { normalizeApiError } from "../../../services/apiClient";
import { colors } from "../../../styles/colors";
import { getScreenBottomPadding } from "../../../styles/layout";
import { obtenerCuentasAbiertas, obtenerMiCaja } from "../services/recepcionVentasService";
import { dinero } from "../utils/dinero";

const normalizar = (texto) => String(texto || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Cuentas abiertas (las mismas de Ventas en la web), con búsqueda por cliente, cédula o número. */
export default function CuentasPorCobrarPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [cuentas, setCuentas] = useState([]);
  const [turno, setTurno] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    setCargando(true);
    setError("");
    try {
      const [lista, caja] = await Promise.all([obtenerCuentasAbiertas(), obtenerMiCaja().catch(() => ({ turno: null }))]);
      setCuentas(lista);
      setTurno(caja.turno);
    } catch (e) {
      setError(normalizeApiError(e, "No se pudieron cargar las cuentas."));
    } finally {
      setCargando(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));

  const filtradas = useMemo(() => {
    const q = normalizar(busqueda);
    if (!q) return cuentas;
    return cuentas.filter((c) => [c.cliente_nombre, c.responsable_nombre, c.cliente_identificacion, c.numero, c.concepto, c.codigo_deportista]
      .some((valor) => normalizar(valor).includes(q)));
  }, [cuentas, busqueda]);

  const abrir = (cuenta) => {
    if (!turno) return setError("Abre tu caja para poder cobrar.");
    router.push({ pathname: "/(tabs)/explore/ventas-cobrar", params: { id: String(cuenta.id) } });
  };

  return (
    <View style={styles.root}>
      <AppHeader showBack title="Cuentas por cobrar" subtitle={`${cuentas.length} pendientes`} />
      <FlatList
        data={filtradas}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={[styles.content, { paddingBottom: getScreenBottomPadding(insets.bottom, 24) }]}
        refreshControl={<RefreshControl refreshing={cargando} onRefresh={cargar} tintColor={colors.accent} />}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={<View style={{ gap: 10, marginBottom: 6 }}>
          {!turno && !cargando ? <View style={styles.aviso}>
            <Text style={styles.avisoTexto}>Estás en modo consulta: abre tu caja para cobrar.</Text>
            <AppButton mode="contained" compact onPress={() => router.push("/(tabs)/explore/ventas-caja")}>Abrir caja</AppButton>
          </View> : null}
          <AppInput label="Buscar cliente, cédula o número" value={busqueda} onChangeText={setBusqueda} autoCorrect={false} autoCapitalize="none" left={<TextInput.Icon icon="magnify" />} />
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>}
        ListEmptyComponent={!cargando ? <EmptyState title={busqueda ? "Sin resultados" : "No hay cuentas pendientes"} subtitle={busqueda ? "Prueba con otro nombre o número." : "Todo está cobrado."} icon="check-circle-outline" /> : null}
        renderItem={({ item }) => <Pressable onPress={() => abrir(item)} style={({ pressed }) => [styles.cuenta, pressed && { opacity: 0.85 }]} accessibilityRole="button">
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.nombre}>{item.cliente_nombre || item.responsable_nombre || "Consumidor final"}</Text>
            <Text style={styles.concepto} numberOfLines={2}>{item.plan_nombre || item.concepto}</Text>
            <Text style={styles.meta}>{item.numero}{item.sede_nombre ? ` · ${item.sede_nombre}` : ""}</Text>
            {item.responsable_nombre && !item.responsable_es_titular ? <Text style={styles.meta}>Paga: {item.responsable_nombre}</Text> : null}
          </View>
          <View style={{ alignItems: "flex-end", gap: 4 }}>
            <Text style={styles.saldo}>{dinero(item.saldo_pendiente)}</Text>
            <Text style={styles.cobrar}>{turno ? "Cobrar" : "Ver"}</Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textMuted} />
        </Pressable>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, gap: 10 },
  cuenta: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 14 },
  nombre: { fontSize: 15, fontWeight: "900", color: colors.text },
  concepto: { fontSize: 12, color: colors.textSoft },
  meta: { fontSize: 11, color: colors.textMuted },
  saldo: { fontSize: 16, fontWeight: "900", color: colors.text },
  cobrar: { fontSize: 12, fontWeight: "900", color: colors.primaryStrong },
  aviso: { backgroundColor: colors.primaryPale, borderRadius: 14, padding: 12, gap: 8, borderWidth: 1, borderColor: "rgba(242, 177, 0, 0.45)" },
  avisoTexto: { color: colors.text, fontWeight: "700" },
  error: { color: colors.danger, fontWeight: "700" },
});
