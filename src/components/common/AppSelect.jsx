import { useDeferredValue, useMemo, useState } from "react";
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from "react-native";
import { Text, TextInput } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppCampoSelector from "./AppCampoSelector";
import AppInput from "./AppInput";
import { colors } from "../../styles/colors";
import { getBottomSafePadding } from "../../styles/layout";
import { normalizarTexto } from "../../utils/texto";

const CON_BUSCADOR = 8;

/** Lista para elegir uno: `options` = [{ value, label, detalle }]. Con muchas opciones muestra un buscador. */
export default function AppSelect({ label, value, options = [], onChange, placeholder, ayuda, disabled, vacio = "Sin opciones." }) {
  const insets = useSafeAreaInsets();
  const [abierto, setAbierto] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  // El campo no se controla y el filtro va detrás: así no se pierden letras al escribir rápido.
  const filtro = useDeferredValue(busqueda);
  const elegida = options.find((o) => String(o.value) === String(value ?? ""));
  const visibles = useMemo(() => {
    const texto = normalizarTexto(filtro.trim());
    return texto ? options.filter((o) => normalizarTexto(`${o.label} ${o.detalle || ""}`).includes(texto)) : options;
  }, [options, filtro]);
  const cerrar = () => { setAbierto(false); setBusqueda(""); };

  return <>
    <AppCampoSelector label={label} texto={elegida?.label} placeholder={placeholder} ayuda={ayuda} disabled={disabled} onPress={() => setAbierto(true)} />
    <Modal transparent visible={abierto} animationType="slide" onRequestClose={cerrar}>
      <KeyboardAvoidingView style={styles.fondo} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Pressable style={{ flex: 1 }} onPress={cerrar} accessibilityLabel="Cerrar la lista" />
        <View style={[styles.hoja, { paddingBottom: getBottomSafePadding(insets.bottom, 0) }]}>
          <View style={styles.cabecera}>
            <Text style={styles.titulo}>{label || placeholder || "Elegir"}</Text>
            <Pressable onPress={cerrar} hitSlop={10} accessibilityRole="button" accessibilityLabel="Cerrar"><MaterialCommunityIcons name="close" size={24} color={colors.text} /></Pressable>
          </View>
          {options.length > CON_BUSCADOR ? <View style={{ paddingHorizontal: 18, paddingBottom: 8 }}>
            <AppInput label="Buscar" defaultValue="" onChangeText={setBusqueda} autoCorrect={false} autoCapitalize="none" left={<TextInput.Icon icon="magnify" />} />
          </View> : null}
          <FlatList data={visibles} keyExtractor={(o) => String(o.value)} keyboardShouldPersistTaps="handled" style={{ flexShrink: 1 }}
            ListEmptyComponent={<Text style={styles.vacio}>{busqueda ? "Nada coincide con esa búsqueda." : vacio}</Text>}
            renderItem={({ item }) => {
              const activa = item === elegida;
              return <Pressable style={[styles.opcion, activa && styles.activa]} accessibilityRole="button" accessibilityState={{ selected: activa }}
                onPress={() => { onChange(item.value, item); cerrar(); }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.nombre}>{item.label}</Text>
                  {item.detalle ? <Text style={styles.detalle}>{item.detalle}</Text> : null}
                </View>
                {activa ? <MaterialCommunityIcons name="check" size={20} color={colors.primaryStrong} /> : null}
              </Pressable>;
            }} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  </>;
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: "rgba(15, 23, 42, 0.58)" },
  hoja: { maxHeight: "78%", backgroundColor: colors.white, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  cabecera: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 18 },
  titulo: { flex: 1, fontSize: 17, fontWeight: "900", color: colors.text },
  opcion: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 50, paddingHorizontal: 18, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border },
  activa: { backgroundColor: colors.primaryPale },
  nombre: { fontSize: 14, fontWeight: "800", color: colors.text },
  detalle: { fontSize: 12, color: colors.textSoft, marginTop: 2 },
  vacio: { padding: 22, textAlign: "center", color: colors.textSoft },
});
