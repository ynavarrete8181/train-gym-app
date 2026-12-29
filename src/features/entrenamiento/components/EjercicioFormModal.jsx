import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Switch, Text } from "react-native-paper";
import AppConfirmacion from "../../../components/common/AppConfirmacion";
import AppInput from "../../../components/common/AppInput";
import AppSelect from "../../../components/common/AppSelect";
import { normalizeApiError } from "../../../services/apiClient";
import { colors } from "../../../styles/colors";
import { guardarEjercicio } from "../services/planificacionService";
import { planificacionStyles } from "./planificacionStyles";

// Un valor antiguo fuera de la lista se sigue mostrando para poder corregirlo.
const opciones = (valores = [], actual) => (actual && !valores.includes(actual) ? [actual, ...valores] : valores).map((v) => ({ value: v, label: v }));

export default function EjercicioFormModal({ ejercicio, listas, onClose, onGuardado }) {
  const [form, setForm] = useState(() => ({
    nombre: ejercicio.nombre || "", grupo_muscular: ejercicio.grupo_muscular || "", equipamiento: ejercicio.equipamiento || "Peso corporal", tipo_entrenamiento: ejercicio.tipo_entrenamiento || "",
    url_recurso: ejercicio.url_recurso || "", instrucciones: ejercicio.instrucciones || "", mide_rm: Boolean(ejercicio.mide_rm), activo: ejercicio.activo !== false,
  }));
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const cambiar = (campo) => (valor) => setForm((f) => ({ ...f, [campo]: valor }));

  const guardar = async () => {
    setOcupado(true);
    setError("");
    try {
      const r = await guardarEjercicio(ejercicio.id, { ...form, nombre: form.nombre.trim(), tipo_entrenamiento: form.tipo_entrenamiento || null, url_recurso: form.url_recurso.trim() || null, instrucciones: form.instrucciones.trim() || null });
      onGuardado(r.mensaje);
    } catch (e) { setError(normalizeApiError(e, "No se pudo guardar el ejercicio.")); setOcupado(false); }
  };
  const interruptor = (campo, texto) => <View style={styles.fila}>
    <Text style={[planificacionStyles.nombre, { flex: 1 }]}>{texto}</Text>
    <Switch value={form[campo]} onValueChange={cambiar(campo)} color={colors.primaryStrong} accessibilityLabel={texto} />
  </View>;

  return <AppConfirmacion visible titulo={ejercicio.id ? "Editar ejercicio" : "Nuevo ejercicio"} icon="dumbbell" textoConfirmar="Sí, guardar" cargando={ocupado} error={error}
    deshabilitado={!form.nombre.trim() || !form.grupo_muscular || !form.equipamiento} onClose={onClose} onConfirmar={guardar}>
    <AppInput label="Nombre" value={form.nombre} onChangeText={cambiar("nombre")} maxLength={150} />
    <AppSelect label="Grupo muscular" value={form.grupo_muscular} onChange={cambiar("grupo_muscular")} options={opciones(listas.grupos, ejercicio.grupo_muscular)} />
    <AppSelect label="Equipamiento" value={form.equipamiento} onChange={cambiar("equipamiento")} options={opciones(listas.equipamientos, ejercicio.equipamiento)} />
    <AppSelect label="Tipo de entrenamiento" value={form.tipo_entrenamiento} onChange={cambiar("tipo_entrenamiento")} options={[{ value: "", label: "Sin tipo" }, ...opciones(listas.tipos, ejercicio.tipo_entrenamiento)]} />
    <AppInput label="Enlace del video (YouTube)" value={form.url_recurso} onChangeText={cambiar("url_recurso")} autoCapitalize="none" autoCorrect={false} keyboardType="url" />
    <Text style={planificacionStyles.meta}>{ejercicio.video_path && !form.url_recurso ? "Tiene un video subido como archivo; si pegas un enlace, lo reemplaza." : "Sube el video a YouTube como «No listado» y pega aquí el enlace."}</Text>
    <AppInput label="Instrucciones" value={form.instrucciones} onChangeText={cambiar("instrucciones")} multiline />
    {interruptor("mide_rm", "Se le toma RM")}
    {interruptor("activo", "Activo")}
  </AppConfirmacion>;
}

const styles = StyleSheet.create({ fila: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 } });
