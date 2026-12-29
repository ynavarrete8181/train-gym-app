import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import { tienePermiso } from "../../../contexts/AuthContext";
import { colors } from "../../../styles/colors";

// Accesos del personal. Cada uno aparece solo si el rol tiene esa función,
// igual que el menú de la web; un cliente no ve esta sección.
const accesos = [
  { title: "Ventas", icon: "cash-register", route: "/(tabs)/explore/ventas", permisos: ["VENTAS-VENTAS", "VENTAS-TURNOS-CAJA", "VENTAS-COMPROBANTES"] },
  { title: "Entrenamiento", icon: "calendar-edit", route: "/(tabs)/explore/entrenamiento", permisos: ["ENTRENAMIENTO-PLANIFICACION"] },
  { title: "Mis deportistas", icon: "account-group-outline", route: "/(tabs)/explore/mis-deportistas", permisos: ["ENTRENADOR-MIS-DEPORTISTAS"] },
  { title: "Resumen del día", icon: "chart-box-outline", route: "/(tabs)/explore/resumen-dia", permisos: ["DASHBOARD-EJECUTIVO"] },
];

export default function GestionShortcuts({ user, onNavigate }) {
  const visibles = accesos.filter((item) => item.permisos.some((permiso) => tienePermiso(user, permiso)));
  if (!visibles.length) return null;

  return <View style={styles.section}>
    <View style={styles.header}>
      <Text style={styles.title}>Gestión</Text>
      <Text style={styles.tag}>Solo personal</Text>
    </View>
    <View style={styles.grid}>
      {visibles.map((item) => <Pressable key={item.title} onPress={() => onNavigate(item.route)} style={styles.item} accessibilityRole="button">
        <View style={styles.circle}><MaterialCommunityIcons name={item.icon} size={27} color={colors.primaryStrong} /></View>
        <Text style={styles.label}>{item.title}</Text>
      </Pressable>)}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  section: { gap: 14 },
  header: { flexDirection: "row", alignItems: "center", gap: 10 },
  title: { fontSize: 19, fontWeight: "900", color: colors.text },
  tag: { fontSize: 11, fontWeight: "800", color: colors.primaryStrong, backgroundColor: colors.primaryPale, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, overflow: "hidden" },
  grid: { flexDirection: "row", flexWrap: "wrap", rowGap: 16 },
  item: { width: "33.333%", alignItems: "center", gap: 8 },
  circle: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primaryPale, borderWidth: 1, borderColor: "rgba(242, 177, 0, 0.45)", alignItems: "center", justifyContent: "center" },
  label: { fontWeight: "800", color: colors.text, fontSize: 11, textAlign: "center" },
});
