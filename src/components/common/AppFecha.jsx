import { useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import AppButton from "./AppButton";
import AppCampoSelector from "./AppCampoSelector";
import { colors } from "../../styles/colors";
import { fechaCorta, hoyEcuador } from "../../utils/fechas";

const INICIALES = ["L", "M", "M", "J", "V", "S", "D"];
const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const iso = (anio, mes, dia) => new Date(Date.UTC(anio, mes, dia)).toISOString().slice(0, 10);

/** Fecha en formato AAAA-MM-DD elegida en un calendario que empieza en lunes. */
export default function AppFecha({ label, value, onChange, min, max, ayuda, opcional = false, disabled }) {
  const [abierto, setAbierto] = useState(false);
  const [vista, setVista] = useState({ anio: 2026, mes: 0 });
  const hoy = hoyEcuador();
  const abrir = () => {
    const [anio, mes] = (value || hoy).split("-").map(Number);
    setVista({ anio, mes: mes - 1 });
    setAbierto(true);
  };
  const mover = (paso) => setVista(({ anio, mes }) => { const d = new Date(Date.UTC(anio, mes + paso, 1)); return { anio: d.getUTCFullYear(), mes: d.getUTCMonth() }; });
  const elegir = (fecha) => { onChange(fecha); setAbierto(false); };

  const vacios = (new Date(Date.UTC(vista.anio, vista.mes, 1)).getUTCDay() + 6) % 7;
  const dias = new Date(Date.UTC(vista.anio, vista.mes + 1, 0)).getUTCDate();
  const celdas = [...Array(vacios).fill(null), ...Array.from({ length: dias }, (_, i) => i + 1)];

  return <>
    <AppCampoSelector label={label} texto={value ? fechaCorta(value) : ""} placeholder={opcional ? "Sin fecha" : "Elegir fecha"} icon="calendar" ayuda={ayuda} disabled={disabled} onPress={abrir} />
    <Modal transparent visible={abierto} animationType="fade" onRequestClose={() => setAbierto(false)}>
      <Pressable style={styles.fondo} onPress={() => setAbierto(false)}>
        <Pressable style={styles.caja} onPress={() => {}}>
          <View style={styles.cabecera}>
            <Pressable onPress={() => mover(-1)} hitSlop={8} style={styles.flecha} accessibilityLabel="Mes anterior"><MaterialCommunityIcons name="chevron-left" size={26} color={colors.text} /></Pressable>
            <Text style={styles.mes}>{MESES[vista.mes]} {vista.anio}</Text>
            <Pressable onPress={() => mover(1)} hitSlop={8} style={styles.flecha} accessibilityLabel="Mes siguiente"><MaterialCommunityIcons name="chevron-right" size={26} color={colors.text} /></Pressable>
          </View>
          <View style={styles.rejilla}>
            {INICIALES.map((d, i) => <Text key={i} style={styles.inicial}>{d}</Text>)}
            {celdas.map((dia, i) => {
              if (!dia) return <View key={`v${i}`} style={styles.celda} />;
              const fecha = iso(vista.anio, vista.mes, dia);
              const bloqueada = (min && fecha < min) || (max && fecha > max);
              const activa = fecha === value;
              return <Pressable key={fecha} disabled={Boolean(bloqueada)} onPress={() => elegir(fecha)} style={styles.celda} accessibilityRole="button" accessibilityLabel={fechaCorta(fecha)} accessibilityState={{ selected: activa }}>
                <View style={[styles.dia, fecha === hoy && styles.hoy, activa && styles.activa]}>
                  <Text style={[styles.numero, bloqueada && { color: colors.textMuted, fontWeight: "500" }]}>{dia}</Text>
                </View>
              </Pressable>;
            })}
          </View>
          <View style={styles.acciones}>
            {opcional && value ? <AppButton mode="outlined" style={{ flex: 1 }} onPress={() => elegir("")}>Quitar</AppButton> : null}
            <AppButton mode="outlined" style={{ flex: 1 }} onPress={() => setAbierto(false)}>Cerrar</AppButton>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  </>;
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: "rgba(15, 23, 42, 0.58)", justifyContent: "center", padding: 22 },
  caja: { backgroundColor: colors.white, borderRadius: 20, padding: 16, gap: 10 },
  cabecera: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  flecha: { width: 42, height: 42, alignItems: "center", justifyContent: "center" },
  mes: { fontSize: 16, fontWeight: "900", color: colors.text },
  rejilla: { flexDirection: "row", flexWrap: "wrap" },
  inicial: { width: "14.28%", textAlign: "center", fontSize: 12, fontWeight: "800", color: colors.muted, paddingVertical: 6 },
  celda: { width: "14.28%", height: 44, alignItems: "center", justifyContent: "center" },
  dia: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  hoy: { borderWidth: 1.5, borderColor: colors.primary },
  activa: { backgroundColor: colors.primary },
  numero: { fontSize: 14, fontWeight: "800", color: colors.text },
  acciones: { flexDirection: "row", gap: 8 },
});
