import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from "react-native";
import { Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { colors } from "../../../styles/colors";
import { calculateTemporaryRmLoads, clearTemporaryRm } from "../services/rutinaService";

const aNumero = (valor) => {
  const n = Number(String(valor || "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
};

/**
 * El deportista sin RM pone el peso que levanta y con eso se calculan los kilos de cada
 * serie. Queda guardado para las próximas sesiones hasta que su entrenador le tome el RM.
 */
export default function MiRmCard({ contexto, rmPropio, conBarra, onSeries }) {
  const [peso, setPeso] = useState("");
  const [reps, setReps] = useState("1");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  const kg = aNumero(peso);
  const repeticiones = Number(reps);
  const repsValidas = Number.isInteger(repeticiones) && repeticiones >= 1 && repeticiones <= 10;
  const puede = Boolean(kg) && repsValidas && !guardando;

  const enviar = async (accion, mensaje) => {
    setGuardando(true);
    setError("");
    try {
      const r = await accion();
      if (Array.isArray(r?.series)) onSeries(r.series);
      setPeso("");
      setReps("1");
    } catch (_error) {
      setError(mensaje);
    } finally {
      setGuardando(false);
    }
  };
  const calcular = () => enviar(() => calculateTemporaryRmLoads({ ...contexto, rm_estimado: kg, repeticiones }), "No se pudo calcular con ese peso. Intenta de nuevo.");
  const borrar = () => enviar(() => clearTemporaryRm(contexto), "No se pudo borrar tu RM. Intenta de nuevo.");

  return (
    <View style={[styles.caja, rmPropio ? styles.cajaLista : null]}>
      <View style={styles.fila}>
        <MaterialCommunityIcons name={rmPropio ? "check-circle" : "alert-circle-outline"} size={18} color={rmPropio ? colors.success : colors.warning} />
        <Text style={styles.titulo}>{rmPropio ? `Usando tu RM de ${String(rmPropio).replace(".", ",")} kg` : "Todavía no tienes RM en este ejercicio"}</Text>
        {rmPropio ? <Pressable onPress={borrar} disabled={guardando} hitSlop={8} accessibilityRole="button"><Text style={styles.borrar}>Borrar</Text></Pressable> : null}
      </View>
      <Text style={styles.ayuda}>
        {rmPropio ? "Lo pusiste tú. Cuando tu entrenador te tome el RM, se usará el suyo." : "Pon un peso que ya levantas y cuántas veces, y te decimos los kilos de cada serie."}
        {conBarra ? " Incluye la barra de 20 kg." : ""}
      </Text>
      <View style={styles.fila}>
        <View style={styles.campo}>
          <Text style={styles.etiqueta}>Peso (kg)</Text>
          <TextInput style={styles.input} keyboardType="decimal-pad" value={peso} onChangeText={(v) => { setPeso(v); setError(""); }} accessibilityLabel="Peso en kilos" />
        </View>
        <View style={styles.campo}>
          <Text style={styles.etiqueta}>Repeticiones</Text>
          <TextInput style={styles.input} keyboardType="number-pad" selectTextOnFocus maxLength={2} value={reps} onChangeText={(v) => { setReps(v); setError(""); }} accessibilityLabel="Repeticiones" />
        </View>
        <Pressable style={[styles.boton, !puede && styles.botonInactivo]} onPress={calcular} disabled={!puede} accessibilityRole="button">
          {guardando ? <ActivityIndicator size="small" color={colors.white} /> : <Text style={styles.botonTexto}>Calcular</Text>}
        </Pressable>
      </View>
      {reps && !repsValidas ? <Text style={styles.error}>Las repeticiones van de 1 a 10.</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  caja: { gap: 9, marginTop: 12, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: "rgba(245,158,11,0.35)", backgroundColor: "rgba(245,158,11,0.08)" },
  cajaLista: { borderColor: "rgba(16,185,129,0.35)", backgroundColor: "rgba(16,185,129,0.07)" },
  fila: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  titulo: { flex: 1, color: colors.text, fontSize: 13, fontWeight: "900" },
  borrar: { color: "#B91C1C", fontSize: 12, fontWeight: "800" },
  ayuda: { color: colors.textSoft, fontSize: 12, lineHeight: 17 },
  campo: { flex: 1, gap: 4 },
  etiqueta: { color: colors.textSoft, fontSize: 11, fontWeight: "700" },
  input: { minHeight: 44, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, paddingHorizontal: 12, color: colors.text, fontSize: 15, fontWeight: "800" },
  boton: { minHeight: 44, minWidth: 92, borderRadius: 10, paddingHorizontal: 14, backgroundColor: colors.primaryDark, alignItems: "center", justifyContent: "center" },
  botonInactivo: { opacity: 0.4 },
  botonTexto: { color: colors.white, fontSize: 13, fontWeight: "900" },
  error: { color: "#B91C1C", fontSize: 12, fontWeight: "700" },
});
