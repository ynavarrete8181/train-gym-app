import { useEffect, useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppHeader from "../../../components/common/AppHeader";
import AppButton from "../../../components/common/AppButton";
import AppInput from "../../../components/common/AppInput";
import LoadingView from "../../../components/common/LoadingView";
import { normalizeApiError } from "../../../services/apiClient";
import { colors } from "../../../styles/colors";
import { getScreenBottomPadding } from "../../../styles/layout";
import { PagosCobroEditor, usePagosCobro } from "../components/PagosCobroEditor";
import ResultadoCobro from "../components/ResultadoCobro";
import { cobrarGrupo, obtenerCuentasAbiertas } from "../services/recepcionVentasService";
import { agruparPorResponsable, conceptoCuenta, saldoDe, textoCongelacion } from "../utils/cuentas";
import { dinero } from "../utils/dinero";

/**
 * Cobro de un tutor (como CobroTutorDialog de la web): todas las cuentas que tiene
 * a cargo se pagan en una sola operación; las que se desmarcan quedan pendientes.
 */
export default function CobroTutorPage() {
  const { responsable } = useLocalSearchParams();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [grupo, setGrupo] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [desmarcadas, setDesmarcadas] = useState([]);
  const [observaciones, setObservaciones] = useState("");
  const [observacionesAuto, setObservacionesAuto] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState(null);

  useEffect(() => {
    let vigente = true;
    obtenerCuentasAbiertas()
      .then((lista) => {
        if (!vigente) return;
        const encontrado = agruparPorResponsable(lista).find((i) => i.tipo === "grupo" && String(i.responsable_persona_id) === String(responsable));
        if (encontrado) setGrupo(encontrado); else setError("Este tutor ya no tiene cuentas pendientes.");
      })
      .catch((e) => { if (vigente) setError(normalizeApiError(e, "No se pudieron cargar las cuentas.")); })
      .finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, [responsable]);

  const elegidas = useMemo(() => (grupo?.cuentas || []).filter((c) => !desmarcadas.includes(c.id)), [grupo, desmarcadas]);
  const saldoCobro = Math.round(elegidas.reduce((t, c) => t + saldoDe(c), 0) * 100) / 100;
  const cobro = usePagosCobro(saldoCobro);
  const observacionSugerida = grupo && elegidas.length
    ? `Cobro pagado por el tutor ${grupo.responsable_nombre}: ${elegidas.map((c) => `${c.cliente_nombre} ${c.numero} (${dinero(saldoDe(c))})`).join("; ")}. Total ${dinero(saldoCobro)}${cobro.metodosTexto ? `. Pago: ${cobro.metodosTexto}` : ""}.`
    : "";
  const observacionesVista = observacionesAuto ? observacionSugerida : observaciones;

  if (cargando) return <LoadingView message="Cargando las cuentas del tutor..." />;

  const alternar = (id) => setDesmarcadas((actual) => (actual.includes(id) ? actual.filter((x) => x !== id) : [...actual, id]));

  const cobrar = async () => {
    setError("");
    if (!elegidas.length) return setError("Elige al menos una cuenta para cobrar.");
    const problema = cobro.errorPagos();
    if (problema) return setError(problema);
    const pagos = cobro.pagosParaEnviar();
    setEnviando(true);
    try {
      const respuesta = await cobrarGrupo({ responsablePersonaId: grupo.responsable_persona_id, ventaIds: elegidas.map((c) => c.id), observaciones: observacionesVista || null, pagos });
      setResultado({ respuesta, pagos, metodosTexto: cobro.metodosTexto });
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
        <ResultadoCobro venta={{ estado: Number(resultado.respuesta?.saldo_pendiente || 0) > 0 ? "PARCIAL" : "PAGADA", numero: resultado.respuesta?.codigo_cobro }}
          pagos={resultado.pagos} metodosTexto={resultado.metodosTexto} saldoAnterior={saldoCobro}
          nota={`Pagado por ${resultado.respuesta?.responsable_nombre || grupo?.responsable_nombre}. Cada cuenta queda pagada por separado; el recibo del cobro se descarga desde la web.`} />
        <AppButton mode="contained" onPress={() => router.back()}>Volver a las cuentas</AppButton>
      </ScrollView>
    </View>;
  }

  return (
    <View style={styles.root}>
      <AppHeader showBack title="Cobro al tutor" subtitle={grupo?.responsable_nombre} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={contenido}>
          {grupo ? <>
            <Text style={styles.muted}>Un solo pago para todas las cuentas a su cargo. Cada membresía queda pagada y activa por separado.</Text>
            <View style={styles.card}>
              <Text style={styles.titulo}>Cuentas a cobrar</Text>
              {grupo.cuentas.map((c) => {
                const marcada = !desmarcadas.includes(c.id);
                return <Pressable key={c.id} onPress={() => alternar(c.id)} style={styles.fila} accessibilityRole="checkbox" accessibilityState={{ checked: marcada }}>
                  <MaterialCommunityIcons name={marcada ? "checkbox-marked" : "checkbox-blank-outline"} size={24} color={marcada ? colors.primaryStrong : colors.textMuted} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.nombre}>{c.cliente_nombre}{Number(c.cliente_persona_id) === Number(grupo.responsable_persona_id) ? " (tutor)" : ""}</Text>
                    <Text style={styles.meta} numberOfLines={2}>{c.numero} · {conceptoCuenta(c)}</Text>
                    {textoCongelacion(c) ? <Text style={styles.congelada}>{textoCongelacion(c)}</Text> : null}
                  </View>
                  <Text style={styles.valor}>{dinero(saldoDe(c))}</Text>
                </Pressable>;
              })}
              <View style={styles.total}><Text style={styles.titulo}>Total</Text><Text style={styles.totalValor}>{dinero(saldoCobro)}</Text></View>
              {elegidas.length < grupo.cuentas.length ? <Text style={styles.info}>Las cuentas sin marcar quedan pendientes para otro cobro.</Text> : null}
            </View>
            <Text style={styles.titulo}>Método de pago</Text>
            <PagosCobroEditor cobro={cobro} saldoCobro={saldoCobro} />
            <AppInput label="Observaciones" value={observacionesVista} multiline onChangeText={(v) => { setObservaciones(v); setObservacionesAuto(false); }} />
            <Text style={styles.meta}>Se arma con el detalle del cobro; puedes editarla.</Text>
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <AppButton mode="contained" onPress={cobrar} loading={enviando}
              disabled={enviando || !elegidas.length || cobro.totalPagos <= 0 || cobro.excedentePagos > 0}>Cobrar {dinero(cobro.totalPagos)}</AppButton>
          </> : <Text style={styles.error}>{error}</Text>}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, gap: 12 },
  card: { backgroundColor: colors.white, borderRadius: 18, borderWidth: 1, borderColor: colors.border, padding: 14, gap: 8 },
  titulo: { fontSize: 16, fontWeight: "900", color: colors.text },
  fila: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.border },
  nombre: { fontSize: 14, fontWeight: "800", color: colors.text },
  meta: { fontSize: 11, color: colors.textMuted },
  muted: { fontSize: 13, color: colors.textSoft },
  congelada: { fontSize: 11, color: colors.info, fontWeight: "700" },
  valor: { fontSize: 14, fontWeight: "900", color: colors.text },
  total: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8 },
  totalValor: { fontSize: 20, fontWeight: "900", color: colors.text },
  info: { fontSize: 12, color: colors.info, fontWeight: "700" },
  error: { color: colors.danger, fontWeight: "700" },
});
