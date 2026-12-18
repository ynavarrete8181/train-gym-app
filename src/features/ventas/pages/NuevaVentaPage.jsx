import { useEffect, useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text, TextInput } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppHeader from "../../../components/common/AppHeader";
import AppButton from "../../../components/common/AppButton";
import AppInput from "../../../components/common/AppInput";
import AppSegmentedSelector from "../../../components/common/AppSegmentedSelector";
import LoadingView from "../../../components/common/LoadingView";
import { normalizeApiError } from "../../../services/apiClient";
import { colors } from "../../../styles/colors";
import { getScreenBottomPadding } from "../../../styles/layout";
import FormularioPago from "../components/FormularioPago";
import ResultadoCobro from "../components/ResultadoCobro";
import { cobrarVentaNueva, obtenerContextoVenta } from "../services/recepcionVentasService";
import { dinero } from "../utils/dinero";

const CONSUMIDOR_FINAL = { id: null, nombre: "Consumidor final", consumidorFinal: true };
const normalizar = (texto) => String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const hoyEcuador = () => new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10);

/**
 * Venta nueva en el turno propio: productos y pases diarios, a un cliente o a
 * consumidor final. Las membresías y su asignación siguen en la web.
 * Mismas reglas que el POS web (el servidor vuelve a validar todo).
 */
export default function NuevaVentaPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [contexto, setContexto] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [paso, setPaso] = useState("cliente");
  const [cliente, setCliente] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [pestana, setPestana] = useState("PRODUCTO");
  const [carrito, setCarrito] = useState([]);
  const [aviso, setAviso] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState(null);

  useEffect(() => {
    let vigente = true;
    obtenerContextoVenta()
      .then((datos) => { if (vigente) setContexto(datos); })
      .catch((e) => { if (vigente) setError(normalizeApiError(e, "No se pudo preparar la venta.")); })
      .finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, []);

  const clientes = useMemo(() => {
    const q = normalizar(busqueda);
    const lista = contexto?.clientes || [];
    if (!q) return lista.slice(0, 20);
    return lista.filter((c) => [c.nombre, c.identificacion, c.codigo, c.email].some((v) => normalizar(v).includes(q))).slice(0, 30);
  }, [contexto, busqueda]);

  const catalogo = useMemo(() => {
    const q = normalizar(busqueda);
    const base = pestana === "PRODUCTO"
      ? (contexto?.productos || []).filter((p) => Number(p.precio) > 0)
      : (contexto?.planes || []).filter((p) => p.tipo_producto === "PASE_DIARIO" && Number(p.precio) > 0
        && (cliente?.consumidorFinal ? p.permite_consumidor_final : !p.requiere_entrenador));
    return q ? base.filter((p) => [p.nombre, p.codigo, p.categoria].some((v) => normalizar(v).includes(q))) : base;
  }, [contexto, pestana, busqueda, cliente]);

  const total = carrito.reduce((suma, fila) => suma + fila.cantidad * fila.precio_unitario, 0);

  const agregar = (item) => {
    setAviso("");
    if (pestana === "PASE_DIARIO") {
      if (carrito.some((f) => f.tipo === "PASE_DIARIO" && f.referencia_id !== item.id)) return setAviso("En una venta, los pases diarios deben ser del mismo tipo.");
      if (!cliente.consumidorFinal && carrito.some((f) => f.tipo === "PASE_DIARIO")) return setAviso("Desde la app se cobra un pase por cliente para hoy. Para días anteriores usa la web.");
      setCarrito((actual) => [...actual, {
        clave: `PASE-${item.id}-${Date.now()}`, tipo: "PASE_DIARIO", referencia_id: item.id, producto_id: null, membresia_id: null,
        descripcion: cliente.consumidorFinal ? `${item.nombre} · consumidor final` : item.nombre,
        cantidad: 1, precio_unitario: Number(item.precio), fecha_uso: hoyEcuador(), unico: true,
      }]);
      return;
    }
    const stock = item.controla_stock ? Number(item.stock_actual || 0) : Infinity;
    const existente = carrito.find((f) => f.clave === `PRODUCTO-${item.id}`);
    if ((existente?.cantidad || 0) + 1 > stock) return setAviso(`Solo hay ${stock} en stock de ${item.nombre}.`);
    setCarrito((actual) => existente
      ? actual.map((f) => (f.clave === existente.clave ? { ...f, cantidad: f.cantidad + 1 } : f))
      : [...actual, { clave: `PRODUCTO-${item.id}`, tipo: "PRODUCTO", referencia_id: item.id, producto_id: item.id, membresia_id: null, descripcion: item.nombre, cantidad: 1, precio_unitario: Number(item.precio), stock }]);
  };

  const cambiarCantidad = (clave, delta) => {
    setAviso("");
    setCarrito((actual) => actual.flatMap((f) => {
      if (f.clave !== clave) return [f];
      const cantidad = f.cantidad + delta;
      if (cantidad <= 0) return [];
      if (f.unico || cantidad > f.stock) return [f];
      return [{ ...f, cantidad }];
    }));
  };

  const cobrar = async (pago) => {
    setEnviando(true);
    setError("");
    try {
      const detalles = carrito.map(({ clave, unico, stock, ...fila }) => ({ ...fila, total_linea: Math.round(fila.cantidad * fila.precio_unitario * 100) / 100 }));
      setResultado({ venta: await cobrarVentaNueva({ clienteId: cliente.id, detalles, pago }), pago });
    } catch (e) {
      setError(normalizeApiError(e, "No se pudo registrar la venta."));
    } finally {
      setEnviando(false);
    }
  };

  const contenido = [styles.content, { paddingBottom: getScreenBottomPadding(insets.bottom, 24) }];
  if (cargando) return <LoadingView message="Preparando la venta..." />;

  if (resultado) {
    return <View style={styles.root}>
      <AppHeader showBack title="Venta registrada" />
      <ScrollView contentContainerStyle={contenido}>
        <ResultadoCobro venta={resultado.venta} pago={resultado.pago} />
        <AppButton mode="contained" onPress={() => { setResultado(null); setCarrito([]); setCliente(null); setBusqueda(""); setPaso("cliente"); }}>Nueva venta</AppButton>
        <AppButton mode="outlined" onPress={() => router.back()}>Volver a Ventas</AppButton>
      </ScrollView>
    </View>;
  }

  if (!contexto?.turno) {
    return <View style={styles.root}>
      <AppHeader showBack title="Nueva venta" />
      <ScrollView contentContainerStyle={contenido}>
        <Text style={styles.error}>{error || "Abre tu caja para registrar ventas."}</Text>
        <AppButton mode="contained" onPress={() => router.replace("/(tabs)/explore/ventas-caja")}>Abrir caja</AppButton>
      </ScrollView>
    </View>;
  }

  const volver = paso === "cliente" ? undefined : () => { setAviso(""); setError(""); setBusqueda(""); setPaso(paso === "pago" ? "carrito" : "cliente"); };
  const subtitulo = paso === "cliente" ? `${contexto.turno.caja_nombre} · ${contexto.turno.sede_nombre}` : cliente?.nombre;

  return (
    <View style={styles.root}>
      <AppHeader showBack title={paso === "pago" ? "Cobrar venta" : "Nueva venta"} subtitle={subtitulo} onBack={volver} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={contenido}>
          {paso === "cliente" ? <>
            <Text style={styles.titulo}>¿A quién le vendes?</Text>
            <AppInput label="Buscar cliente, cédula o código" value={busqueda} onChangeText={setBusqueda} left={<TextInput.Icon icon="magnify" />} />
            <Fila icono="receipt" titulo="Consumidor final" detalle="Productos o pase diario sin registrar cliente" punteada
              onPress={() => { setCliente(CONSUMIDOR_FINAL); setBusqueda(""); setPaso("carrito"); }} />
            {clientes.map((c) => <Fila key={c.id} icono="account-outline" titulo={c.nombre} detalle={[c.identificacion, c.codigo].filter(Boolean).join(" · ")}
              onPress={() => { setCliente(c); setBusqueda(""); setPaso("carrito"); }} />)}
          </> : null}

          {paso === "carrito" ? <>
            <AppSegmentedSelector options={[{ value: "PRODUCTO", label: "Productos" }, { value: "PASE_DIARIO", label: "Pase diario" }]}
              value={pestana} onChange={(v) => { setPestana(v); setBusqueda(""); setAviso(""); }} compact />
            <AppInput label={pestana === "PRODUCTO" ? "Buscar producto" : "Buscar pase"} value={busqueda} onChangeText={setBusqueda} left={<TextInput.Icon icon="magnify" />} />
            {catalogo.length ? <View style={styles.grid}>
              {catalogo.map((item) => <Pressable key={`${pestana}-${item.id}`} onPress={() => agregar(item)} style={({ pressed }) => [styles.item, pressed && { opacity: 0.8 }]} accessibilityRole="button">
                <MaterialCommunityIcons name={pestana === "PRODUCTO" ? "package-variant-closed" : "ticket-confirmation-outline"} size={24} color={colors.textSoft} />
                <Text style={styles.itemNombre} numberOfLines={2}>{item.nombre}</Text>
                <Text style={styles.itemPrecio}>{dinero(item.precio)}</Text>
                {pestana === "PRODUCTO" && item.controla_stock ? <Text style={styles.meta}>Stock {Number(item.stock_actual || 0)}</Text> : null}
                {pestana === "PRODUCTO" && item.controla_stock && Number(item.stock_actual || 0) <= 0
                  ? <Text style={styles.sinStock}>Sin stock</Text>
                  : <Text style={styles.agregar}>+ Agregar</Text>}
              </Pressable>)}
            </View> : <Text style={styles.muted}>{pestana === "PASE_DIARIO" && cliente?.consumidorFinal ? "No hay pases habilitados para consumidor final." : "No hay ítems disponibles."}</Text>}
            {aviso ? <Text style={styles.aviso}>{aviso}</Text> : null}

            <View style={styles.card}>
              <Text style={styles.titulo}>Carrito</Text>
              {carrito.length ? carrito.map((f) => <View key={f.clave} style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.lineaNombre}>{f.descripcion}</Text>
                  <Text style={styles.meta}>{dinero(f.precio_unitario)} c/u{f.fecha_uso ? ` · uso hoy` : ""}</Text>
                </View>
                <Pressable onPress={() => cambiarCantidad(f.clave, -1)} style={styles.btnCant} accessibilityLabel="Quitar uno"><MaterialCommunityIcons name="minus" size={18} color={colors.text} /></Pressable>
                <Text style={styles.cantidad}>{f.cantidad}</Text>
                <Pressable onPress={() => cambiarCantidad(f.clave, 1)} style={styles.btnCant} accessibilityLabel="Agregar uno"><MaterialCommunityIcons name="plus" size={18} color={colors.text} /></Pressable>
              </View>) : <Text style={styles.muted}>Toca un producto o pase para agregarlo.</Text>}
              <View style={styles.separador} />
              <View style={styles.row}><Text style={styles.fuerte}>Total</Text><Text style={styles.total}>{dinero(total)}</Text></View>
            </View>
            <AppButton mode="contained" disabled={!carrito.length} onPress={() => { setError(""); setPaso("pago"); }}>Cobrar {dinero(total)}</AppButton>
          </> : null}

          {paso === "pago" ? <>
            <View style={styles.card}>
              {carrito.map((f) => <View key={f.clave} style={styles.row}>
                <Text style={[styles.muted, { flex: 1 }]}>{f.cantidad} × {f.descripcion}</Text>
                <Text style={styles.valor}>{dinero(f.cantidad * f.precio_unitario)}</Text>
              </View>)}
              <View style={styles.separador} />
              <View style={styles.row}><Text style={styles.fuerte}>Total</Text><Text style={styles.total}>{dinero(total)}</Text></View>
            </View>
            <FormularioPago total={Math.round(total * 100) / 100} enviando={enviando} error={error} onCobrar={cobrar} />
          </> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function Fila({ icono, titulo, detalle, punteada, onPress }) {
  return <Pressable onPress={onPress} style={({ pressed }) => [styles.fila, punteada && styles.punteada, pressed && { opacity: 0.85 }]} accessibilityRole="button">
    <View style={styles.icono}><MaterialCommunityIcons name={icono} size={20} color={colors.primaryStrong} /></View>
    <View style={{ flex: 1 }}>
      <Text style={styles.lineaNombre}>{titulo}</Text>
      {detalle ? <Text style={styles.meta}>{detalle}</Text> : null}
    </View>
    <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textMuted} />
  </Pressable>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, gap: 12 },
  titulo: { fontSize: 17, fontWeight: "900", color: colors.text },
  card: { backgroundColor: colors.white, borderRadius: 18, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 10 },
  fila: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 12 },
  punteada: { borderStyle: "dashed", borderColor: colors.primaryStrong },
  icono: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primaryPale, alignItems: "center", justifyContent: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  item: { width: "48%", flexGrow: 1, backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 12, gap: 4, alignItems: "center" },
  itemNombre: { fontSize: 13, fontWeight: "800", color: colors.text, textAlign: "center" },
  itemPrecio: { fontSize: 15, fontWeight: "900", color: colors.text },
  agregar: { fontSize: 12, fontWeight: "900", color: colors.primaryStrong },
  sinStock: { fontSize: 12, fontWeight: "900", color: colors.textMuted },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  lineaNombre: { fontSize: 14, fontWeight: "800", color: colors.text },
  meta: { fontSize: 11, color: colors.textMuted },
  muted: { color: colors.textSoft, fontSize: 13 },
  valor: { color: colors.text, fontWeight: "700" },
  fuerte: { flex: 1, color: colors.text, fontWeight: "900", fontSize: 15 },
  total: { color: colors.text, fontWeight: "900", fontSize: 20 },
  separador: { height: 1, backgroundColor: colors.border },
  btnCant: { width: 32, height: 32, borderRadius: 10, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  cantidad: { minWidth: 22, textAlign: "center", fontWeight: "900", color: colors.text },
  aviso: { color: colors.warning, fontWeight: "700" },
  error: { color: colors.danger, fontWeight: "700" },
});
