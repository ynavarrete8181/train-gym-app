import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { colors } from "../../styles/colors";

/** Fila grande de un menú de Gestión (Ventas, Entrenamiento): icono, título, detalle y badge. */
export default function AppOpcion({ icon, titulo, detalle, badge, onPress }) {
  return <Pressable onPress={onPress} style={({ pressed }) => [styles.opcion, pressed && { opacity: 0.85 }]} accessibilityRole="button">
    <View style={styles.icono}><MaterialCommunityIcons name={icon} size={22} color={colors.primaryStrong} /></View>
    <View style={{ flex: 1 }}>
      <Text style={styles.titulo}>{titulo}</Text>
      <Text style={styles.detalle}>{detalle}</Text>
    </View>
    {badge}
    <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textMuted} />
  </Pressable>;
}

const styles = StyleSheet.create({
  opcion: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.white, borderRadius: 18, borderWidth: 1, borderColor: colors.border, padding: 14 },
  icono: { width: 42, height: 42, borderRadius: 12, backgroundColor: colors.primaryPale, alignItems: "center", justifyContent: "center" },
  titulo: { fontSize: 16, fontWeight: "900", color: colors.text },
  detalle: { fontSize: 12, color: colors.textSoft, marginTop: 2 },
});
