import { useCallback, useEffect, useState } from "react";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import { Text, TextInput } from "react-native-paper";
import { useFocusEffect } from "expo-router";
import * as Sharing from "expo-sharing";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppHeader from "../../../components/common/AppHeader";
import AppInput from "../../../components/common/AppInput";
import AppButton from "../../../components/common/AppButton";
import AppModal from "../../../components/common/AppModal";
import EmptyState from "../../../components/common/EmptyState";
import { normalizeApiError } from "../../../services/apiClient";
import { colors } from "../../../styles/colors";
import { getScreenBottomPadding } from "../../../styles/layout";
import { anularVentaPagada, descargarComprobantePdf, enviarWhatsApp, historialWhatsApp, listarComprobantes, reenviarComprobante } from "../services/comprobantesService";
import { dinero } from "../utils/dinero";

/*
 * Comprobantes como en la web (VentasCatalogo tipo «comprobantes» y EnviarWhatsAppDialog):
 * ver el PDF, reenviar por correo y enviar por WhatsApp (solo comprobantes emitidos),
 * y anular una venta cobrada si el rol lo permite y la venta es anulable.
 */
const ESTADOS = { BORRADOR: "Borrador", EMITIDO: "Emitido", ANULADO: "Anulado" };
const ESTADOS_WA = { PROCESANDO: "Enviando", ENVIADO: "Enviado", ENTREGADO: "Entregado", LEIDO: "Leído", ERROR: "No enviado" };
const fechaHora = (valor) => (valor ? new Date(String(valor).replace(" ", "T")).toLocaleString("es-EC", { dateStyle: "short", timeStyle: "short" }) : "");

export default function ComprobantesPage() {
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({});
  const [busqueda, setBusqueda] = useState("");
  const [cargando, setCargando] = useState(true);
  const [aviso, setAviso] = useState({ texto: "", tipo: "ok" });
  const [ocupado, setOcupado] = useState(null);
  const [whatsapp, setWhatsapp] = useState(null);
  const [telefono, setTelefono] = useState("");
  const [historial, setHistorial] = useState([]);
  const [ventaAnular, setVentaAnular] = useState(null);
  const [motivo, setMotivo] = useState("");

  const cargar = useCallback(async (texto = busqueda, pagina = 1) => {
    setCargando(true);
    try {
      const r = await listarComprobantes({ busqueda: texto.trim(), page: pagina });
      setItems((actual) => (pagina === 1 ? r.items : [...actual, ...r.items]));
      setMeta(r.meta);
    } catch (e) {
      setAviso({ texto: normalizeApiError(e, "No se pudieron cargar los comprobantes."), tipo: "error" });
    } finally {
      setCargando(false);
    }
  }, [busqueda]);

  useFocusEffect(useCallback(() => { cargar(busqueda, 1); }, [])); // eslint-disable-line react-hooks/exhaustive-deps
  // Busca al dejar de escribir.
  useEffect(() => {
    const t = setTimeout(() => { cargar(busqueda, 1); }, 400);
    return () => clearTimeout(t);
  }, [busqueda]); // eslint-disable-line react-hooks/exhaustive-deps

  const puedeAnular = Boolean(meta?.catalogos?.puede_anular_pagadas);
  const hayMas = Number(meta.pagina_actual || 1) < Number(meta.ultima_pagina || 1);

  const verPdf = async (item) => {
    setOcupado(`pdf-${item.id}`);
    try {
      const uri = await descargarComprobantePdf(item.venta_id, item.numero || item.venta_numero);
      await Sharing.shareAsync(uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf", dialogTitle: `Comprobante ${item.numero}` });
    } catch (e) {
      setAviso({ texto: normalizeApiError(e, "No se pudo abrir el comprobante."), tipo: "error" });
    } finally {
      setOcupado(null);
    }
  };

  const reenviar = async (item) => {
    setOcupado(`mail-${item.id}`);
    try {
      const r = await reenviarComprobante(item.id);
      setAviso({ texto: r?.correo_destino ? `Comprobante reenviado a ${r.correo_destino}` : "Comprobante reenviado correctamente", tipo: "ok" });
      cargar(busqueda, 1);
    } catch (e) {
      setAviso({ texto: normalizeApiError(e, "No se pudo reenviar el comprobante"), tipo: "error" });
    } finally {
      setOcupado(null);
    }
  };

  const abrirWhatsApp = (item) => {
    setWhatsapp(item);
    setTelefono(item.cliente_telefono || "");
    setHistorial([]);
    historialWhatsApp(item.id).then(setHistorial).catch(() => setHistorial([]));
  };
  const enviarPorWhatsApp = async () => {
    setOcupado("wa");
    try {
      const r = await enviarWhatsApp(whatsapp.id, telefono.trim());
      setAviso({ texto: `Comprobante ${whatsapp.numero} enviado por WhatsApp a ${r?.telefono_destino || telefono}.`, tipo: "ok" });
      setWhatsapp(null);
      cargar(busqueda, 1);
    } catch (e) {
      setAviso({ texto: normalizeApiError(e, "No se pudo enviar el comprobante por WhatsApp."), tipo: "error" });
      setWhatsapp(null);
    } finally {
      setOcupado(null);
    }
  };

  const anular = async () => {
    if (motivo.trim().length < 8) return;
    setOcupado("anular");
    try {
      const r = await anularVentaPagada(ventaAnular.venta_id, motivo.trim());
      const devolucion = r?.devolucion || {};
      const devuelto = (devolucion.pagos || []).map((p) => `${String(p.metodo_pago).toLowerCase()} ${dinero(p.monto)}`).join(", ");
      setAviso({ texto: `Venta ${ventaAnular.venta_numero} anulada.${devuelto ? ` Devolución: ${devuelto}.` : ""}${devolucion.inventario_revertido ? " El inventario regresó al stock." : ""}`, tipo: "ok" });
      setVentaAnular(null);
      setMotivo("");
      cargar(busqueda, 1);
    } catch (e) {
      setAviso({ texto: normalizeApiError(e, "No se pudo anular la venta."), tipo: "error" });
      setVentaAnular(null);
    } finally {
      setOcupado(null);
    }
  };

  return (
    <View style={styles.root}>
      <AppHeader showBack title="Comprobantes" subtitle={`${meta.total ?? items.length} comprobantes`} />
      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={[styles.content, { paddingBottom: getScreenBottomPadding(insets.bottom, 24) }]}
        refreshControl={<RefreshControl refreshing={cargando} onRefresh={() => cargar(busqueda, 1)} tintColor={colors.accent} />}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={<View style={{ gap: 10, marginBottom: 6 }}>
          <AppInput label="Buscar comprobante, venta o cliente" value={busqueda} onChangeText={setBusqueda} autoCorrect={false} autoCapitalize="none" left={<TextInput.Icon icon="magnify" />} />
          {aviso.texto ? <Text style={aviso.tipo === "ok" ? styles.ok : styles.error}>{aviso.texto}</Text> : null}
        </View>}
        ListEmptyComponent={!cargando ? <EmptyState title="Sin comprobantes" subtitle={busqueda ? "Prueba con otro dato." : "Aún no hay comprobantes."} icon="receipt" /> : null}
        ListFooterComponent={hayMas ? <AppButton mode="outlined" onPress={() => cargar(busqueda, Number(meta.pagina_actual || 1) + 1)} loading={cargando}>Ver más</AppButton> : null}
        renderItem={({ item }) => {
          const emitido = String(item.estado || "").toUpperCase() === "EMITIDO";
          return <View style={styles.tarjeta}>
            <View style={styles.fila}>
              <View style={{ flex: 1 }}>
                <Text style={styles.numero}>{item.numero}</Text>
                <Text style={styles.nombre}>{item.cliente_nombre || "Consumidor final"}</Text>
              </View>
              <Text style={[styles.chip, item.estado === "ANULADO" && styles.chipAnulado, emitido && styles.chipEmitido]}>{ESTADOS[item.estado] || item.estado}</Text>
            </View>
            <Text style={styles.meta} numberOfLines={2}>{item.venta_numero} · {item.concepto}</Text>
            {item.pagador_nombre ? <Text style={styles.meta}>Pagado por {item.pagador_nombre}{item.codigo_cobro ? ` · ${item.codigo_cobro}` : ""}</Text> : null}
            <View style={styles.fila}>
              <Text style={styles.meta}>{fechaHora(item.emitido_at || item.created_at)}{item.correo_destino ? ` · correo ${item.correo_destino}` : ""}{item.whatsapp_estado ? ` · WhatsApp ${(ESTADOS_WA[item.whatsapp_estado] || item.whatsapp_estado).toLowerCase()}` : ""}</Text>
              <Text style={styles.total}>{dinero(item.total)}</Text>
            </View>
            <View style={styles.acciones}>
              <AppButton mode="outlined" compact icon="eye-outline" onPress={() => verPdf(item)} loading={ocupado === `pdf-${item.id}`} style={styles.accion} labelStyle={styles.accionTexto}>PDF</AppButton>
              <AppButton mode="outlined" compact icon="email-outline" onPress={() => reenviar(item)} disabled={!emitido || ocupado === `mail-${item.id}`} loading={ocupado === `mail-${item.id}`} style={styles.accion} labelStyle={styles.accionTexto}>Correo</AppButton>
              <AppButton mode="outlined" compact icon="whatsapp" onPress={() => abrirWhatsApp(item)} disabled={!emitido} style={styles.accion} labelStyle={styles.accionTexto} textColor={item.whatsapp_estado === "ERROR" ? colors.danger : "#128C7E"}>WhatsApp</AppButton>
            </View>
            {!emitido && item.estado !== "ANULADO" ? <Text style={styles.meta}>Correo y WhatsApp se habilitan al emitir el comprobante.</Text> : null}
            {puedeAnular && item.anulable ? <AppButton mode="outlined" compact icon="cancel" textColor={colors.danger}
              onPress={() => { setVentaAnular(item); setMotivo(""); }}>Anular venta cobrada</AppButton> : null}
          </View>;
        }}
      />

      <AppModal visible={Boolean(whatsapp)} title="Enviar por WhatsApp" icon="whatsapp"
        subtitle={whatsapp ? `${whatsapp.numero} · ${whatsapp.cliente_nombre || "Cliente"}` : ""} onClose={() => ocupado !== "wa" && setWhatsapp(null)}>
        <Text style={styles.muted}>El cliente recibe el PDF del comprobante en su WhatsApp.</Text>
        <AppInput label="Celular del cliente" placeholder="0991234567" value={telefono} onChangeText={setTelefono} keyboardType="phone-pad" style={{ marginTop: 10 }} />
        <Text style={styles.meta}>{whatsapp?.cliente_telefono ? "Tomado de la ficha del cliente; puedes cambiarlo." : "El cliente no tiene celular registrado: ingrésalo."}</Text>
        {historial.length ? <View style={{ marginTop: 10, gap: 4 }}>
          <Text style={styles.label}>Envíos anteriores</Text>
          {historial.slice(0, 4).map((envio) => <View key={envio.id} style={styles.fila}>
            <View style={{ flex: 1 }}>
              <Text style={styles.metaFuerte}>+{envio.telefono_destino} · {fechaHora(envio.created_at)}</Text>
              {envio.mensaje_error ? <Text style={[styles.meta, { color: colors.danger }]}>{envio.mensaje_error}</Text> : null}
            </View>
            <Text style={[styles.chip, envio.estado === "ERROR" && styles.chipAnulado]}>{ESTADOS_WA[envio.estado] || envio.estado}</Text>
          </View>)}
        </View> : null}
        <View style={styles.acciones}>
          <AppButton mode="outlined" onPress={() => setWhatsapp(null)} disabled={ocupado === "wa"} style={{ flex: 1 }}>Cancelar</AppButton>
          <AppButton mode="contained" icon="whatsapp" onPress={enviarPorWhatsApp} loading={ocupado === "wa"} disabled={ocupado === "wa" || !telefono.trim()} style={{ flex: 1 }} buttonColor={colors.success} textColor={colors.white}>Sí, enviar</AppButton>
        </View>
      </AppModal>

      <AppModal visible={Boolean(ventaAnular)} title="Anular venta cobrada" icon="cancel"
        subtitle={ventaAnular ? `${ventaAnular.venta_numero} · ${ventaAnular.cliente_nombre || "Consumidor final"} · ${dinero(ventaAnular.venta_total)}` : ""}
        onClose={() => ocupado !== "anular" && setVentaAnular(null)}>
        <Text style={styles.muted}>El dinero se devuelve desde tu turno de caja por el mismo método de pago, los productos regresan al stock y a sus lotes, y el comprobante queda anulado. No se puede deshacer.</Text>
        <AppInput label="Motivo" value={motivo} onChangeText={setMotivo} multiline numberOfLines={3} style={{ marginTop: 10 }} />
        <Text style={[styles.meta, motivo.trim().length < 8 && { color: colors.danger }]}>Escribe al menos 8 caracteres.</Text>
        <View style={styles.acciones}>
          <AppButton mode="outlined" onPress={() => setVentaAnular(null)} disabled={ocupado === "anular"} style={{ flex: 1 }}>Cancelar</AppButton>
          <AppButton mode="contained" onPress={anular} loading={ocupado === "anular"} disabled={ocupado === "anular" || motivo.trim().length < 8} style={{ flex: 1 }} buttonColor={colors.success} textColor={colors.white}>Sí, anular y devolver</AppButton>
        </View>
      </AppModal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, gap: 12 },
  tarjeta: { backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 14, gap: 6 },
  fila: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  numero: { fontSize: 13, fontWeight: "900", color: colors.text },
  nombre: { fontSize: 15, fontWeight: "800", color: colors.text },
  meta: { fontSize: 11, color: colors.textMuted, flexShrink: 1 },
  metaFuerte: { fontSize: 12, color: colors.text, fontWeight: "700" },
  muted: { fontSize: 13, color: colors.textSoft },
  label: { fontSize: 12, fontWeight: "800", color: colors.textSoft },
  total: { fontSize: 16, fontWeight: "900", color: colors.text },
  chip: { fontSize: 11, fontWeight: "800", color: "#805b00", backgroundColor: "#fff0c6", borderWidth: 1, borderColor: "#e6c46c", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, overflow: "hidden" },
  chipEmitido: { color: colors.success, backgroundColor: colors.successSoft, borderColor: "rgba(16, 185, 129, 0.35)" },
  chipAnulado: { color: colors.danger, backgroundColor: colors.dangerSoft, borderColor: "rgba(239, 68, 68, 0.35)" },
  acciones: { flexDirection: "row", gap: 8, marginTop: 6 },
  accion: { flex: 1 },
  accionTexto: { fontSize: 11, marginHorizontal: 4 },
  ok: { color: colors.success, fontWeight: "700" },
  error: { color: colors.danger, fontWeight: "700" },
});
