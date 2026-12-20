import { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppHeader from "../../../components/common/AppHeader";
import AppSegmentedSelector from "../../../components/common/AppSegmentedSelector";
import { normalizeApiError } from "../../../services/apiClient";
import { colors } from "../../../styles/colors";
import { getScreenBottomPadding } from "../../../styles/layout";
import { dinero } from "../../ventas/utils/dinero";
import { consultarDashboardEjecutivo } from "../services/dashboardEjecutivoService";

/*
 * Resumen del día para dueño o supervisor: solo lectura, con los mismos datos
 * del Dashboard ejecutivo de la web (permiso DASHBOARD-EJECUTIVO), por un rango corto.
 */
const DIA_MS = 24 * 60 * 60 * 1000;
// Fecha de hoy en Ecuador (UTC-5, sin horario de verano), sin depender del reloj del teléfono.
const fechaEcuador = (dias = 0) => new Date(Date.now() - 5 * 60 * 60 * 1000 + dias * DIA_MS);
const iso = (fecha) => fecha.toISOString().slice(0, 10);

function rango(periodo) {
  const hoy = fechaEcuador();
  if (periodo === "ayer") { const ayer = fechaEcuador(-1); return { desde: iso(ayer), hasta: iso(ayer) }; }
  if (periodo === "semana") {
    const diaSemana = (hoy.getUTCDay() + 6) % 7; // lunes = 0
    return { desde: iso(new Date(hoy.getTime() - diaSemana * DIA_MS)), hasta: iso(hoy) };
  }
  return { desde: iso(hoy), hasta: iso(hoy) };
}

const PERIODOS = [{ value: "hoy", label: "Hoy" }, { value: "ayer", label: "Ayer" }, { value: "semana", label: "Esta semana" }];
const COMPARACION = { hoy: "vs. día anterior", ayer: "vs. día anterior", semana: "vs. semana anterior" };
const ALERTA_COLOR = { error: colors.danger, warning: colors.warning, info: colors.info, success: colors.success };
const ALERTA_ICONO = { CARTERA: "alert-outline", MEMBRESIAS: "calendar-clock", CAJA: "cash-register", METAS: "flag-outline" };
const fechaTexto = (valor) => new Date(`${valor}T12:00:00`).toLocaleDateString("es-EC", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" });

function Indicador({ titulo, valor, detalle, color }) {
  return <View style={styles.indicador}>
    <Text style={styles.indicadorTitulo}>{titulo}</Text>
    <Text style={styles.indicadorValor}>{valor}</Text>
    {detalle ? <Text style={[styles.indicadorDetalle, color && { color }]}>{detalle}</Text> : null}
  </View>;
}

function Fila({ etiqueta, valor, color }) {
  return <View style={styles.fila}>
    <Text style={styles.filaEtiqueta}>{etiqueta}</Text>
    <Text style={[styles.filaValor, color && { color }]}>{valor}</Text>
  </View>;
}

export default function ResumenDiaPage() {
  const insets = useSafeAreaInsets();
  const [periodo, setPeriodo] = useState("hoy");
  const [sedeId, setSedeId] = useState("todas");
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  // «cargando» se enciende al cambiar el filtro o al deslizar; el efecto solo consulta.
  const cargar = useCallback(() => {
    consultarDashboardEjecutivo({ ...rango(periodo), sedeId: sedeId === "todas" ? undefined : sedeId })
      .then((r) => { setDatos(r); setError(""); })
      .catch((e) => setError(normalizeApiError(e, "No se pudo cargar el resumen.")))
      .finally(() => setCargando(false));
  }, [periodo, sedeId]);

  useEffect(() => { cargar(); }, [cargar]);

  const i = datos?.indicadores || {};
  const sedes = datos?.catalogos?.sedes || [];
  const porCobrar = (datos?.ventas_por_sede || []).reduce((suma, s) => suma + Number(s.por_cobrar || 0), 0);
  const variacion = Number(i.variacion_ventas || 0);
  const { desde, hasta } = rango(periodo);
  const subtitulo = desde === hasta ? fechaTexto(desde) : `${desde.split("-").reverse().join("/")} al ${hasta.split("-").reverse().join("/")}`;

  return <View style={styles.root}>
    <AppHeader showBack title="Resumen del día" subtitle={subtitulo} />
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: getScreenBottomPadding(insets.bottom, 24) }]}
      refreshControl={<RefreshControl refreshing={cargando} onRefresh={() => { setCargando(true); cargar(); }} tintColor={colors.accent} />}>
      <AppSegmentedSelector options={PERIODOS} value={periodo} onChange={(v) => { if (v !== periodo) { setCargando(true); setPeriodo(v); } }} compact />
      {sedes.length > 1 ? <AppSegmentedSelector compact value={sedeId} onChange={(v) => { if (v !== sedeId) { setCargando(true); setSedeId(v); } }}
        options={[{ value: "todas", label: "Todas las sedes" }, ...sedes.map((s) => ({ value: s.id, label: s.nombre }))]} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {datos ? <>
        <View style={styles.grid}>
          <Indicador titulo="Vendido" valor={dinero(i.ventas)}
            detalle={variacion ? `${variacion > 0 ? "+" : ""}${variacion.toFixed(1)}% ${COMPARACION[periodo]}` : COMPARACION[periodo].replace("vs.", "igual que")}
            color={variacion > 0 ? colors.success : variacion < 0 ? colors.danger : null} />
          <Indicador titulo="Cobrado" valor={dinero(i.cobrado)} detalle="entró a caja" />
          <Indicador titulo="Por cobrar" valor={dinero(porCobrar)} detalle="de estas ventas" />
          <Indicador titulo="Ventas" valor={String(i.transacciones ?? 0)} detalle={`ticket prom. ${dinero(i.ticket_promedio)}`} />
        </View>

        <View style={styles.tarjeta}>
          <Text style={styles.tarjetaTitulo}><MaterialCommunityIcons name="cash-register" size={16} /> Caja</Text>
          <Fila etiqueta="Turnos abiertos" valor={String(i.turnos_abiertos ?? 0)} />
          <Fila etiqueta="Cierres por conciliar" valor={String(i.conciliaciones_pendientes ?? 0)} color={i.conciliaciones_pendientes ? colors.danger : null} />
          <Fila etiqueta="Diferencia de caja" valor={dinero(i.diferencia_caja)} color={Number(i.diferencia_caja) ? colors.danger : null} />
        </View>

        <View style={styles.tarjeta}>
          <Text style={styles.tarjetaTitulo}><MaterialCommunityIcons name="card-account-details-outline" size={16} /> Membresías</Text>
          <Fila etiqueta="Activas" valor={String(i.membresias_activas ?? 0)} />
          <Fila etiqueta="Nuevas / renovaciones" valor={`${i.membresias_nuevas ?? 0} / ${i.renovaciones ?? 0}`} />
          <Fila etiqueta="Por vencer (30 días)" valor={String(i.membresias_por_vencer ?? 0)} />
        </View>

        {(datos.alertas || []).map((a, n) => <View key={`${a.tipo}-${n}`} style={[styles.alerta, { borderColor: ALERTA_COLOR[a.nivel] || colors.border }]}>
          <MaterialCommunityIcons name={ALERTA_ICONO[a.tipo] || "information-outline"} size={18} color={ALERTA_COLOR[a.nivel] || colors.text} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.alertaTitulo, { color: ALERTA_COLOR[a.nivel] || colors.text }]}>{a.titulo}</Text>
            <Text style={styles.alertaDetalle}>{a.detalle}</Text>
          </View>
        </View>)}

        {sedeId === "todas" && (datos.ventas_por_sede || []).length > 1 ? <View style={styles.tarjeta}>
          <Text style={styles.tarjetaTitulo}>Por sede</Text>
          {datos.ventas_por_sede.map((s) => <Fila key={s.sede} etiqueta={`${s.sede} · ${s.transacciones} ventas`} valor={dinero(s.total_ventas)} />)}
        </View> : null}

        <View style={styles.tarjeta}>
          <Text style={styles.tarjetaTitulo}>Lo más vendido</Text>
          {(datos.top_productos_servicios || []).length
            ? datos.top_productos_servicios.map((p, n) => <Fila key={`${p.item}-${n}`}
              etiqueta={`${String(p.item).split(" · ").slice(0, 2).join(" · ")}${Number(p.cantidad) > 1 ? ` × ${Number(p.cantidad)}` : ""}`}
              valor={dinero(p.total_vendido)} />)
            : <Text style={styles.vacio}>Sin ventas en este periodo.</Text>}
        </View>

        <Text style={styles.pie}>Solo lectura · el detalle completo está en el Dashboard de la web</Text>
      </> : null}
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, gap: 12 },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10 },
  indicador: { width: "48.5%", backgroundColor: colors.white, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 12, gap: 2 },
  indicadorTitulo: { fontSize: 12, color: colors.textSoft, fontWeight: "700" },
  indicadorValor: { fontSize: 22, fontWeight: "900", color: colors.text },
  indicadorDetalle: { fontSize: 11, color: colors.textMuted },
  tarjeta: { backgroundColor: colors.white, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 14, gap: 4 },
  tarjetaTitulo: { fontSize: 14, fontWeight: "900", color: colors.text, marginBottom: 4 },
  fila: { flexDirection: "row", justifyContent: "space-between", gap: 10, paddingVertical: 3 },
  filaEtiqueta: { flex: 1, fontSize: 13, color: colors.textSoft },
  filaValor: { fontSize: 13, fontWeight: "800", color: colors.text },
  alerta: { flexDirection: "row", gap: 10, alignItems: "flex-start", backgroundColor: colors.white, borderRadius: 12, borderWidth: 1, padding: 12 },
  alertaTitulo: { fontSize: 13, fontWeight: "800" },
  alertaDetalle: { fontSize: 12, color: colors.textSoft },
  vacio: { fontSize: 13, color: colors.textMuted },
  pie: { fontSize: 11, color: colors.textMuted, textAlign: "center", marginTop: 4 },
  error: { color: colors.danger, fontWeight: "700" },
});
