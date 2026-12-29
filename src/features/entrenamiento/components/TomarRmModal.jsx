import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import AppConfirmacion from "../../../components/common/AppConfirmacion";
import AppFecha from "../../../components/common/AppFecha";
import AppInput from "../../../components/common/AppInput";
import { normalizeApiError } from "../../../services/apiClient";
import { hoyEcuador } from "../../../utils/fechas";
import { guardarMarcasRm } from "../services/planificacionService";
import { aNumero, calcularRm, kilos } from "../utils/rm";
import { planificacionStyles } from "./planificacionStyles";

/** RM inicial a ojo o prueba de fin de mes, con todos los ejercicios marcados a la vez. */
export default function TomarRmModal({ deportista, tipo, ejercicios, onClose, onGuardado }) {
  const inicial = tipo === "INICIAL";
  const [fecha, setFecha] = useState(hoyEcuador());
  const [filas, setFilas] = useState({});
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const cambiar = (id, campo, valor) => setFilas((f) => ({ ...f, [id]: { ...f[id], [campo]: valor } }));
  const repeticiones = (id) => Number(filas[id]?.repeticiones || 1);
  const marcas = ejercicios.filter((e) => aNumero(filas[e.ejercicio_id]?.peso) > 0)
    .map((e) => ({ ejercicio_id: e.ejercicio_id, peso: aNumero(filas[e.ejercicio_id].peso), ...(inicial ? {} : { repeticiones: repeticiones(e.ejercicio_id) }) }));

  const guardar = async () => {
    setOcupado(true);
    setError("");
    try {
      const r = await guardarMarcasRm(deportista.id, { tipo, fecha_registro: fecha, marcas });
      onGuardado(r.mensaje);
    } catch (e) { setError(normalizeApiError(e, "No se pudo guardar el RM.")); setOcupado(false); }
  };

  const ayuda = (e) => {
    const reps = repeticiones(e.ejercicio_id);
    const rm = calcularRm({ tipo: inicial || reps === 1 ? "DIRECTO" : "ESTIMADO", peso: filas[e.ejercicio_id]?.peso, repeticiones: reps });
    if (rm == null) return e.actual != null ? `Actual: ${kilos(e.actual)}` : "Sin RM todavía";
    const cambio = e.actual != null ? rm - e.actual : null;
    return `RM ${kilos(rm)}${cambio == null ? "" : ` · ${cambio > 0 ? "+" : ""}${kilos(cambio)}`}`;
  };

  return <AppConfirmacion visible titulo={inicial ? "RM inicial a ojo" : "Prueba de RM"} icon="weight-lifter" textoConfirmar="Sí, guardar" cargando={ocupado} error={error}
    descripcion={inicial ? "Pon el máximo que calculas para cada ejercicio. Las cargas en % se calculan desde aquí hasta la prueba." : "Escribe el peso levantado y las repeticiones (1 a 10). Deja vacío lo que no se probó."}
    deshabilitado={!marcas.length} onClose={onClose} onConfirmar={guardar}>
    <AppFecha label="Fecha" value={fecha} max={hoyEcuador()} onChange={setFecha} />
    {ejercicios.map((e) => <View key={e.ejercicio_id} style={styles.fila}>
      <View style={{ flex: 1 }}>
        <Text style={planificacionStyles.nombre}>{e.nombre}</Text>
        <Text style={planificacionStyles.meta}>{ayuda(e)}</Text>
      </View>
      <View style={styles.campo}><AppInput label="Kg" accessibilityLabel={`Kilos de ${e.nombre}`} keyboardType="decimal-pad" value={filas[e.ejercicio_id]?.peso || ""} onChangeText={(v) => cambiar(e.ejercicio_id, "peso", v)} /></View>
      {inicial ? null : <View style={styles.campo}><AppInput label="Reps" accessibilityLabel={`Repeticiones de ${e.nombre}`} placeholder="1" keyboardType="number-pad" value={filas[e.ejercicio_id]?.repeticiones || ""} onChangeText={(v) => cambiar(e.ejercicio_id, "repeticiones", v)} /></View>}
    </View>)}
  </AppConfirmacion>;
}

const styles = StyleSheet.create({
  fila: { flexDirection: "row", alignItems: "center", gap: 8 },
  campo: { width: 78 },
});
