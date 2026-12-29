import { useCallback, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, View } from "react-native";
import { Text } from "react-native-paper";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppAviso from "../../../components/common/AppAviso";
import AppHeader from "../../../components/common/AppHeader";
import { normalizeApiError } from "../../../services/apiClient";
import { colors } from "../../../styles/colors";
import { getScreenBottomPadding } from "../../../styles/layout";
import EjercicioEjecutorCard from "../components/EjercicioEjecutorCard";
import { planificacionStyles as styles } from "../components/planificacionStyles";
import { SelectorDia, SelectorOpciones, SelectorSemana } from "../components/SelectorRutina";
import { obtenerRutinaDeportista } from "../services/ejecutorService";
import { DIA_LARGO } from "../utils/rutina";

/** Rutina que debe dirigir quien ejecuta: solo lectura, igual a la que ve el deportista. */
export default function RutinaDeportistaPage() {
  const { id, nombre } = useLocalSearchParams();
  // Con otro deportista se empieza de cero: nunca queda en pantalla la rutina del anterior.
  return <RutinaDeportista key={id} id={id} nombre={nombre} />;
}

function RutinaDeportista({ id, nombre }) {
  const insets = useSafeAreaInsets();
  // Vacío: el servidor abre la rutina que le toca hoy, en su semana en curso.
  const [filtro, setFiltro] = useState({});
  const [rutina, setRutina] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const cargar = useCallback((vigente = () => true) => obtenerRutinaDeportista(id, filtro)
    .then((r) => { if (vigente()) { setRutina(r); setError(""); } })
    .catch((e) => { if (vigente()) { setRutina(null); setError(normalizeApiError(e, "No se pudo cargar la rutina.")); } })
    .finally(() => { if (vigente()) setCargando(false); }), [id, filtro]);
  useFocusEffect(useCallback(() => {
    let activa = true;
    cargar(() => activa);
    return () => { activa = false; };
  }, [cargar]));

  const pedir = (nuevo) => { setCargando(true); setFiltro(nuevo); };
  const plan = rutina?.plan;
  const opciones = rutina?.opciones || [];
  const elegida = opciones.find((o) => o.id === filtro.plan_id) || opciones[0];
  const semana = filtro.semana ?? rutina?.semana;
  const dia = filtro.dia ?? rutina?.dia;
  const ir = (cambios) => pedir({ ...(filtro.plan_id != null ? { plan_id: filtro.plan_id } : {}), semana, dia, ...cambios });

  return <View style={styles.root}>
    <AppHeader showBack title={nombre || "Rutina"} subtitle="Rutina que le toca entrenar" />
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: getScreenBottomPadding(insets.bottom, 24) }]}
      refreshControl={<RefreshControl refreshing={cargando && Boolean(rutina)} onRefresh={() => { setCargando(true); cargar(); }} tintColor={colors.accent} />}>
      {error ? <AppAviso tipo="error">{error}</AppAviso> : null}
      {cargando && !rutina ? <ActivityIndicator size="large" color={colors.accent} /> : null}
      {/* Cada rutina va en su propia semana: al cambiar se abre la que esté en curso. */}
      <SelectorOpciones opciones={opciones} elegida={elegida} propia="Su rutina" onElegir={(planId) => pedir({ plan_id: planId })} />
      {rutina && !plan ? <AppAviso>{elegida ? `Hoy entrena con la pizarra escrita para el día: «${elegida.nombre}».` : "Todavía no tiene una rutina activa. La arma quien planifica."}</AppAviso> : null}
      {plan ? <>
        <View>
          <Text style={styles.titulo}>{plan.nombre}</Text>
          {plan.en_pizarra || plan.es_modelo ? <Text style={styles.meta}>{plan.en_pizarra ? "Publicada en la pizarra" : "Rutina modelo de su membresía"}</Text> : null}
        </View>
        <SelectorSemana total={rutina.total_semanas} semana={semana} enCurso={rutina.semana_en_curso} onSemana={(s) => ir({ semana: s })} />
        <SelectorDia dia={dia} conRutina={rutina.dias_con_rutina} onDia={(d) => ir({ dia: d })} />
        <View style={{ gap: 12, opacity: cargando ? 0.5 : 1 }}>
          {rutina.ejercicios.length ? rutina.ejercicios.map((e, i) => <EjercicioEjecutorCard key={e.id} ejercicio={e} numero={i + 1} />)
            : <AppAviso>{`El ${(DIA_LARGO[rutina.dia] || "día elegido").toLowerCase()} no tiene ejercicios.`}</AppAviso>}
        </View>
      </> : null}
    </ScrollView>
  </View>;
}
