import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import AppAviso from "../../../components/common/AppAviso";
import AppConfirmacion from "../../../components/common/AppConfirmacion";
import AppInput from "../../../components/common/AppInput";
import { normalizeApiError } from "../../../services/apiClient";
import { colors } from "../../../styles/colors";
import { copiarRutina } from "../services/planificacionService";
import { aNumero } from "../utils/rm";
import { DIA_CORTO, DIA_LARGO, DIAS, MAX_SEMANAS } from "../utils/rutina";
import { planificacionStyles } from "./planificacionStyles";

const MAX_DESTINOS = 52;

/** Copia el día abierto a otros días, o la semana completa a otras semanas (con subida de carga). */
export default function CopiarRutinaModal({ planId, modo, semana, dia, onClose, onCopiada }) {
  const porSemana = modo === "semana";
  const [form, setForm] = useState(() => ({ desde: String(porSemana ? Math.min(MAX_SEMANAS, semana + 1) : semana), hasta: String(porSemana ? Math.min(MAX_SEMANAS, semana + 3) : semana), dias: [], incremento: "" }));
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const cambiar = (campo) => (valor) => setForm((f) => ({ ...f, [campo]: valor }));

  const desde = Number(form.desde);
  const hasta = Number(form.hasta);
  const semanas = Number.isInteger(desde) && Number.isInteger(hasta) && desde >= 1 && hasta >= desde && hasta <= MAX_SEMANAS ? Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i) : [];
  const destinos = porSemana ? semanas.filter((s) => s !== semana).map((s) => ({ semana: s }))
    : semanas.flatMap((s) => form.dias.map((d) => ({ semana: s, dia: d }))).filter((d) => !(d.semana === semana && d.dia === dia));
  const incremento = form.incremento.trim() ? aNumero(form.incremento) : 0;
  const incrementoValido = incremento >= -20 && incremento <= 20;

  const copiar = async () => {
    setOcupado(true);
    setError("");
    try {
      const r = await copiarRutina(planId, { semana_origen: semana, dia_origen: porSemana ? null : dia, destinos, incremento: porSemana ? incremento : 0 });
      onCopiada(r.datos);
    } catch (e) { setError(normalizeApiError(e, "No se pudo copiar.")); setOcupado(false); }
  };

  return <AppConfirmacion visible titulo={porSemana ? `Copiar la semana ${semana}` : `Copiar ${DIA_LARGO[dia]} · semana ${semana}`} icon="content-copy" textoConfirmar="Sí, copiar"
    descripcion="Lo que ya haya en el destino se reemplaza." cargando={ocupado} error={error} deshabilitado={!destinos.length || destinos.length > MAX_DESTINOS || !incrementoValido} onClose={onClose} onConfirmar={copiar}>
    <View style={{ flexDirection: "row", gap: 8 }}>
      <View style={{ flex: 1 }}><AppInput label="Desde la semana" keyboardType="number-pad" value={form.desde} onChangeText={cambiar("desde")} /></View>
      <View style={{ flex: 1 }}><AppInput label="Hasta la semana" keyboardType="number-pad" value={form.hasta} onChangeText={cambiar("hasta")} /></View>
    </View>
    {porSemana ? <>
      <AppInput label="Subir la carga por semana (%)" placeholder="0" keyboardType="numbers-and-punctuation" value={form.incremento} onChangeText={cambiar("incremento")} />
      <Text style={planificacionStyles.meta}>Solo kg y % del RM, de -20 a 20. Ej.: 5 → una semana después +5 %, dos semanas después +10 %.</Text>
    </> : <>
      <Text style={planificacionStyles.label}>Días de destino</Text>
      <View style={{ flexDirection: "row", gap: 5 }}>
        {DIAS.map((d) => {
          const marcado = form.dias.includes(d);
          return <Pressable key={d} accessibilityRole="checkbox" accessibilityLabel={DIA_LARGO[d]} accessibilityState={{ checked: marcado }} style={[styles.dia, marcado && styles.marcado]}
            onPress={() => cambiar("dias")(marcado ? form.dias.filter((x) => x !== d) : [...form.dias, d])}><Text style={planificacionStyles.fuerte}>{DIA_CORTO[d]}</Text></Pressable>;
        })}
      </View>
    </>}
    {destinos.length > MAX_DESTINOS ? <AppAviso tipo="warning">Son demasiados destinos: copia hasta 52 a la vez.</AppAviso>
      : destinos.length ? <AppAviso>{`Se copiará a ${destinos.length} ${porSemana ? "semana(s)" : "día(s)"}.`}</AppAviso> : null}
  </AppConfirmacion>;
}

const styles = StyleSheet.create({
  dia: { flex: 1, minHeight: 42, alignItems: "center", justifyContent: "center", borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white },
  marcado: { backgroundColor: colors.primary, borderColor: colors.primary },
});
