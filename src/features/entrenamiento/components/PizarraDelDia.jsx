import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import AppCard from "../../../components/common/AppCard";
import apiClient from "../../../services/apiClient";
import { colors } from "../../../styles/colors";

// Pizarra del día de la sede: la rutina común que publica el entrenador en la
// web. La ven los clientes sin plan propio (sobre todo pases diarios).
export default function PizarraDelDia({ refreshKey }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data: respuesta } = await apiClient.get("/app/pizarra");
      setData(respuesta?.datos ?? null);
    } catch (_error) {
      setData({ estado: "ERROR", mensaje: "No se pudo consultar la pizarra del día." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load, refreshKey]);

  if (loading && !data) return <ActivityIndicator size="large" color={colors.accent} />;

  if (data?.estado !== "DISPONIBLE") {
    return <AppCard style={styles.notice}>
      <MaterialCommunityIcons name={data?.estado === "SIN_ACCESO_HOY" ? "ticket-outline" : "clipboard-text-clock-outline"} size={39} color={colors.accentDark} />
      <Text style={styles.title}>{data?.estado === "SIN_ACCESO_HOY" ? "Sin acceso hoy" : "Pizarra del día"}</Text>
      <Text style={styles.noticeText}>{data?.mensaje || "Todavía no se publica la pizarra de hoy."}</Text>
    </AppCard>;
  }

  const bloques = [];
  (data.ejercicios || []).forEach((e) => {
    const nombre = e.bloque || "Ejercicios";
    const bloque = bloques.find((b) => b.nombre === nombre);
    if (bloque) bloque.items.push(e); else bloques.push({ nombre, items: [e] });
  });

  return <>
    <AppCard style={styles.summary}>
      <Text style={styles.eyebrow}>PIZARRA DEL DÍA · {String(data.pizarra?.sede_nombre || "").toUpperCase()}</Text>
      <Text style={styles.planTitle}>{data.pizarra?.nombre}</Text>
      {data.pizarra?.objetivo ? <Text style={styles.objective}>{data.pizarra.objetivo}</Text> : null}
    </AppCard>
    {bloques.map((bloque) => <View key={bloque.nombre} style={{ gap: 10 }}>
      <Text style={styles.sectionTitle}>{bloque.nombre}</Text>
      {bloque.items.map((e) => <AppCard key={String(e.id)} style={styles.card}>
        <View style={styles.row}>
          <View style={styles.badge}><Text style={styles.badgeText}>{e.orden}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{e.ejercicio_nombre}</Text>
            <Text style={styles.meta}>{[e.grupo_muscular, e.equipamiento].filter(Boolean).join(" · ")}</Text>
          </View>
        </View>
        <View style={styles.pills}>
          <Text style={styles.pill}>{e.series} series</Text>
          <Text style={styles.pill}>{e.repeticiones ? `${e.repeticiones} reps` : e.tiempo_segundos ? `${e.tiempo_segundos} s` : "—"}</Text>
          {e.descanso_segundos ? <Text style={styles.pill}>Descanso {e.descanso_segundos} s</Text> : null}
        </View>
        {e.indicaciones ? <Text style={styles.objective}>{e.indicaciones}</Text> : null}
      </AppCard>)}
    </View>)}
  </>;
}

const styles = StyleSheet.create({
  notice: { padding: 25, borderRadius: 18, alignItems: "center", gap: 12 },
  noticeText: { color: colors.textSoft, textAlign: "center", fontSize: 13, lineHeight: 19 },
  title: { fontSize: 18, fontWeight: "900", color: colors.text, textAlign: "center" },
  summary: { padding: 18, borderRadius: 18, gap: 6 },
  eyebrow: { fontSize: 11, fontWeight: "900", color: colors.muted },
  planTitle: { fontSize: 18, fontWeight: "900", color: colors.text },
  objective: { fontSize: 12, color: colors.textSoft, marginTop: 4, lineHeight: 17 },
  sectionTitle: { fontSize: 17, fontWeight: "900", color: colors.text },
  card: { padding: 16, borderRadius: 16, gap: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  badge: { width: 38, height: 38, borderRadius: 11, backgroundColor: colors.primaryPale, alignItems: "center", justifyContent: "center" },
  badgeText: { fontSize: 16, fontWeight: "900", color: colors.primaryStrong },
  name: { fontSize: 16, fontWeight: "900", color: colors.text },
  meta: { fontSize: 12, color: colors.textSoft },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  pill: { fontSize: 12, fontWeight: "800", color: colors.text, backgroundColor: colors.surfaceAlt, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, overflow: "hidden" },
});
