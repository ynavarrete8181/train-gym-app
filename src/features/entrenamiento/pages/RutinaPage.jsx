import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppHeader from "../../../components/common/AppHeader";
import AppCard from "../../../components/common/AppCard";
import RoutineExerciseCard from "../components/RoutineExerciseCard";
import PizarraDelDia from "../components/PizarraDelDia";
import { SelectorDia, SelectorOpciones, SelectorSemana } from "../components/SelectorRutina";
import { consultarMiRutina } from "../services/miRutinaService";
import { DIAS } from "../utils/rutina";
import { colors } from "../../../styles/colors";
import { getScreenBottomPadding } from "../../../styles/layout";

const currentDay = () => DIAS[(new Date().getDay() + 6) % 7];

export default function RoutinePage() {
  const insets = useSafeAreaInsets();
  // null: la primera carga pide la semana en curso al backend.
  const [week, setWeek] = useState(null);
  // null: la rutina que le toca; 0: la pizarra escrita para hoy; otro: una de las publicadas.
  const [planId, setPlanId] = useState(null);
  const [day, setDay] = useState(currentDay);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const cargado = useRef("");
  const load = useCallback(async () => {
    // Al volver del detalle se actualiza sin vaciar la lista (pudo poner su RM).
    if (cargado.current !== `${planId}-${week}-${day}`) setLoading(true);
    setError("");
    try {
      const respuesta = await consultarMiRutina(week, day, planId);
      setData(respuesta);
      cargado.current = `${planId}-${week ?? respuesta?.semana}-${day}`;
      if (week == null && respuesta?.semana) setWeek(Number(respuesta.semana));
    } catch (_err) {
      setData(null);
      setError("No se pudo consultar tu rutina. Verifica la conexión e intenta nuevamente.");
    } finally {
      setLoading(false);
    }
  }, [week, day, planId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const opciones = data?.opciones || [];
  const elegida = opciones.find((o) => o.id === planId) || opciones[0];
  // Cada rutina va en su propia semana: al cambiar se abre la que esté en curso.
  const elegir = (id) => { if (id !== elegida?.id) { setPlanId(id); setWeek(null); } };
  const estado = data?.estado;
  const maxWeeks = Math.max(1, Math.min(52, Number(data?.total_semanas || 1)));
  const exercises = Array.isArray(data?.ejercicios) ? data.ejercicios : [];

  return <View style={styles.root}>
    <AppHeader title="Mi rutina" subtitle="Entrenamiento según tu membresía" icon="dumbbell" rounded />
    <ScrollView refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.accent}/>}
      contentContainerStyle={[styles.content, {paddingBottom:getScreenBottomPadding(insets.bottom,30)}]}>
      {loading && !data ? <ActivityIndicator size="large" color={colors.accent}/> : null}
      {error ? <AppCard style={styles.notice}>
        <MaterialCommunityIcons name="alert-circle-outline" size={28} color={colors.warning}/>
        <Text style={styles.noticeText}>{error}</Text>
        <Pressable onPress={load} style={styles.retry}><Text style={styles.retryText}>Reintentar</Text></Pressable>
      </AppCard> : null}
      {!error ? <SelectorOpciones opciones={opciones} elegida={elegida} propia="Mi rutina" onElegir={elegir} /> : null}
      {/* Sin rutina propia ni publicada, o eligió la del día: la pizarra escrita a mano de su sede. */}
      {!error && data && estado === "SIN_PLAN_ENTRENAMIENTO" ? <PizarraDelDia refreshKey={data} /> : null}
      {!error && data && estado !== "DISPONIBLE" && estado !== "SIN_PLAN_ENTRENAMIENTO" ? <AppCard style={styles.notice}>
        <MaterialCommunityIcons name="clipboard-text-off-outline" size={39} color={colors.accentDark}/>
        <Text style={styles.title}>Rutina no disponible</Text>
        <Text style={styles.noticeText}>{data.mensaje || "Consulta con el gimnasio para configurar tu entrenamiento."}</Text>
      </AppCard> : null}
      {!error && estado === "DISPONIBLE" ? <>
        <AppCard style={styles.summary}>
          {data.membresia ? <>
            <Text style={styles.eyebrow}>MI MEMBRESÍA</Text>
            <Text style={styles.memberTitle}>{data.membresia.nombre}</Text>
            <View style={styles.divider}/>
          </> : null}
          <Text style={styles.eyebrow}>{data.plan?.en_pizarra ? "EN LA PIZARRA" : "PLAN DE ENTRENAMIENTO"}</Text>
          <Text style={styles.planTitle}>{data.plan?.nombre}</Text>
          {data.plan?.objetivo ? <Text style={styles.objective}>{data.plan.objetivo}</Text> : null}
        </AppCard>
        <Text style={styles.sectionTitle}>Selecciona tu semana</Text>
        <SelectorSemana total={maxWeeks} semana={week} enCurso={data.semana_en_curso} onSemana={setWeek} />
        <Text style={styles.sectionTitle}>Día de entrenamiento</Text>
        <SelectorDia dia={day} onDia={setDay} />
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Ejercicios</Text>
          <Text style={styles.count}>{exercises.length} asignados</Text>
        </View>
        {loading ? <ActivityIndicator color={colors.accent}/> : exercises.length ?
          exercises.map((e,i)=><RoutineExerciseCard key={String(e.id)} ejercicio={e} index={i} planId={data.plan?.id} week={week} day={day}/>) :
          <AppCard style={styles.notice}><MaterialCommunityIcons name="weather-night" color={colors.accentDark} size={36}/>
            <Text style={styles.title}>Sin ejercicios para este día</Text>
            <Text style={styles.noticeText}>Tu entrenador no ha programado ejercicios para esta combinación de semana y día.</Text>
          </AppCard>}
      </> : null}
    </ScrollView>
  </View>;
}
const styles=StyleSheet.create({
  root:{flex:1,backgroundColor:colors.background},
  content:{paddingHorizontal:20,paddingTop:20,gap:15},
  notice:{padding:25,borderRadius:18,alignItems:"center",gap:12},
  noticeText:{color:colors.textSoft,textAlign:"center",fontSize:13,lineHeight:19},
  title:{fontSize:18,fontWeight:"900",color:colors.text,textAlign:"center"},
  retry:{paddingVertical:10,paddingHorizontal:18,backgroundColor:colors.primary,borderRadius:12},
  retryText:{fontSize:13,fontWeight:"900",color:colors.white},
  summary:{padding:18,borderRadius:18,gap:6},
  eyebrow:{fontSize:11,fontWeight:"900",color:colors.muted},
  memberTitle:{fontSize:19,fontWeight:"900",color:colors.text},
  divider:{height:1,backgroundColor:colors.border,marginVertical:9},
  planTitle:{fontSize:16,fontWeight:"900",color:colors.text},
  objective:{fontSize:12,color:colors.textSoft,marginTop:4},
  sectionTitle:{fontSize:17,fontWeight:"900",color:colors.text},
  sectionHeader:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"},
  count:{fontSize:12,color:colors.textSoft,fontWeight:"700"},
});
