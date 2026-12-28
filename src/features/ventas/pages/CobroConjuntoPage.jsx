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
import { PagosCobroEditor, usePagosCobro } from "../components/PagosCobroEditor";
import ResultadoCobro from "../components/ResultadoCobro";
import { cobrarGrupo, obtenerCuentasAbiertas, obtenerRenovacionesPorAdelantar } from "../services/recepcionVentasService";
import { conceptoCuenta, saldoDe, textoAdelanto } from "../utils/cuentas";
import { dinero } from "../utils/dinero";

const normalizar = (texto) => String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/**
 * Cobro conjunto (como CobroConjuntoDialog de la web): cuentas de distintos clientes
 * pagadas con un solo dinero. Mínimo dos cuentas de clientes registrados; el cobro
 * queda a nombre de quien paga y cada cuenta queda pagada por separado. También se agregan
 * renovaciones por adelantado: su cuenta se crea al confirmar el cobro.
 */
export default function CobroConjuntoPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [cuentas, setCuentas] = useState([]);
  const [adelantos, setAdelantos] = useState([]);
  const [errorAdelantos, setErrorAdelantos] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [seleccion, setSeleccion] = useState([]);
  const [pagadorElegido, setPagadorElegido] = useState(null);
  const [observaciones, setObservaciones] = useState("");
  const [observacionesAuto, setObservacionesAuto] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState(null);

  useEffect(() => {
    let vigente = true;
    obtenerCuentasAbiertas()
      .then((lista) => { if (vigente) setCuentas(lista); })
      .catch((e) => { if (vigente) setError(normalizeApiError(e, "No se pudieron cargar las cuentas.")); })
      .finally(() => { if (vigente) setCargando(false); });
    obtenerRenovacionesPorAdelantar()
      .then((lista) => { if (vigente) setAdelantos(lista); })
      .catch(() => { if (vigente) setErrorAdelantos(true); });
    return () => { vigente = false; };
  }, []);

  // Solo cuentas de clientes registrados: el pagador debe ser una persona identificada.
  const disponibles = useMemo(() => [...cuentas, ...adelantos].filter((c) => c.cliente_persona_id), [cuentas, adelantos]);
  const elegidas = useMemo(() => seleccion.map((id) => disponibles.find((c) => c.id === id)).filter(Boolean), [seleccion, disponibles]);
  const pagadores = useMemo(() => {
    const vistos = new Map();
    elegidas.forEach((c) => { if (!vistos.has(c.cliente_persona_id)) vistos.set(c.cliente_persona_id, c.cliente_nombre); });
    return [...vistos].map(([id, nombre]) => ({ id, nombre }));
  }, [elegidas]);
  // Si quien pagaba ya no está entre las cuentas elegidas, se propone el primero (como la web).
  const pagador = pagadores.find((p) => Number(p.id) === Number(pagadorElegido)) || pagadores[0] || null;

  const texto = normalizar(busqueda.trim());
  const resultados = texto.length < 2 ? [] : disponibles
    .filter((c) => !seleccion.includes(c.id))
    .filter((c) => [c.cliente_nombre, c.cliente_identificacion, c.codigo_deportista, c.numero].some((v) => normalizar(v).includes(texto)))
    .slice(0, 8);

  const conAdelanto = elegidas.some((c) => c.por_adelantado);
  const saldoCobro = Math.round(elegidas.reduce((t, c) => t + saldoDe(c), 0) * 100) / 100;
  const cobro = usePagosCobro(saldoCobro);
  const observacionSugerida = pagador && elegidas.length > 1
    ? `Cobro conjunto pagado por ${pagador.nombre}: ${elegidas.map((c) => `${c.cliente_nombre} ${c.numero} (${dinero(saldoDe(c))})`).join("; ")}. Total ${dinero(saldoCobro)}${cobro.metodosTexto ? `. Pago: ${cobro.metodosTexto}` : ""}.`
    : "";
  const observacionesVista = observacionesAuto ? observacionSugerida : observaciones;

  if (cargando) return <LoadingView message="Cargando las cuentas abiertas..." />;

  const agregar = (cuenta) => { setSeleccion((actual) => [...actual, cuenta.id]); setBusqueda(""); };
  const quitar = (id) => setSeleccion((actual) => actual.filter((x) => x !== id));

  const cobrar = async () => {
    setError("");
    if (elegidas.length < 2) return setError("Agrega al menos dos cuentas para un cobro conjunto.");
    const problema = cobro.errorPagos();
    if (problema) return setError(problema);
    if (conAdelanto && cobro.totalPagos < saldoCobro) return setError(`Un cobro con renovaciones por adelantado se paga completo: el total es ${dinero(saldoCobro)}.`);
    const pagos = cobro.pagosParaEnviar();
    setEnviando(true);
    try {
      const respuesta = await cobrarGrupo({ conjunto: true, responsablePersonaId: Number(pagador.id), ventaIds: elegidas.filter((c) => !c.por_adelantado).map((c) => c.id), cuotaIds: elegidas.filter((c) => c.por_adelantado).map((c) => c.cuota_id), observaciones: observacionesVista || null, pagos });
      setResultado({ respuesta, pagos, metodosTexto: cobro.metodosTexto });
    } catch (e) {
      setError(normalizeApiError(e, "No se pudo registrar el cobro conjunto."));
    } finally {
      setEnviando(false);
    }
  };

  const contenido = [styles.content, { paddingBottom: getScreenBottomPadding(insets.bottom, 24) }];

  if (resultado) {
    return <View style={styles.root}>
      <AppHeader showBack title="Cobro registrado" />
      <ScrollView contentContainerStyle={contenido}>
        <ResultadoCobro venta={{ estado: Number(resultado.respuesta?.saldo_pendiente || 0) > 0 ? "PARCIAL" : "PAGADA", numero: resultado.respuesta?.codigo_cobro }}
          pagos={resultado.pagos} metodosTexto={resultado.metodosTexto} saldoAnterior={saldoCobro}
          nota={`Cobro conjunto pagado por ${resultado.respuesta?.responsable_nombre || pagador?.nombre}. Cada cuenta queda pagada por separado; el recibo del cobro se descarga desde la web.`} />
        <AppButton mode="contained" onPress={() => router.back()}>Volver a las cuentas</AppButton>
      </ScrollView>
    </View>;
  }

  return (
    <View style={styles.root}>
      <AppHeader showBack title="Cobro conjunto" subtitle="Un solo pago para varios clientes" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={contenido}>
          <Text style={styles.muted}>Un solo pago para cuentas de varios clientes (pareja, familia, amigos). Cada membresía queda pagada y activa por separado.</Text>
          <AppInput label="Agregar cuenta" placeholder="Nombre, identificación o número de cuenta" value={busqueda} onChangeText={setBusqueda}
            autoCorrect={false} autoCapitalize="none" left={<TextInput.Icon icon="magnify" />} />
          {texto.length >= 2 ? <View style={styles.card}>
            {resultados.length ? resultados.map((c) => <Pressable key={c.id} onPress={() => agregar(c)} style={styles.fila} accessibilityRole="button">
              <View style={{ flex: 1 }}>
                <Text style={styles.nombre}>{c.cliente_nombre}</Text>
                <Text style={styles.meta} numberOfLines={1}>{c.numero} · {conceptoCuenta(c)}</Text>
                {c.por_adelantado ? <Text style={styles.adelanto}>{textoAdelanto(c)}</Text> : null}
              </View>
              <Text style={styles.valor}>{dinero(saldoDe(c))}</Text>
              <MaterialCommunityIcons name="plus-circle-outline" size={22} color={colors.primaryStrong} />
            </Pressable>) : <Text style={styles.meta}>No hay cuentas abiertas ni renovaciones por adelantar con ese dato.</Text>}
          </View> : null}

          <Text style={styles.titulo}>Cuentas a cobrar</Text>
          {elegidas.length ? <View style={styles.card}>
            {elegidas.map((c) => <Pressable key={c.id} onPress={() => quitar(c.id)} style={styles.fila} accessibilityRole="checkbox" accessibilityState={{ checked: true }}>
              <MaterialCommunityIcons name="checkbox-marked" size={24} color={colors.primaryStrong} />
              <View style={{ flex: 1 }}>
                <Text style={styles.nombre}>{c.cliente_nombre}</Text>
                <Text style={styles.meta} numberOfLines={1}>{c.numero} · {conceptoCuenta(c)}</Text>
                {c.por_adelantado ? <Text style={styles.adelanto}>{textoAdelanto(c)}</Text> : null}
              </View>
              <Text style={styles.valor}>{dinero(saldoDe(c))}</Text>
            </Pressable>)}
          </View> : <Text style={styles.info}>Busca y agrega la cuenta de cada cliente que entra en este pago.</Text>}
          {conAdelanto ? <Text style={styles.info}>La cuenta por adelantado se crea al confirmar el cobro y se paga completa. El período se activa solo el día que empieza.</Text> : null}
          {errorAdelantos ? <Text style={styles.alerta}>No se pudieron consultar las renovaciones por adelantar. Las cuentas abiertas sí se pueden cobrar.</Text> : null}
          {elegidas.length === 1 ? <Text style={styles.alerta}>Agrega al menos otra cuenta. Si paga una sola persona, cóbrala desde Cuentas por cobrar.</Text> : null}

          {pagadores.length ? <>
            <Text style={styles.label}>¿Quién realiza el pago?</Text>
            <AppSegmentedSelector options={pagadores.map((p) => ({ value: p.id, label: p.nombre }))} value={pagador?.id} onChange={setPagadorElegido} horizontal={false} columns={1} compact />
            <Text style={styles.meta}>El cobro y el comprobante quedan a nombre de esta persona.</Text>
          </> : null}

          <View style={styles.totalFila}><Text style={styles.titulo}>Total</Text><Text style={styles.totalValor}>{dinero(saldoCobro)}</Text></View>

          {elegidas.length > 1 ? <>
            <Text style={styles.titulo}>Método de pago</Text>
            <PagosCobroEditor cobro={cobro} saldoCobro={saldoCobro} />
            <AppInput label="Observaciones" value={observacionesVista} multiline onChangeText={(v) => { setObservaciones(v); setObservacionesAuto(false); }} />
            <Text style={styles.meta}>Se arma con el detalle del cobro; puedes editarla.</Text>
          </> : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <AppButton mode="contained" onPress={cobrar} loading={enviando}
            disabled={enviando || elegidas.length < 2 || !pagador || cobro.totalPagos <= 0 || cobro.excedentePagos > 0}>Cobrar {dinero(cobro.totalPagos)}</AppButton>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, gap: 12 },
  card: { backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, paddingVertical: 4 },
  fila: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  titulo: { fontSize: 16, fontWeight: "900", color: colors.text },
  label: { fontSize: 12, fontWeight: "800", color: colors.textSoft },
  nombre: { fontSize: 14, fontWeight: "800", color: colors.text },
  meta: { fontSize: 11, color: colors.textMuted },
  adelanto: { fontSize: 11, color: colors.primaryStrong, fontWeight: "800" },
  muted: { fontSize: 13, color: colors.textSoft },
  valor: { fontSize: 14, fontWeight: "900", color: colors.text },
  info: { fontSize: 13, color: colors.info, fontWeight: "700" },
  alerta: { fontSize: 13, color: colors.warning, fontWeight: "700" },
  totalFila: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8 },
  totalValor: { fontSize: 20, fontWeight: "900", color: colors.text },
  error: { color: colors.danger, fontWeight: "700" },
});
