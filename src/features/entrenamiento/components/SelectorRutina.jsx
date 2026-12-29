import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import { colors } from "../../../styles/colors";
import { DIA_CORTO, DIAS } from "../utils/rutina";

const chip = (activa) => [styles.chip, activa && styles.activa];
const texto = (activa) => [styles.texto, activa && { color: colors.white }];

/** Su rutina y las publicadas en la pizarra de su sede; con una sola no hay nada que elegir. */
export function SelectorOpciones({ opciones, elegida, propia, onElegir }) {
  if (opciones.length < 2) return null;
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.fila}>
    {opciones.map((o) => {
      const activa = o.id === elegida?.id;
      return <Pressable key={o.id} onPress={() => onElegir(o.id)} accessibilityRole="button" accessibilityState={{ selected: activa }} style={chip(activa)}>
        <Text style={texto(activa)}>{o.tipo === "PROPIA" ? propia : o.nombre}</Text>
      </Pressable>;
    })}
  </ScrollView>;
}

export function SelectorSemana({ total, semana, enCurso, onSemana }) {
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.fila}>
    {Array.from({ length: total }, (_, i) => i + 1).map((n) => <Pressable key={n} onPress={() => onSemana(n)} accessibilityRole="button" accessibilityState={{ selected: semana === n }} style={chip(semana === n)}>
      <Text style={texto(semana === n)}>Semana {n}{n === Number(enCurso) ? " · actual" : ""}</Text>
    </Pressable>)}
  </ScrollView>;
}

/** `conRutina`: días con ejercicios, marcados con un punto. */
export function SelectorDia({ dia, conRutina, onDia }) {
  return <View style={styles.dias}>
    {DIAS.map((d) => <Pressable key={d} onPress={() => onDia(d)} accessibilityRole="button" accessibilityState={{ selected: dia === d }} style={[styles.dia, dia === d && styles.activa]}>
      <Text style={texto(dia === d)}>{DIA_CORTO[d]}</Text>
      {conRutina ? <View style={[styles.punto, conRutina.includes(d) && { backgroundColor: colors.success }]} /> : null}
    </Pressable>)}
  </View>;
}

const styles = StyleSheet.create({
  fila: { gap: 9, paddingVertical: 2 },
  chip: { borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, paddingHorizontal: 15, paddingVertical: 10 },
  activa: { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark },
  texto: { fontSize: 12, fontWeight: "800", color: colors.text },
  dias: { flexDirection: "row", gap: 4, justifyContent: "space-between" },
  dia: { flex: 1, alignItems: "center", gap: 4, paddingVertical: 11, borderRadius: 11, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  punto: { width: 5, height: 5, borderRadius: 3 },
});
