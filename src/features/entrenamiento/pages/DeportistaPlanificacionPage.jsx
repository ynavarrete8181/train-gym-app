import { useCallback, useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { Text } from "react-native-paper";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppAviso from "../../../components/common/AppAviso";
import AppButton from "../../../components/common/AppButton";
import AppConfirmacion from "../../../components/common/AppConfirmacion";
import AppHeader from "../../../components/common/AppHeader";
import AppSegmentedSelector from "../../../components/common/AppSegmentedSelector";
import AppSelect from "../../../components/common/AppSelect";
import { normalizeApiError } from "../../../services/apiClient";
import { colors } from "../../../styles/colors";
import { getScreenBottomPadding } from "../../../styles/layout";
import { fechaCorta } from "../../../utils/fechas";
import PlanesDeportista from "../components/PlanesDeportista";
import { planificacionStyles as styles } from "../components/planificacionStyles";
import ProgresoRmDeportista from "../components/ProgresoRmDeportista";
import { asignarEntrenador, obtenerDeportistas } from "../services/planificacionService";

function despuesDePretemporada({ pretemporada_despues: plan, membresia }) {
  if (plan) return `Al terminar vuelve a «${plan}».`;
  return membresia ? "Al terminar vuelve a la rutina de su membresía." : "Al terminar no tendrá plan vigente: prepárale el siguiente.";
}

/** Un deportista: su plan y rutina, su RM y quién ejecuta. */
export default function DeportistaPlanificacionPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams();
  const [datos, setDatos] = useState(null);
  const [version, setVersion] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [pestana, setPestana] = useState("planes");
  const [aviso, setAviso] = useState({ texto: "", tipo: "success" });
  const [asignar, setAsignar] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const r = await obtenerDeportistas();
      setDatos({ deportista: (r.datos || []).find((d) => Number(d.id) === Number(id)) || null, entrenadores: r.meta?.entrenadores || [], sistemas: r.meta?.sistemas || [] });
      setError("");
    } catch (e) {
      setError(normalizeApiError(e, "No se pudo cargar el deportista."));
    } finally { setCargando(false); }
  }, [id]);
  // Al volver de armar la rutina, o al deslizar, también se consultan de nuevo sus planes y su RM.
  const refrescar = useCallback(() => { cargar(); setVersion((v) => v + 1); }, [cargar]);
  useFocusEffect(useCallback(() => { refrescar(); }, [refrescar]));

  const d = datos?.deportista;
  const avisar = (texto, tipo = "success") => setAviso({ texto, tipo });
  const armar = (planId) => { avisar(""); router.push({ pathname: "/(tabs)/explore/armar-rutina", params: { planId } }); };

  const guardarEntrenador = async () => {
    setOcupado(true);
    try {
      const r = await asignarEntrenador(d.id, asignar.entrenador_id);
      setAsignar(null);
      avisar(r.mensaje);
      cargar();
    } catch (e) {
      setAsignar({ ...asignar, error: normalizeApiError(e, "No se pudo asignar el entrenador.") });
    } finally { setOcupado(false); }
  };

  return <View style={styles.root}>
    <AppHeader showBack title={d?.nombre || "Deportista"} subtitle={d ? d.membresia || "Sin membresía vigente" : ""} />
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: getScreenBottomPadding(insets.bottom, 24) }]}
      refreshControl={<RefreshControl refreshing={cargando} onRefresh={() => { setCargando(true); refrescar(); }} tintColor={colors.accent} />}>
      {error ? <AppAviso tipo="error">{error}</AppAviso> : null}
      {datos && !d ? <AppAviso tipo="warning">Este deportista ya no está activo.</AppAviso> : null}
      {d ? <>
        <View style={[styles.tarjeta, styles.fila]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Lo ejecuta</Text>
            <Text style={styles.nombre}>{d.entrenador || "Sin asignar"}</Text>
            {!d.requiere_entrenador && !d.entrenador_id ? <Text style={styles.meta}>Necesita una membresía vigente que incluya entrenador.</Text> : null}
          </View>
          {d.requiere_entrenador || d.entrenador_id ? <AppButton mode="outlined" compact labelStyle={styles.accionTexto}
            onPress={() => setAsignar({ entrenador_id: d.entrenador_id || "" })}>{d.entrenador_id ? "Cambiar" : "Asignar"}</AppButton> : null}
        </View>
        {d.pretemporada_inicio ? <AppAviso>
          {`${d.en_pretemporada ? "En pretemporada" : "Pretemporada programada"} del ${fechaCorta(d.pretemporada_inicio)} al ${fechaCorta(d.pretemporada_fin)}. ${despuesDePretemporada(d)}`}
        </AppAviso> : null}
        <AppSegmentedSelector horizontal={false} columns={2} value={pestana} onChange={(v) => { setPestana(v); avisar(""); }}
          options={[{ value: "planes", label: "Plan y rutina" }, { value: "rm", label: "RM y progreso" }]} />
        {aviso.texto ? <AppAviso tipo={aviso.tipo}>{aviso.texto}</AppAviso> : null}
        {pestana === "planes"
          ? <PlanesDeportista deportista={d} sistemas={datos.sistemas} version={version} onArmar={armar} onCambio={cargar} onAviso={avisar} />
          : <ProgresoRmDeportista deportista={d} version={version} onAviso={avisar} />}
      </> : null}
    </ScrollView>

    <AppConfirmacion visible={Boolean(asignar)} titulo="Quién ejecuta el plan" icon="account-plus-outline" textoConfirmar="Sí, asignar" cargando={ocupado} error={asignar?.error}
      descripcion={d ? `${d.nombre} aparecerá en «Mis deportistas» del entrenador que elijas.` : ""}
      deshabilitado={String(asignar?.entrenador_id || "") === String(d?.entrenador_id || "")} onClose={() => setAsignar(null)} onConfirmar={guardarEntrenador}>
      <AppSelect label="Entrenador" value={asignar?.entrenador_id || ""} onChange={(v) => setAsignar({ entrenador_id: v })}
        options={[{ value: "", label: "Sin asignar" }, ...(datos?.entrenadores || []).map((e) => ({ value: e.id, label: e.nombre }))]} />
    </AppConfirmacion>
  </View>;
}
