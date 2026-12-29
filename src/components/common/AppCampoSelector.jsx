import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { colors } from "../../styles/colors";

/** Campo que no se escribe: al tocarlo abre una lista o un calendario. */
export default function AppCampoSelector({ label, texto, placeholder = "Elegir", icon = "chevron-down", ayuda, disabled = false, onPress }) {
  return <View>
    {label ? <Text style={styles.label}>{label}</Text> : null}
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={`${label || placeholder}: ${texto || "sin elegir"}`}
      style={({ pressed }) => [styles.campo, disabled && { opacity: 0.55 }, pressed && { opacity: 0.8 }]}>
      <Text style={[styles.texto, !texto && { color: colors.muted, fontWeight: "600" }]} numberOfLines={2}>{texto || placeholder}</Text>
      <MaterialCommunityIcons name={icon} size={20} color={colors.muted} />
    </Pressable>
    {ayuda ? <Text style={styles.ayuda}>{ayuda}</Text> : null}
  </View>;
}

const styles = StyleSheet.create({
  label: { fontSize: 12, fontWeight: "800", color: colors.textSoft, marginBottom: 5 },
  campo: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: colors.border, borderRadius: 14, backgroundColor: colors.surfaceAlt, paddingHorizontal: 14, paddingVertical: 10 },
  texto: { flex: 1, fontSize: 14, fontWeight: "700", color: colors.text },
  ayuda: { fontSize: 11, color: colors.muted, marginTop: 5 },
});
