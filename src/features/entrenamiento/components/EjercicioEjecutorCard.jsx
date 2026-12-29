import { Linking, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import AppBadge from "../../../components/common/AppBadge";
import AppButton from "../../../components/common/AppButton";
import { colors } from "../../../styles/colors";
import { textoBarra, textoCarga } from "../utils/cargas";
import { kilos } from "../utils/rm";
import { MODOS_TRANSFERENCIA, textoTransferencia } from "../utils/transferencias";
import { planificacionStyles as styles } from "./planificacionStyles";

// «7» o «6 a 8» son repeticiones; «40 segundos» o «10 por lado» ya se explican solos.
const repeticiones = (reps) => (/^\d+(\s*(a|-|–)\s*\d+)?$/.test(String(reps).trim()) ? `${reps} rep.` : reps);

/** Ejercicio que dirige quien ejecuta: todas las series a la vista, solo lectura. */
export default function EjercicioEjecutorCard({ ejercicio: e, numero }) {
  return <View style={styles.tarjeta}>
    <Text style={styles.nombre}>{numero}. {e.nombre}</Text>
    <View style={[styles.fila, { flexWrap: "wrap" }]}>
      {e.bloque ? <AppBadge>{e.bloque}</AppBadge> : null}
      {e.descanso_segundos ? <AppBadge>Descanso {e.descanso_segundos} s</AppBadge> : null}
      {e.rm_estimado ? <AppBadge>RM {kilos(e.rm_estimado)}</AppBadge> : null}
      {e.tipo_carga === "PORCENTAJE_RM" && !e.rm_estimado ? <AppBadge tone="warning">Falta registrar su RM</AppBadge> : null}
    </View>
    {e.series_planificadas.map((s) => {
      const barra = textoBarra(s);
      return <View key={s.numero_serie} style={propios.serie}>
        <Text style={propios.numero}>{s.numero_serie}</Text>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={propios.carga}>{s.reps ? `${repeticiones(s.reps)} · ` : ""}{textoCarga(s)}</Text>
          {barra ? <Text style={styles.meta}>{barra}</Text> : null}
        </View>
      </View>;
    })}
    {e.transferencias.map((t) => <Text key={t.id} style={styles.meta}>{MODOS_TRANSFERENCIA[t.modo_aplicacion]}: <Text style={styles.fuerte}>{textoTransferencia(t)}</Text></Text>)}
    {e.notas ? <Text style={styles.meta}>{e.notas}</Text> : null}
    {e.video_url ? <AppButton mode="outlined" compact onPress={() => Linking.openURL(e.video_url)}>Ver video</AppButton> : null}
  </View>;
}

const propios = StyleSheet.create({
  serie: { flexDirection: "row", alignItems: "center", gap: 10, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8, marginTop: 2 },
  numero: { width: 24, fontSize: 15, fontWeight: "900", color: colors.primaryStrong, textAlign: "center" },
  carga: { fontSize: 14, fontWeight: "800", color: colors.text },
});
