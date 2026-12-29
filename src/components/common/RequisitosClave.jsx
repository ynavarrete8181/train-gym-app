import { StyleSheet, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Text } from "react-native-paper";
import { colors } from "../../styles/colors";
import { requisitosClave } from "../../utils/claveSegura";

/** Lista que se va marcando mientras se escribe la contraseña y su confirmación. */
export default function RequisitosClave({ valor, confirmacion }) {
  const items = [
    ...requisitosClave.map(({ id, texto, cumple }) => ({ id, texto, listo: cumple(valor) })),
    { id: "coincide", texto: "Las dos coinciden", listo: Boolean(valor) && valor === confirmacion },
  ];

  return (
    <View style={styles.lista}>
      {items.map(({ id, texto, listo }) => (
        <View key={id} style={styles.item} accessible accessibilityLabel={`${texto}: ${listo ? "cumplido" : "pendiente"}`}>
          <MaterialCommunityIcons name={listo ? "check-circle" : "circle-outline"} size={18} color={listo ? colors.success : colors.textMuted} />
          <Text style={[styles.texto, listo && styles.textoListo]}>{texto}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  lista: { flexDirection: "row", flexWrap: "wrap", rowGap: 9 },
  item: { width: "50%", flexDirection: "row", alignItems: "center", gap: 7 },
  texto: { flex: 1, color: colors.muted, fontSize: 12.5, fontWeight: "600" },
  textoListo: { color: colors.text, fontWeight: "800" },
});
