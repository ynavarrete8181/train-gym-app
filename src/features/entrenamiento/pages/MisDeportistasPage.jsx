import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { Text, TextInput } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppAviso from "../../../components/common/AppAviso";
import AppHeader from "../../../components/common/AppHeader";
import AppInput from "../../../components/common/AppInput";
import EmptyState from "../../../components/common/EmptyState";
import { normalizeApiError } from "../../../services/apiClient";
import { colors } from "../../../styles/colors";
import { getScreenBottomPadding } from "../../../styles/layout";
import { normalizarTexto } from "../../../utils/texto";
import { planificacionStyles as styles } from "../components/planificacionStyles";
import { obtenerMisDeportistas } from "../services/ejecutorService";
import { DIA_CORTO } from "../utils/rutina";

const horarioDe = (a) => [
  (a.dia_semana || "").split(",").map((d) => DIA_CORTO[d.trim()] || d.trim()).filter(Boolean).join(", "),
  a.hora_inicio && a.hora_fin ? `${a.hora_inicio.slice(0, 5)} – ${a.hora_fin.slice(0, 5)}` : "",
].filter(Boolean).join(" · ");

/** Quien tiene varios horarios llega una vez por cada uno: se muestra en una sola tarjeta. */
function porDeportista(asignaciones) {
  const mapa = new Map();
  asignaciones.forEach((a) => {
    const d = mapa.get(a.deportista_id) || { id: a.deportista_id, nombre: a.deportista_nombre || a.codigo_deportista || "Sin nombre", codigo: a.codigo_deportista || "", lineas: new Set() };
    const linea = [a.servicio_nombre, a.sede_nombre, horarioDe(a)].filter(Boolean).join(" · ");
    if (linea) d.lineas.add(linea);
    mapa.set(a.deportista_id, d);
  });
  return [...mapa.values()].map((d) => ({ ...d, lineas: [...d.lineas] }));
}

/** Solo los deportistas asignados al entrenador que inició sesión (como en la web). */
export default function MisDeportistasPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [deportistas, setDeportistas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const filtroTexto = useDeferredValue(busqueda);

  const cargar = useCallback(async () => {
    try {
      setDeportistas(porDeportista(await obtenerMisDeportistas()));
      setError("");
    } catch (e) {
      setDeportistas([]);
      setError(normalizeApiError(e, "No se pudieron cargar tus deportistas."));
    } finally { setCargando(false); }
  }, []);
  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));

  const visibles = useMemo(() => {
    const texto = normalizarTexto(filtroTexto.trim());
    return texto ? deportistas.filter((d) => normalizarTexto(`${d.nombre} ${d.codigo}`).includes(texto)) : deportistas;
  }, [deportistas, filtroTexto]);

  return <View style={styles.root}>
    <AppHeader showBack title="Mis deportistas" subtitle={cargando && !deportistas.length ? "Cargando…" : `${deportistas.length} ${deportistas.length === 1 ? "asignado" : "asignados"}`} />
    <FlatList data={visibles} keyExtractor={(d) => String(d.id)} keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.content, { paddingBottom: getScreenBottomPadding(insets.bottom, 24) }]}
      refreshControl={<RefreshControl refreshing={cargando} onRefresh={() => { setCargando(true); cargar(); }} tintColor={colors.accent} />}
      ListHeaderComponent={<View style={{ gap: 10 }}>
        <AppInput label="Buscar deportista" defaultValue="" onChangeText={setBusqueda} autoCorrect={false} autoCapitalize="none" left={<TextInput.Icon icon="magnify" />} />
        {error ? <AppAviso tipo="error">{error}</AppAviso> : null}
      </View>}
      ListEmptyComponent={!cargando && !error ? <EmptyState icon="account-search-outline" title="Sin deportistas"
        subtitle={deportistas.length ? "Nadie coincide con esa búsqueda." : "No tienes deportistas activos asignados."} /> : null}
      renderItem={({ item: d }) => <Pressable onPress={() => router.push({ pathname: "/(tabs)/explore/rutina-deportista", params: { id: d.id, nombre: d.nombre } })}
        accessibilityRole="button" accessibilityLabel={`Ver la rutina de ${d.nombre}`} style={({ pressed }) => [styles.tarjeta, pressed && { opacity: 0.85 }]}>
        <View style={styles.fila}>
          <Text style={[styles.nombre, { flex: 1 }]}>{d.nombre}</Text>
          <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textMuted} />
        </View>
        {d.lineas.length ? d.lineas.map((linea) => <Text key={linea} style={styles.meta}>{linea}</Text>) : <Text style={styles.meta}>Sin horario fijo</Text>}
      </Pressable>} />
  </View>;
}
