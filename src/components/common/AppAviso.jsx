import { StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { colors } from "../../styles/colors";

const TONOS = {
  success: { icon: "check-circle-outline", color: "#047857", bg: colors.successSoft },
  error: { icon: "alert-circle-outline", color: "#B91C1C", bg: colors.dangerSoft },
  warning: { icon: "alert-outline", color: colors.warning, bg: colors.yellowSoft },
  info: { icon: "information-outline", color: "#1D4ED8", bg: colors.blueSoft },
};

/** Mensaje dentro de la pantalla (resultado de una acción o algo que hay que saber). */
export default function AppAviso({ tipo = "info", children }) {
  if (!children) return null;
  const tono = TONOS[tipo] || TONOS.info;
  return <View style={[styles.caja, { backgroundColor: tono.bg }]} accessibilityLiveRegion="polite">
    <MaterialCommunityIcons name={tono.icon} size={19} color={tono.color} />
    <Text style={[styles.texto, { color: tono.color }]}>{children}</Text>
  </View>;
}

const styles = StyleSheet.create({
  caja: { flexDirection: "row", alignItems: "flex-start", gap: 9, borderRadius: 12, padding: 12 },
  texto: { flex: 1, fontSize: 13, lineHeight: 18, fontWeight: "700" },
});
