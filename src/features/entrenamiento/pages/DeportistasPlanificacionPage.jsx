import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { Text, TextInput } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppAviso from "../../../components/common/AppAviso";
import AppBadge from "../../../components/common/AppBadge";
import AppHeader from "../../../components/common/AppHeader";
import AppInput from "../../../components/common/AppInput";
import AppSegmentedSelector from "../../../components/common/AppSegmentedSelector";
import EmptyState from "../../../components/common/EmptyState";
import { normalizeApiError } from "../../../services/apiClient";
import { colors } from "../../../styles/colors";
import { getScreenBottomPadding } from "../../../styles/layout";
import { fechaCorta } from "../../../utils/fechas";
import { normalizarTexto } from "../../../utils/texto";
import { planificacionStyles as styles } from "../components/planificacionStyles";
import { obtenerDeportistas } from "../services/planificacionService";

const FILTROS = {
  todos: { label: "Todos", cumple: () => true },
  vigentes: { label: "Con membresía", cumple: (d) => Boolean(d.membresia) },
  sinPlan: { label: "Sin plan propio", cumple: (d) => Boolean(d.membresia) && !d.plan_id },
  pretemporada: { label: "Pretemporada", cumple: (d) => Boolean(d.pretemporada_inicio) },
  sinEntrenador: { label: "Falta entrenador", cumple: (d) => d.requiere_entrenador && !d.entrenador_id },
};

/** Todos los deportistas de quien planifica (como la tabla de Planificación de la web). */
export default function DeportistasPlanificacionPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [deportistas, setDeportistas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const filtroTexto = useDeferredValue(busqueda); // escribir nunca espera a la lista
  const [filtro, setFiltro] = useState("vigentes");

  const cargar = useCallback(async () => {
    try {
      const r = await obtenerDeportistas();
      setDeportistas(r.datos || []);
      setError("");
    } catch (e) {
      setError(normalizeApiError(e, "No se pudieron cargar los deportistas."));
    } finally { setCargando(false); }
  }, []);
  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));

  // Al buscar se busca entre todos, sin que el filtro esconda a nadie.
  const visibles = useMemo(() => {
    const texto = normalizarTexto(filtroTexto.trim());
    return texto ? deportistas.filter((d) => normalizarTexto(`${d.nombre} ${d.codigo_deportista}`).includes(texto)) : deportistas.filter(FILTROS[filtro].cumple);
  }, [deportistas, filtroTexto, filtro]);

  return <View style={styles.root}>
    <AppHeader showBack title="Deportistas" subtitle={cargando && !deportistas.length ? "Cargando…" : `${visibles.length} de ${deportistas.length}`} />
    <FlatList data={visibles} keyExtractor={(d) => String(d.id)} keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.content, { paddingBottom: getScreenBottomPadding(insets.bottom, 24) }]}
      refreshControl={<RefreshControl refreshing={cargando} onRefresh={() => { setCargando(true); cargar(); }} tintColor={colors.accent} />}
      ListHeaderComponent={<View style={{ gap: 10 }}>
        <AppInput label="Buscar deportista" defaultValue="" onChangeText={setBusqueda} autoCorrect={false} autoCapitalize="none" left={<TextInput.Icon icon="magnify" />} />
        {busqueda.trim() ? null : <AppSegmentedSelector compact value={filtro} onChange={setFiltro}
          options={Object.entries(FILTROS).map(([value, f]) => ({ value, label: `${f.label} · ${deportistas.filter(f.cumple).length}` }))} />}
        {error ? <AppAviso tipo="error">{error}</AppAviso> : null}
      </View>}
      ListEmptyComponent={!cargando && !error ? <EmptyState title="Sin deportistas" subtitle="Nadie coincide con esa búsqueda o filtro." icon="account-search-outline" /> : null}
      renderItem={({ item: d }) => <Pressable onPress={() => router.push({ pathname: "/(tabs)/explore/planificacion-deportista", params: { id: d.id } })}
        accessibilityRole="button" accessibilityLabel={`Planificar a ${d.nombre}`} style={({ pressed }) => [styles.tarjeta, pressed && { opacity: 0.85 }]}>
        <View style={styles.fila}>
          <Text style={[styles.nombre, { flex: 1 }]}>{d.nombre}</Text>
          <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textMuted} />
        </View>
        <Text style={styles.meta}>{d.membresia ? `${d.membresia} · hasta ${fechaCorta(d.membresia_fin)}` : "Sin membresía vigente"}</Text>
        <Text style={styles.fuerte}>{d.plan_id ? `${d.plan_nombre}${d.sistema ? ` · ${d.sistema}` : ""}` : "Sin plan propio"}</Text>
        <View style={[styles.fila, { flexWrap: "wrap" }]}>
          {d.pretemporada_inicio ? <AppBadge tone="purple">{d.en_pretemporada ? `Pretemporada hasta ${fechaCorta(d.pretemporada_fin)}` : `Pretemporada desde ${fechaCorta(d.pretemporada_inicio)}`}</AppBadge> : null}
          {d.entrenador ? <AppBadge>Ejecuta {d.entrenador}</AppBadge> : d.requiere_entrenador ? <AppBadge tone="warning">Falta entrenador</AppBadge> : null}
        </View>
      </Pressable>} />
  </View>;
}
