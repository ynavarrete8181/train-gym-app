import { StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import AppButton from "./AppButton";
import AppModal from "./AppModal";
import { colors } from "../../styles/colors";

/** Confirmación con «Cancelar» y «Sí, …» en verde, como ModalConfirmacion de la web. `children`: campos
 * opcionales. El error va junto a los botones para que se vea aunque el formulario sea largo. */
export default function AppConfirmacion({ visible, titulo, descripcion, icon = "help-circle-outline", textoConfirmar = "Sí, continuar", cargando = false, deshabilitado = false, error, onClose, onConfirmar, children }) {
  return <AppModal visible={visible} title={titulo} icon={icon} onClose={() => !cargando && onClose()}
    footer={<View style={{ gap: 8 }}>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.acciones}>
        <AppButton mode="outlined" onPress={onClose} disabled={cargando} style={{ flex: 1 }}>Cancelar</AppButton>
        <AppButton mode="contained" onPress={onConfirmar} loading={cargando} disabled={cargando || deshabilitado} style={{ flex: 1 }}
          buttonColor={colors.success} textColor={colors.white}>{textoConfirmar}</AppButton>
      </View>
    </View>}>
    {descripcion ? <Text style={styles.descripcion}>{descripcion}</Text> : null}
    {children}
  </AppModal>;
}

const styles = StyleSheet.create({
  acciones: { flexDirection: "row", gap: 8 },
  descripcion: { fontSize: 13, lineHeight: 19, color: colors.textSoft },
  error: { color: colors.danger, fontWeight: "700" },
});
