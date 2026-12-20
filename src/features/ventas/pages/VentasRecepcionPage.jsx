import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppHeader from "../../../components/common/AppHeader";
import AppBadge from "../../../components/common/AppBadge";
import { tienePermiso, useAuth } from "../../../contexts/AuthContext";
import { normalizeApiError } from "../../../services/apiClient";
import { colors } from "../../../styles/colors";
import { getScreenBottomPadding } from "../../../styles/layout";
import { obtenerCuentasAbiertas, obtenerMiCaja, PERMISOS_VENTAS } from "../services/recepcionVentasService";
import { dinero } from "../utils/dinero";

/** Menú de Ventas para el personal: cada opción aparece según el rol, como en la web. */
export default function VentasRecepcionPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const puedeCaja = tienePermiso(user, PERMISOS_VENTAS.caja);
  const puedeCobrar = tienePermiso(user, PERMISOS_VENTAS.ventas);
  const puedeComprobantes = tienePermiso(user, PERMISOS_VENTAS.comprobantes);
  const [turno, setTurno] = useState(null);
  const [cuentas, setCuentas] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    setCargando(true);
    setError("");
    try {
      const [caja, lista] = await Promise.all([
        puedeCaja ? obtenerMiCaja() : Promise.resolve({ turno: null }),
        puedeCobrar ? obtenerCuentasAbiertas() : Promise.resolve([]),
      ]);
      setTurno(caja.turno);
      setCuentas(lista);
    } catch (e) {
      setError(normalizeApiError(e, "No se pudo cargar Ventas."));
    } finally {
      setCargando(false);
    }
  }, [puedeCaja, puedeCobrar]);

  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));

  const saldoTotal = (cuentas || []).reduce((suma, c) => suma + Number(c.saldo_pendiente || 0), 0);

  return (
    <View style={styles.root}>
      <AppHeader showBack title="Ventas" subtitle={turno ? `${turno.caja_nombre} · ${turno.sede_nombre} · abierta` : "Sin caja abierta"} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: getScreenBottomPadding(insets.bottom, 24) }]}
        refreshControl={<RefreshControl refreshing={cargando} onRefresh={cargar} tintColor={colors.accent} />}>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {puedeCaja ? <Opcion icon={turno ? "lock-open-variant-outline" : "lock-outline"} titulo="Mi caja"
          detalle={turno ? "Ver el turno o cerrar caja" : "Abre tu caja para poder cobrar"}
          badge={turno ? <AppBadge tone="success">{dinero(turno.total_cobrado)}</AppBadge> : <AppBadge tone="warning">Cerrada</AppBadge>}
          onPress={() => router.push("/(tabs)/explore/ventas-caja")} /> : null}
        {puedeCobrar ? <Opcion icon="cart-plus" titulo="Nueva venta"
          detalle={turno ? "Productos o pase diario, a cliente o consumidor final" : "Abre tu caja para vender"}
          onPress={() => router.push(turno ? "/(tabs)/explore/ventas-nueva" : "/(tabs)/explore/ventas-caja")} /> : null}
        {puedeCobrar ? <Opcion icon="file-document-outline" titulo="Cuentas por cobrar"
          detalle={cuentas ? `${cuentas.length} pendientes · ${dinero(saldoTotal)}` : "Buscar y cobrar pendientes"}
          badge={cuentas?.length ? <AppBadge tone="primary">{cuentas.length}</AppBadge> : null}
          onPress={() => router.push("/(tabs)/explore/ventas-cuentas")} /> : null}
        {puedeComprobantes ? <Opcion icon="receipt" titulo="Comprobantes"
          detalle="Ver PDF, reenviar por correo o WhatsApp, anular venta cobrada"
          onPress={() => router.push("/(tabs)/explore/ventas-comprobantes")} /> : null}
        {!puedeCaja && !puedeCobrar && !puedeComprobantes ? <Text style={styles.error}>Tu rol no tiene funciones de Ventas.</Text> : null}
      </ScrollView>
    </View>
  );
}

function Opcion({ icon, titulo, detalle, badge, onPress }) {
  return <Pressable onPress={onPress} style={({ pressed }) => [styles.opcion, pressed && { opacity: 0.85 }]} accessibilityRole="button">
    <View style={styles.icono}><MaterialCommunityIcons name={icon} size={22} color={colors.primaryStrong} /></View>
    <View style={{ flex: 1 }}>
      <Text style={styles.titulo}>{titulo}</Text>
      <Text style={styles.detalle}>{detalle}</Text>
    </View>
    {badge}
    <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textMuted} />
  </Pressable>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, gap: 12 },
  opcion: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.white, borderRadius: 18, borderWidth: 1, borderColor: colors.border, padding: 14 },
  icono: { width: 42, height: 42, borderRadius: 12, backgroundColor: colors.primaryPale, alignItems: "center", justifyContent: "center" },
  titulo: { fontSize: 16, fontWeight: "900", color: colors.text },
  detalle: { fontSize: 12, color: colors.textSoft, marginTop: 2 },
  error: { color: colors.danger, fontWeight: "700" },
});
