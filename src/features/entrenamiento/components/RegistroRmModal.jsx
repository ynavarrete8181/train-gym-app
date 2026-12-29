import { useState } from "react";
import { Text } from "react-native-paper";
import AppConfirmacion from "../../../components/common/AppConfirmacion";
import AppFecha from "../../../components/common/AppFecha";
import AppInput from "../../../components/common/AppInput";
import AppSelect from "../../../components/common/AppSelect";
import { normalizeApiError } from "../../../services/apiClient";
import { hoyEcuador } from "../../../utils/fechas";
import { actualizarRegistroRm } from "../services/planificacionService";
import { aNumero, calcularRm, kilos, TIPOS_RM, tipoRmEditable } from "../utils/rm";
import { planificacionStyles } from "./planificacionStyles";

/** Corrige un RM ya registrado. */
export default function RegistroRmModal({ deportista, registro, onClose, onGuardado }) {
  const [form, setForm] = useState({
    tipo: tipoRmEditable(registro.tipo_registro), peso: String(Number(registro.peso)), repeticiones: String(registro.repeticiones || ""),
    fecha: String(registro.fecha_registro).slice(0, 10), observaciones: registro.observaciones || "",
  });
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const cambiar = (campo) => (valor) => setForm((f) => ({ ...f, [campo]: valor }));
  const rm = calcularRm(form);

  const guardar = async () => {
    setOcupado(true);
    setError("");
    try {
      const r = await actualizarRegistroRm(registro.id, {
        cliente_id: deportista.id, ejercicio_id: registro.ejercicio_id, tipo_registro: form.tipo, peso: aNumero(form.peso),
        repeticiones: form.tipo === "ESTIMADO" ? Number(form.repeticiones) : null, fecha_registro: form.fecha, observaciones: form.observaciones.trim() || null,
      });
      onGuardado(r.mensaje);
    } catch (e) { setError(normalizeApiError(e, "No se pudo corregir el RM.")); setOcupado(false); }
  };

  return <AppConfirmacion visible titulo="Corregir RM" icon="pencil-outline" descripcion={registro.ejercicio_nombre} textoConfirmar="Sí, guardar" cargando={ocupado} error={error}
    deshabilitado={rm == null} onClose={onClose} onConfirmar={guardar}>
    <AppSelect label="Cómo se tomó" value={form.tipo} onChange={cambiar("tipo")} options={Object.entries(TIPOS_RM).map(([value, label]) => ({ value, label }))} />
    <AppInput label="Peso (kg)" keyboardType="decimal-pad" value={form.peso} onChangeText={cambiar("peso")} />
    {form.tipo === "ESTIMADO" ? <AppInput label="Repeticiones (1 a 10)" keyboardType="number-pad" value={form.repeticiones} onChangeText={cambiar("repeticiones")} /> : null}
    <Text style={planificacionStyles.fuerte}>{rm == null ? "Completa el peso y las repeticiones." : `RM ${kilos(rm)}`}</Text>
    <AppFecha label="Fecha" value={form.fecha} max={hoyEcuador()} onChange={cambiar("fecha")} />
    <AppInput label="Observaciones" value={form.observaciones} onChangeText={cambiar("observaciones")} multiline />
  </AppConfirmacion>;
}
