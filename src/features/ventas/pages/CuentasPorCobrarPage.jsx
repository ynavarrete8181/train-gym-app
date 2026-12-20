import { useCallback, useMemo, useState } from "react";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import { Text, TextInput } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppHeader from "../../../components/common/AppHeader";
import AppInput from "../../../components/common/AppInput";
import AppButton from "../../../components/common/AppButton";
import AppModal from "../../../components/common/AppModal";
import EmptyState from "../../../components/common/EmptyState";
import { normalizeApiError } from "../../../services/apiClient";
import { colors } from "../../../styles/colors";
import { getScreenBottomPadding } from "../../../styles/layout";
import { anularCuenta, obtenerCuentasAbiertas, obtenerMiCaja } from "../services/recepcionVentasService";
import { agruparPorResponsable, conceptoCuenta, saldoDe, textoCongelacion } from "../utils/cuentas";
import { dinero } from "../utils/dinero";

const normalizar = (texto) => String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/**
 * Cuentas abiertas como en Ventas web: las de un tutor van juntas («Cobrar al tutor»),
 * las demás solas («Cobrar» y, si no tienen abonos, «Anular»). Desde aquí se abre
 * también el «Cobro conjunto».
 */
export default function CuentasPorCobrarPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [cuentas, setCuentas] = useState([]);
  const [turno, setTurno] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [ventaAnular, setVentaAnular] = useState(null);
  const [motivoAnular, setMotivoAnular] = useState("");
  const [anulando, setAnulando] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError("");
    try {
      const [lista, caja] = await Promise.all([obtenerCuentasAbiertas(), obtenerMiCaja().catch(() => ({ turno: null }))]);
      setCuentas(lista);
      setTurno(caja.turno);
    } catch (e) {
      setError(normalizeApiError(e, "No se pudieron cargar las cuentas abiertas."));
    } finally {
      setCargando(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { setAviso(""); cargar(); }, [cargar]));

  // Al buscar al tutor o a cualquiera de sus representados aparece el grupo completo (como la web).
  const items = useMemo(() => {
    const q = normalizar(busqueda.trim());
    const coincide = (valores) => !q || valores.some((v) => normalizar(v).includes(q));
    return agruparPorResponsable(cuentas).filter((item) => (item.tipo === "grupo"
      ? coincide([item.responsable_nombre, item.responsable_identificacion])
        || item.cuentas.some((v) => coincide([v.cliente_nombre, v.cliente_identificacion, v.codigo_deportista, v.numero, v.sede_nombre]))
      : coincide([item.venta.cliente_nombre, item.venta.cliente_identificacion, item.venta.codigo_deportista, item.venta.numero, item.venta.sede_nombre])));
  }, [cuentas, busqueda]);
  const totalPendiente = cuentas.reduce((t, c) => t + saldoDe(c), 0);

  const requiereTurno = () => {
    if (turno) return false;
    setError("Abre tu turno de caja para cobrar.");
    return true;
  };
  // «Abrir cuenta» de la web: agregar consumos y guardarla o cobrarla.
  const abrirCuenta = (cuenta) => { if (!requiereTurno()) router.push({ pathname: "/(tabs)/explore/ventas-nueva", params: { cuenta: String(cuenta.id) } }); };
  const cobrarTutor = (grupo) => { if (!requiereTurno()) router.push({ pathname: "/(tabs)/explore/ventas-tutor", params: { responsable: String(grupo.responsable_persona_id) } }); };
  const cobroConjunto = () => { if (!requiereTurno()) router.push("/(tabs)/explore/ventas-conjunto"); };

  const pedirAnular = (venta) => {
    setVentaAnular(venta);
    setMotivoAnular(`Anulación de la cuenta ${venta.numero || ""} de ${venta.cliente_nombre || "consumidor final"} por ${dinero(venta.total)} (cuenta abierta sin cobros registrados); queda anulada en el historial.`);
  };
  const anular = async () => {
    if (motivoAnular.trim().length < 8) return;
    setAnulando(true);
    try {
      await anularCuenta(ventaAnular.id, motivoAnular.trim());
      setAviso(`Venta ${ventaAnular.numero} anulada. Su historial se conserva.`);
      setVentaAnular(null);
      setMotivoAnular("");
      await cargar();
    } catch (e) {
      setError(normalizeApiError(e, "No se pudo anular la venta."));
      setVentaAnular(null);
    } finally {
      setAnulando(false);
    }
  };

  return (
    <View style={styles.root}>
      <AppHeader showBack title="Cuentas por cobrar" subtitle={`${cuentas.length} pendientes · ${dinero(totalPendiente)}`} />
      <FlatList
        data={items}
        keyExtractor={(item) => item.clave}
        contentContainerStyle={[styles.content, { paddingBottom: getScreenBottomPadding(insets.bottom, 24) }]}
        refreshControl={<RefreshControl refreshing={cargando} onRefresh={cargar} tintColor={colors.accent} />}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={<View style={{ gap: 10, marginBottom: 6 }}>
          {!turno && !cargando ? <View style={styles.avisoCaja}>
            <Text style={styles.avisoTexto}>Modo consulta: para cobrar abre primero un turno de caja propio.</Text>
            <AppButton mode="contained" compact onPress={() => router.push("/(tabs)/explore/ventas-caja")}>Abrir caja</AppButton>
          </View> : null}
          <AppButton mode="outlined" icon="account-multiple-outline" onPress={cobroConjunto}>Cobro conjunto</AppButton>
          <AppInput label="Buscar cliente, cédula o número" value={busqueda} onChangeText={setBusqueda} autoCorrect={false} autoCapitalize="none" left={<TextInput.Icon icon="magnify" />} />
          {aviso ? <Text style={styles.ok}>{aviso}</Text> : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>}
        ListEmptyComponent={!cargando ? <EmptyState title={busqueda ? "Sin resultados" : "No hay cuentas pendientes"} subtitle={busqueda ? "Prueba con otro nombre o número." : "Todo está cobrado."} icon="check-circle-outline" /> : null}
        renderItem={({ item }) => (item.tipo === "grupo"
          ? <TarjetaGrupo grupo={item} onCobrar={() => cobrarTutor(item)} />
          : <TarjetaCuenta venta={item.venta} onAbrir={() => abrirCuenta(item.venta)} onAnular={() => pedirAnular(item.venta)} />)}
      />
      <AppModal visible={Boolean(ventaAnular)} title="Anular venta" icon="cancel"
        subtitle={`${ventaAnular?.numero || ""} · ${ventaAnular?.cliente_nombre || "Consumidor final"}`}
        onClose={() => !anulando && setVentaAnular(null)}>
        <Text style={styles.muted}>La venta queda como anulada en el historial. No se puede deshacer.</Text>
        <AppInput label="Motivo" value={motivoAnular} onChangeText={setMotivoAnular} multiline numberOfLines={4} style={{ marginTop: 10 }} />
        <Text style={[styles.meta, motivoAnular.trim().length < 8 && { color: colors.danger }]}>Escribe al menos 8 caracteres.</Text>
        <View style={styles.acciones}>
          <AppButton mode="outlined" onPress={() => setVentaAnular(null)} disabled={anulando} style={{ flex: 1 }}>Cancelar</AppButton>
          <AppButton mode="contained" onPress={anular} loading={anulando} disabled={anulando || motivoAnular.trim().length < 8} style={{ flex: 1 }} buttonColor={colors.success} textColor={colors.white}>Sí, anular</AppButton>
        </View>
      </AppModal>
    </View>
  );
}

function TarjetaCuenta({ venta, onAbrir, onAnular }) {
  const parcial = String(venta.estado || "").toUpperCase() === "PARCIAL";
  const descuento = Number(venta.descuento || 0);
  return <View style={styles.tarjeta}>
    <Text style={styles.nombre}>{venta.cliente_nombre || "Consumidor final"}</Text>
    <Text style={styles.meta}>{venta.cliente_identificacion || venta.codigo_deportista || "Sin identificación"}</Text>
    <Text style={styles.concepto} numberOfLines={2}>{conceptoCuenta(venta)}</Text>
    {textoCongelacion(venta) ? <Text style={styles.congelada}>{textoCongelacion(venta)}</Text> : null}
    <Text style={styles.meta}>{venta.numero}{venta.sede_nombre ? ` · ${venta.sede_nombre}` : ""} · Generada por {venta.generado_por_tipo === "SISTEMA" ? "Sistema" : (venta.generado_por_nombre || "Sin usuario")}</Text>
    <View style={styles.valores}>
      <Fila etiqueta="Valor total" valor={dinero(venta.subtotal ?? venta.total)} />
      <Fila etiqueta="Descuento" valor={descuento > 0 ? `− ${dinero(descuento)}` : "Sin descuento"} />
      <Fila etiqueta={descuento > 0 ? "Valor con descuento" : "Valor a pagar"} valor={dinero(venta.total)} fuerte />
    </View>
    <View style={styles.pie}>
      <View>
        <Text style={styles.meta}>Saldo pendiente</Text>
        <Text style={styles.saldo}>{dinero(saldoDe(venta))}</Text>
      </View>
      <Text style={[styles.chip, parcial && styles.chipParcial]}>{parcial ? "Pago parcial" : "Pendiente"}</Text>
    </View>
    <View style={styles.acciones}>
      <AppButton mode="contained" icon="cash-register" onPress={onAbrir} style={{ flex: 1 }}>Abrir cuenta</AppButton>
      {!parcial ? <AppButton mode="outlined" icon="cancel" onPress={onAnular} style={{ flex: 1 }} textColor={colors.danger}>Anular</AppButton> : null}
    </View>
  </View>;
}

function TarjetaGrupo({ grupo, onCobrar }) {
  const total = grupo.cuentas.reduce((t, c) => t + saldoDe(c), 0);
  return <View style={styles.tarjeta}>
    <View style={styles.pie}>
      <View style={{ flex: 1 }}>
        <Text style={styles.meta}>Tutor responsable de pago</Text>
        <Text style={styles.nombre}>{grupo.responsable_nombre}</Text>
        <Text style={styles.meta}>{grupo.responsable_identificacion || "Sin identificación"} · {grupo.cuentas.length} {grupo.cuentas.length === 1 ? "cuenta" : "cuentas"}</Text>
      </View>
      <MaterialCommunityIcons name="account-supervisor-outline" size={26} color={colors.primaryStrong} />
    </View>
    {grupo.cuentas.map((c) => <View key={c.id} style={styles.subcuenta}>
      <View style={{ flex: 1 }}>
        <Text style={styles.lineaNombre}>{c.cliente_nombre}{Number(c.cliente_persona_id) === Number(grupo.responsable_persona_id) ? " (tutor)" : ""}</Text>
        <Text style={styles.meta} numberOfLines={1}>{c.numero} · {conceptoCuenta(c)}</Text>
        {textoCongelacion(c) ? <Text style={styles.congelada}>{textoCongelacion(c)}</Text> : null}
      </View>
      <Text style={styles.valor}>{dinero(saldoDe(c))}</Text>
    </View>)}
    <View style={styles.pie}>
      <View>
        <Text style={styles.meta}>Total a pagar</Text>
        <Text style={styles.saldo}>{dinero(total)}</Text>
      </View>
      <Text style={styles.chip}>Un solo pago</Text>
    </View>
    <AppButton mode="contained" icon="cash-register" onPress={onCobrar}>Cobrar al tutor</AppButton>
  </View>;
}

function Fila({ etiqueta, valor, fuerte }) {
  return <View style={styles.fila}><Text style={styles.meta}>{etiqueta}</Text><Text style={[styles.filaValor, fuerte && { fontWeight: "900" }]}>{valor}</Text></View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, gap: 12 },
  tarjeta: { backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.border, borderTopWidth: 4, borderTopColor: colors.primary, padding: 14, gap: 6 },
  nombre: { fontSize: 15, fontWeight: "900", color: colors.text },
  lineaNombre: { fontSize: 14, fontWeight: "800", color: colors.text },
  concepto: { fontSize: 12, color: colors.textSoft },
  congelada: { fontSize: 11, color: colors.info, fontWeight: "700" },
  meta: { fontSize: 11, color: colors.textMuted },
  muted: { fontSize: 13, color: colors.textSoft },
  valores: { backgroundColor: colors.surfaceAlt, borderRadius: 10, padding: 8, gap: 2, marginTop: 4 },
  fila: { flexDirection: "row", justifyContent: "space-between" },
  filaValor: { fontSize: 12, color: colors.text, fontWeight: "800" },
  pie: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", gap: 10, marginTop: 4 },
  saldo: { fontSize: 20, fontWeight: "900", color: colors.text },
  valor: { fontSize: 14, fontWeight: "900", color: colors.text },
  chip: { fontSize: 11, fontWeight: "800", color: "#805b00", backgroundColor: "#fff0c6", borderWidth: 1, borderColor: "#e6c46c", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, overflow: "hidden" },
  chipParcial: { color: "#9b4212", backgroundColor: "#fff0e6", borderColor: "#ebaf85" },
  subcuenta: { flexDirection: "row", alignItems: "center", gap: 8, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 6 },
  acciones: { flexDirection: "row", gap: 10, marginTop: 8 },
  avisoCaja: { backgroundColor: colors.primaryPale, borderRadius: 14, padding: 12, gap: 8, borderWidth: 1, borderColor: "rgba(242, 177, 0, 0.45)" },
  avisoTexto: { color: colors.text, fontWeight: "700" },
  ok: { color: colors.success, fontWeight: "700" },
  error: { color: colors.danger, fontWeight: "700" },
});
