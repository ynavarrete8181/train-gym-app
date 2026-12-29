import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import AppAviso from "../../../components/common/AppAviso";
import AppButton from "../../../components/common/AppButton";
import AppInput from "../../../components/common/AppInput";
import AppModal from "../../../components/common/AppModal";
import AppSegmentedSelector from "../../../components/common/AppSegmentedSelector";
import AppSelect from "../../../components/common/AppSelect";
import { colors } from "../../../styles/colors";
import { alternarDetalle, cambiarTipoCarga, CARGAS, MAX_SERIES, problemaFila, transferenciaVacia } from "../utils/rutina";
import { MODOS_TRANSFERENCIA, UNIDADES_TRANSFERENCIA } from "../utils/transferencias";
import { planificacionStyles } from "./planificacionStyles";

const MAX_TRANSFERENCIAS = 5;
const UNIDAD_CARGA = { KG: "Kg", PORCENTAJE_RM: "% del RM", RPE: "RPE (1 a 10)" };
const lista = (objeto) => Object.entries(objeto).map(([value, label]) => ({ value, label }));

/** Un ejercicio del día: series iguales o por serie, carga, descanso, notas y transferencias. */
export default function EjercicioRutinaModal({ fila, nuevo, ejercicios, nombreDe, onClose, onListo }) {
  const [f, setF] = useState(fila);
  const [problema, setProblema] = useState("");
  const cambiar = (campo) => (valor) => setF((a) => ({ ...a, [campo]: valor }));
  const opciones = useMemo(() => {
    const activos = ejercicios.map((e) => ({ value: e.id, label: e.nombre, detalle: [e.grupo_muscular, e.mide_rm ? "se le toma RM" : null].filter(Boolean).join(" · ") }));
    // Uno inactivo ya guardado en la rutina se sigue mostrando.
    const usados = [fila.ejercicio_id, ...fila.transferencias.map((t) => t.ejercicio_id)].filter((id) => id && !activos.some((o) => Number(o.value) === Number(id)));
    return [...usados.map((id) => ({ value: id, label: nombreDe(id), detalle: "Inactivo" })), ...activos];
  }, [ejercicios, fila, nombreDe]);

  const conCarga = f.tipo_carga !== "LIBRE";
  const cambiarSerie = (n, campo, valor) => cambiar("detalle")(f.detalle.map((s, i) => (i === n ? { ...s, [campo]: valor } : s)));
  const cambiarTransferencia = (n, cambios) => cambiar("transferencias")(f.transferencias.map((t, i) => (i === n ? { ...t, ...cambios } : t)));
  const sinRm = f.tipo_carga === "PORCENTAJE_RM" && ejercicios.find((e) => Number(e.id) === Number(f.ejercicio_id))?.mide_rm === false;
  const listo = () => { const p = problemaFila(f); if (p) setProblema(p); else onListo(f); };

  return <AppModal visible title={nuevo ? "Agregar ejercicio" : "Editar ejercicio"} icon="dumbbell" onClose={onClose}
    footer={<View style={{ gap: 8 }}>
      {problema ? <Text style={styles.problema}>{problema}</Text> : null}
      <View style={styles.fila}>
        <AppButton mode="outlined" style={{ flex: 1 }} onPress={onClose}>Cancelar</AppButton>
        <AppButton mode="contained" style={{ flex: 1 }} onPress={listo}>Listo</AppButton>
      </View>
    </View>}>
    <AppSelect label="Ejercicio" value={f.ejercicio_id} onChange={cambiar("ejercicio_id")} options={opciones} placeholder="Buscar ejercicio" />
    <AppInput label="Bloque (opcional)" placeholder="Fuerza" value={f.bloque} onChangeText={cambiar("bloque")} maxLength={120} />

    <Text style={planificacionStyles.label}>Carga</Text>
    <AppSegmentedSelector horizontal={false} columns={4} compact value={f.tipo_carga} onChange={(tipo) => setF((a) => cambiarTipoCarga(a, tipo))} options={lista(CARGAS)} />
    {sinRm ? <AppAviso tipo="warning">A este ejercicio no se le toma RM: el deportista verá el porcentaje, pero no los kilos.</AppAviso> : null}

    <Text style={planificacionStyles.label}>Series</Text>
    <AppSegmentedSelector horizontal={false} columns={2} compact value={f.detalle ? "DISTINTAS" : "IGUALES"}
      onChange={(modo) => { if ((modo === "DISTINTAS") !== Boolean(f.detalle)) setF(alternarDetalle); }}
      options={[{ value: "IGUALES", label: "Todas iguales" }, { value: "DISTINTAS", label: "Cada una distinta" }]} />
    {f.detalle ? <>
      {f.detalle.map((s, n) => <View key={n} style={styles.fila}>
        <Text style={styles.serie}>S{n + 1}</Text>
        {conCarga ? <View style={{ flex: 1 }}><AppInput label={UNIDAD_CARGA[f.tipo_carga]} accessibilityLabel={`Carga de la serie ${n + 1}`} keyboardType="decimal-pad" value={s.carga} onChangeText={(v) => cambiarSerie(n, "carga", v)} /></View> : null}
        <View style={{ flex: 1 }}><AppInput label="Reps" accessibilityLabel={`Repeticiones de la serie ${n + 1}`} value={s.repeticiones} onChangeText={(v) => cambiarSerie(n, "repeticiones", v)} /></View>
        <Quitar label={`Quitar serie ${n + 1}`} disabled={f.detalle.length === 1} onPress={() => cambiar("detalle")(f.detalle.filter((_, i) => i !== n))} />
      </View>)}
      <AppButton mode="text" icon="plus" disabled={f.detalle.length >= MAX_SERIES} onPress={() => cambiar("detalle")([...f.detalle, { ...f.detalle.at(-1) }])}>Otra serie</AppButton>
    </> : <View style={styles.fila}>
      <View style={{ flex: 1 }}><AppInput label="Series" keyboardType="number-pad" value={f.series} onChangeText={cambiar("series")} /></View>
      <View style={{ flex: 1 }}><AppInput label="Reps" placeholder="8-12" value={f.repeticiones} onChangeText={cambiar("repeticiones")} /></View>
      {conCarga ? <View style={{ flex: 1.2 }}><AppInput label={UNIDAD_CARGA[f.tipo_carga]} keyboardType="decimal-pad" value={f.carga_objetivo} onChangeText={cambiar("carga_objetivo")} /></View> : null}
    </View>}
    <AppInput label="Descanso (segundos)" keyboardType="number-pad" value={f.descanso_segundos} onChangeText={cambiar("descanso_segundos")} />
    <AppInput label="Notas" value={f.notas} onChangeText={cambiar("notas")} multiline maxLength={500} />

    {f.transferencias.map((t, n) => <View key={n} style={styles.transferencia}>
      <View style={styles.fila}>
        <Text style={[planificacionStyles.fuerte, { flex: 1 }]}>Transferencia</Text>
        <Quitar label={`Quitar transferencia ${n + 1}`} onPress={() => cambiar("transferencias")(f.transferencias.filter((_, i) => i !== n))} />
      </View>
      <AppSelect label="Ejercicio" placeholder="Saltos al cajón" value={t.ejercicio_id} onChange={(ejercicio_id) => cambiarTransferencia(n, { ejercicio_id })} options={opciones} />
      <AppInput label="Cantidad" keyboardType={t.unidad === "repeticiones" ? "default" : "decimal-pad"} value={t.cantidad} onChangeText={(cantidad) => cambiarTransferencia(n, { cantidad })} />
      <AppSegmentedSelector horizontal={false} columns={3} compact value={t.unidad} onChange={(unidad) => cambiarTransferencia(n, { unidad })} options={lista(UNIDADES_TRANSFERENCIA)} />
      <AppSegmentedSelector horizontal={false} columns={2} compact value={t.modo_aplicacion} onChange={(modo_aplicacion) => cambiarTransferencia(n, { modo_aplicacion })} options={lista(MODOS_TRANSFERENCIA)} />
    </View>)}
    {f.transferencias.length < MAX_TRANSFERENCIAS ? <AppButton mode="text" icon="swap-horizontal" onPress={() => cambiar("transferencias")([...f.transferencias, transferenciaVacia()])}>
      {f.transferencias.length ? "Otra transferencia" : "Agregar transferencia"}
    </AppButton> : null}
  </AppModal>;
}

function Quitar({ label, disabled, onPress }) {
  return <Pressable onPress={onPress} disabled={disabled} hitSlop={6} accessibilityRole="button" accessibilityLabel={label} style={[styles.quitar, disabled && { opacity: 0.25 }]}>
    <MaterialCommunityIcons name="close" size={20} color={colors.danger} />
  </Pressable>;
}

const styles = StyleSheet.create({
  fila: { flexDirection: "row", alignItems: "center", gap: 8 },
  serie: { width: 26, fontSize: 13, fontWeight: "900", color: colors.muted },
  quitar: { width: 34, height: 40, alignItems: "center", justifyContent: "center" },
  transferencia: { gap: 10, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: "#FED7AA", backgroundColor: "#FFF7ED" },
  problema: { color: colors.danger, fontWeight: "700", fontSize: 13 },
});
