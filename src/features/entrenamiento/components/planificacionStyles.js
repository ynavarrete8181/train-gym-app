import { StyleSheet } from "react-native";
import { colors } from "../../../styles/colors";

/** Estilos que comparten las pantallas de planificación del personal. */
export const planificacionStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: 18, gap: 12 },
  tarjeta: { backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 14, gap: 6 },
  fila: { flexDirection: "row", alignItems: "center", gap: 8 },
  titulo: { fontSize: 17, fontWeight: "900", color: colors.text },
  nombre: { fontSize: 15, fontWeight: "900", color: colors.text },
  meta: { fontSize: 12, lineHeight: 17, color: colors.muted },
  fuerte: { fontSize: 12, fontWeight: "800", color: colors.text },
  label: { fontSize: 12, fontWeight: "800", color: colors.textSoft },
  acciones: { flexDirection: "row", gap: 8, marginTop: 6 },
  accion: { flex: 1 },
  accionTexto: { fontSize: 11, marginHorizontal: 4 },
});
