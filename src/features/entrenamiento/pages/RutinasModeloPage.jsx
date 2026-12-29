import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";
import { Text, TextInput } from "react-native-paper";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppAviso from "../../../components/common/AppAviso";
import AppBadge from "../../../components/common/AppBadge";
import AppButton from "../../../components/common/AppButton";
import AppHeader from "../../../components/common/AppHeader";
import AppInput from "../../../components/common/AppInput";
import EmptyState from "../../../components/common/EmptyState";
import { normalizeApiError } from "../../../services/apiClient";
import { colors } from "../../../styles/colors";
import { getScreenBottomPadding } from "../../../styles/layout";
import { normalizarTexto } from "../../../utils/texto";
import DuplicarPlanModal from "../components/DuplicarPlanModal";
import { planificacionStyles as styles } from "../components/planificacionStyles";
import RutinaModeloModal from "../components/RutinaModeloModal";
import { obtenerModelos } from "../services/planificacionService";
import { mesDe, sexoDe } from "../utils/rutina";

const ESTADOS = { BORRADOR: ["Borrador", "warning"], ACTIVO: ["Activa", "success"], PAUSADO: ["Pausada", "purple"] };

/** Rutinas modelo: para la pizarra (todos) o fijas de una membresía y sexo. */
export default function RutinasModeloPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [modelos, setModelos] = useState([]);
  const [catalogos, setCatalogos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const filtroTexto = useDeferredValue(busqueda); // escribir nunca espera a la lista
  const [aviso, setAviso] = useState({ texto: "", tipo: "success" });
  const [modal, setModal] = useState(null);

  const cargar = useCallback(async () => {
    try {
      const r = await obtenerModelos();
      setModelos(r.datos || []);
      setCatalogos(r.meta?.catalogos || {});
    } catch (e) {
      setAviso({ texto: normalizeApiError(e, "No se pudieron cargar las rutinas modelo."), tipo: "error" });
    } finally { setCargando(false); }
  }, []);
  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));

  const visibles = useMemo(() => {
    const texto = normalizarTexto(filtroTexto.trim());
    return texto ? modelos.filter((m) => normalizarTexto(`${m.nombre} ${m.sistema} ${m.membresia_plan_nombre} ${m.objetivo}`).includes(texto)) : modelos;
  }, [modelos, filtroTexto]);
  const armar = (planId) => { setAviso({ texto: "", tipo: "success" }); router.push({ pathname: "/(tabs)/explore/armar-rutina", params: { planId } }); };
  const alGuardar = (modelo, nuevo) => {
    setModal(null);
    if (nuevo) { armar(modelo.id); return; }
    setAviso({ texto: "Rutina modelo actualizada.", tipo: "success" });
    cargar();
  };
  const alDuplicar = (copia) => {
    setModal(null);
    setAviso({ texto: copia.es_modelo ? `«${copia.nombre}» creada. Ajústala con Armar.` : `«${copia.nombre}» quedó en el plan de ${copia.cliente_nombre || "la persona elegida"}. Ajústala en Deportistas.`, tipo: "success" });
    cargar();
  };

  return <View style={styles.root}>
    <AppHeader showBack title="Rutinas" subtitle="Para la pizarra y para cada membresía" />
    <FlatList data={visibles} keyExtractor={(m) => String(m.id)} keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.content, { paddingBottom: getScreenBottomPadding(insets.bottom, 24) }]}
      refreshControl={<RefreshControl refreshing={cargando} onRefresh={() => { setCargando(true); cargar(); }} tintColor={colors.accent} />}
      ListHeaderComponent={<View style={{ gap: 10 }}>
        <AppButton mode="contained" icon="plus" disabled={!catalogos} onPress={() => setModal({ tipo: "form" })}>Nueva rutina modelo</AppButton>
        {modelos.length > 5 ? <AppInput label="Buscar rutina" defaultValue="" onChangeText={setBusqueda} autoCorrect={false} autoCapitalize="none" left={<TextInput.Icon icon="magnify" />} /> : null}
        {aviso.texto ? <AppAviso tipo={aviso.tipo}>{aviso.texto}</AppAviso> : null}
      </View>}
      ListEmptyComponent={!cargando ? <EmptyState title="Sin rutinas modelo" subtitle={busqueda ? "Prueba con otro nombre." : "Crea una para la pizarra o para una membresía."} icon="view-week-outline" /> : null}
      renderItem={({ item: m }) => {
        const [estado, tono] = ESTADOS[m.estado] || [m.estado, "neutral"];
        const armada = Number(m.semanas) > 0;
        return <View style={styles.tarjeta}>
          <View style={styles.fila}>
            <Text style={[styles.nombre, { flex: 1 }]}>{m.nombre}</Text>
            <AppBadge tone={tono}>{estado}</AppBadge>
          </View>
          <Text style={styles.meta}>{[m.sistema || "Sin sistema", m.membresia_plan_nombre || "Pizarra (todos)", sexoDe(m.genero)].join(" · ")}</Text>
          <Text style={styles.fuerte}>{armada ? `${mesDe(m.semanas)} mes(es) · ${m.semanas} sem. · ${m.ejercicios} ejerc.${m.semana_en_curso ? ` · va en la semana ${m.semana_en_curso}` : ""}` : "Sin armar"}</Text>
          {Number(m.copias) ? <Text style={styles.meta}>Copiada a {m.copias} cliente(s)</Text> : null}
          <View style={styles.acciones}>
            <AppButton mode="contained" compact icon="view-week-outline" style={{ flex: 1.3 }} labelStyle={styles.accionTexto} onPress={() => armar(m.id)}>Armar</AppButton>
            <AppButton mode="outlined" compact style={styles.accion} labelStyle={styles.accionTexto} disabled={!armada} onPress={() => setModal({ tipo: "duplicar", modelo: m })}>Duplicar</AppButton>
            <AppButton mode="outlined" compact style={styles.accion} labelStyle={styles.accionTexto} onPress={() => setModal({ tipo: "form", modelo: m })}>Editar</AppButton>
          </View>
        </View>;
      }} />
    {modal?.tipo === "form" ? <RutinaModeloModal modelo={modal.modelo} catalogos={catalogos} onClose={() => setModal(null)} onGuardado={alGuardar} /> : null}
    {modal?.tipo === "duplicar" ? <DuplicarPlanModal origen={modal.modelo} catalogos={catalogos} onClose={() => setModal(null)} onDuplicada={alDuplicar} /> : null}
  </View>;
}
