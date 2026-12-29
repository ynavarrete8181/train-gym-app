import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { Text, TextInput } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppAviso from "../../../components/common/AppAviso";
import AppBadge from "../../../components/common/AppBadge";
import AppButton from "../../../components/common/AppButton";
import AppHeader from "../../../components/common/AppHeader";
import AppInput from "../../../components/common/AppInput";
import AppSegmentedSelector from "../../../components/common/AppSegmentedSelector";
import EmptyState from "../../../components/common/EmptyState";
import { normalizeApiError } from "../../../services/apiClient";
import { colors } from "../../../styles/colors";
import { getScreenBottomPadding } from "../../../styles/layout";
import { normalizarTexto } from "../../../utils/texto";
import EjercicioFormModal from "../components/EjercicioFormModal";
import { planificacionStyles as styles } from "../components/planificacionStyles";
import { obtenerEjercicios } from "../services/planificacionService";

const conVideo = (e) => Boolean(e.video_path || e.url_recurso);
const FILTROS = {
  todos: { label: "Todos", cumple: () => true },
  rm: { label: "Se toma RM", cumple: (e) => e.mide_rm },
  sinVideo: { label: "Sin video", cumple: (e) => e.activo && !conVideo(e) },
  inactivos: { label: "Inactivos", cumple: (e) => !e.activo },
};

/** Catálogo de ejercicios: crear, corregir, poner su video y marcar a cuáles se les toma RM. */
export default function EjerciciosPage() {
  const insets = useSafeAreaInsets();
  const [ejercicios, setEjercicios] = useState([]);
  const [listas, setListas] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const filtroTexto = useDeferredValue(busqueda); // escribir nunca espera a la lista
  const [filtro, setFiltro] = useState("todos");
  const [editar, setEditar] = useState(null);
  const [aviso, setAviso] = useState({ texto: "", tipo: "success" });

  const cargar = useCallback(async () => {
    try {
      const r = await obtenerEjercicios();
      setEjercicios(r.datos || []);
      setListas(r.meta?.catalogos?.listas_ejercicio || {});
    } catch (e) {
      setAviso({ texto: normalizeApiError(e, "No se pudieron cargar los ejercicios."), tipo: "error" });
    } finally { setCargando(false); }
  }, []);
  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));

  const visibles = useMemo(() => {
    const texto = normalizarTexto(filtroTexto.trim());
    return ejercicios.filter(FILTROS[filtro].cumple).filter((e) => !texto || normalizarTexto(`${e.nombre} ${e.grupo_muscular} ${e.equipamiento}`).includes(texto));
  }, [ejercicios, filtroTexto, filtro]);

  return <View style={styles.root}>
    <AppHeader showBack title="Ejercicios" subtitle={`${visibles.length} de ${ejercicios.length}`} />
    <FlatList data={visibles} keyExtractor={(e) => String(e.id)} keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.content, { paddingBottom: getScreenBottomPadding(insets.bottom, 24) }]}
      refreshControl={<RefreshControl refreshing={cargando} onRefresh={() => { setCargando(true); cargar(); }} tintColor={colors.accent} />}
      ListHeaderComponent={<View style={{ gap: 10 }}>
        <AppButton mode="contained" icon="plus" disabled={!listas} onPress={() => setEditar({})}>Nuevo ejercicio</AppButton>
        <AppInput label="Buscar ejercicio" defaultValue="" onChangeText={setBusqueda} autoCorrect={false} autoCapitalize="none" left={<TextInput.Icon icon="magnify" />} />
        <AppSegmentedSelector compact value={filtro} onChange={setFiltro} options={Object.entries(FILTROS).map(([value, f]) => ({ value, label: `${f.label} · ${ejercicios.filter(f.cumple).length}` }))} />
        {aviso.texto ? <AppAviso tipo={aviso.tipo}>{aviso.texto}</AppAviso> : null}
      </View>}
      ListEmptyComponent={!cargando ? <EmptyState title="Sin ejercicios" subtitle="Nada coincide con esa búsqueda o filtro." icon="dumbbell" /> : null}
      renderItem={({ item: e }) => <Pressable onPress={() => { setAviso({ texto: "", tipo: "success" }); setEditar(e); }} accessibilityRole="button" accessibilityLabel={`Editar ${e.nombre}`} style={[styles.tarjeta, styles.fila, !e.activo && { opacity: 0.6 }]}>
        <View style={{ flex: 1, gap: 5 }}>
          <Text style={styles.nombre}>{e.nombre}</Text>
          <Text style={styles.meta}>{[e.grupo_muscular, e.equipamiento, e.tipo_entrenamiento].filter(Boolean).join(" · ")}</Text>
          <View style={[styles.fila, { flexWrap: "wrap" }]}>
            {e.mide_rm ? <AppBadge tone="primary">Se toma RM</AppBadge> : null}
            <AppBadge tone={conVideo(e) ? "success" : "neutral"}>{conVideo(e) ? "Con video" : "Sin video"}</AppBadge>
            {e.activo ? null : <AppBadge tone="danger">Inactivo</AppBadge>}
          </View>
        </View>
        <MaterialCommunityIcons name="pencil-outline" size={19} color={colors.muted} />
      </Pressable>} />
    {editar ? <EjercicioFormModal ejercicio={editar} listas={listas} onClose={() => setEditar(null)}
      onGuardado={(mensaje) => { setEditar(null); setAviso({ texto: mensaje, tipo: "success" }); cargar(); }} /> : null}
  </View>;
}
