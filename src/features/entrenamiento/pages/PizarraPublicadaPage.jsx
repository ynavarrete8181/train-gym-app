import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppAviso from "../../../components/common/AppAviso";
import AppButton from "../../../components/common/AppButton";
import AppConfirmacion from "../../../components/common/AppConfirmacion";
import AppHeader from "../../../components/common/AppHeader";
import AppSegmentedSelector from "../../../components/common/AppSegmentedSelector";
import { normalizeApiError } from "../../../services/apiClient";
import { colors } from "../../../styles/colors";
import { getScreenBottomPadding } from "../../../styles/layout";
import { planificacionStyles as styles } from "../components/planificacionStyles";
import { obtenerModelos, obtenerPizarraPublicada, publicarPizarra } from "../services/planificacionService";
import { sexoDe } from "../utils/rutina";

// Las mismas sedes de Sesiones y pizarra en la web.
const SEDES = [{ value: 1, label: "Revive Home" }, { value: 2, label: "Revive Xpadel" }];
const MAX_RUTINAS = 6;
const mismas = (a, b) => a.length === b.length && a.every((id) => b.includes(id));

/** Quien planifica marca qué rutinas modelo se ven en la pizarra de cada sede (TV y app). */
export default function PizarraPublicadaPage() {
  const insets = useSafeAreaInsets();
  const [sede, setSede] = useState(SEDES[0].value);
  const [datos, setDatos] = useState(null); // { sede, modelos, publicadas }
  const [elegidas, setElegidas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [confirmar, setConfirmar] = useState(false);
  const [publicando, setPublicando] = useState(false);
  const [aviso, setAviso] = useState({ texto: "", tipo: "success" });

  // Solo rellena si la respuesta sigue siendo la de la sede abierta.
  useFocusEffect(useCallback(() => {
    let vigente = true;
    Promise.all([obtenerModelos(), obtenerPizarraPublicada(sede)])
      .then(([modelos, pizarra]) => {
        if (!vigente) return;
        const publicadas = (pizarra.datos?.rutinas || []).map((r) => Number(r.id));
        setDatos({ sede, modelos: modelos.datos || [], publicadas });
        setElegidas(publicadas);
      })
      .catch((e) => { if (vigente) setAviso({ texto: normalizeApiError(e, "No se pudo cargar la pizarra."), tipo: "error" }); })
      .finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, [sede]));

  const listo = datos?.sede === sede;
  const nombreSede = SEDES.find((s) => s.value === sede).label;
  const cambiado = listo && !mismas(elegidas, datos.publicadas);
  const alternar = (id) => { setAviso({ texto: "", tipo: "success" }); setElegidas((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id])); };

  const publicar = async () => {
    setPublicando(true);
    try {
      await publicarPizarra(sede, elegidas);
      setDatos({ ...datos, publicadas: elegidas });
      setAviso({ texto: elegidas.length ? `Pizarra de ${nombreSede} publicada.` : `La pizarra de ${nombreSede} quedó vacía.`, tipo: "success" });
    } catch (e) {
      setAviso({ texto: normalizeApiError(e, "No se pudo publicar la pizarra."), tipo: "error" });
    } finally { setPublicando(false); setConfirmar(false); }
  };

  return <View style={styles.root}>
    <AppHeader showBack title="Pizarra" subtitle="Lo que se ve en la TV y en la app" />
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: getScreenBottomPadding(insets.bottom, 24) }]} refreshControl={<RefreshControl refreshing={cargando} tintColor={colors.accent} />}>
      <AppSegmentedSelector horizontal={false} columns={2} value={sede} options={SEDES} disabled={cambiado}
        onChange={(v) => { if (v !== sede) { setCargando(true); setAviso({ texto: "", tipo: "success" }); setSede(v); } }} />
      <Text style={styles.meta}>{cambiado ? "Publica o deshaz los cambios antes de pasar a otra sede." : "Marca las rutinas de quienes entrenan hoy en esta sede. Quedan hasta que las cambies."}</Text>
      {aviso.texto ? <AppAviso tipo={aviso.tipo}>{aviso.texto}</AppAviso> : null}
      {listo && !datos.modelos.length ? <AppAviso>Todavía no hay rutinas modelo. Créalas en Rutinas.</AppAviso> : null}
      {listo ? datos.modelos.map((m) => {
        const id = Number(m.id);
        const marcada = elegidas.includes(id);
        const lista = m.estado === "ACTIVO" && Number(m.semanas) > 0;
        const disponible = lista && (marcada || elegidas.length < MAX_RUTINAS);
        const motivo = m.estado !== "ACTIVO" ? "Actívala en Rutinas para publicarla" : "Todavía no tiene ejercicios";
        return <Pressable key={id} disabled={!disponible} onPress={() => alternar(id)} accessibilityRole="checkbox" accessibilityLabel={m.nombre} accessibilityState={{ checked: marcada, disabled: !disponible }}
          style={[styles.tarjeta, styles.fila, marcada && { borderColor: colors.primary, borderWidth: 1.5 }, !disponible && { opacity: 0.55 }]}>
          <MaterialCommunityIcons name={marcada ? "checkbox-marked" : "checkbox-blank-outline"} size={25} color={marcada ? colors.primaryStrong : colors.muted} />
          <View style={{ flex: 1 }}>
            <Text style={styles.nombre}>{m.nombre}</Text>
            <Text style={styles.meta}>{[m.sistema, sexoDe(m.genero), lista ? `va en la semana ${m.semana_en_curso}` : motivo].filter(Boolean).join(" · ")}</Text>
          </View>
        </Pressable>;
      }) : null}
      {elegidas.length >= MAX_RUTINAS ? <Text style={styles.meta}>Se publican hasta {MAX_RUTINAS} rutinas por sede.</Text> : null}
      {cambiado ? <View style={styles.acciones}>
        <AppButton mode="outlined" style={{ flex: 1 }} onPress={() => setElegidas(datos.publicadas)}>Deshacer</AppButton>
        <AppButton mode="contained" style={{ flex: 1 }} onPress={() => setConfirmar(true)}>Publicar</AppButton>
      </View> : null}
    </ScrollView>
    <AppConfirmacion visible={confirmar} titulo={`Pizarra de ${nombreSede}`} icon="television" cargando={publicando} textoConfirmar={elegidas.length ? "Sí, publicar" : "Sí, dejar vacía"}
      descripcion={elegidas.length ? `Se verán ${elegidas.length} rutina(s) en la TV y en la app de quienes entrenan hoy en esta sede.` : "No se verá ninguna rutina en la TV ni en la app de esta sede."}
      onClose={() => setConfirmar(false)} onConfirmar={publicar} />
  </View>;
}
