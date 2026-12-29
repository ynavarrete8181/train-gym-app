import { useState } from "react";
import AppConfirmacion from "../../../components/common/AppConfirmacion";
import AppFecha from "../../../components/common/AppFecha";
import AppInput from "../../../components/common/AppInput";
import AppSelect from "../../../components/common/AppSelect";
import { normalizeApiError } from "../../../services/apiClient";
import { hoyEcuador } from "../../../utils/fechas";
import { guardarPlan } from "../services/planificacionService";

const ESTADOS = [
  { value: "BORRADOR", label: "Borrador", detalle: "Todavía no lo ve el deportista" }, { value: "ACTIVO", label: "Activo", detalle: "Lo ve en su app desde la fecha de inicio" },
  { value: "PAUSADO", label: "Pausado" }, { value: "FINALIZADO", label: "Finalizado" },
];
const fecha = (valor) => String(valor || "").slice(0, 10);

/** Datos del plan propio; la rutina se arma después. */
export default function PlanFormModal({ deportista, plan, catalogos, onClose, onGuardado }) {
  const [form, setForm] = useState(() => ({
    nombre: plan?.nombre || "", sistema: plan?.sistema || "", entrenador_id: plan?.entrenador_id || "", fecha_inicio: fecha(plan?.fecha_inicio) || hoyEcuador(),
    fecha_fin: fecha(plan?.fecha_fin), estado: plan?.estado || "BORRADOR", objetivo: plan?.objetivo || "", observaciones: plan?.observaciones || "",
  }));
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const cambiar = (campo) => (valor) => setForm((f) => ({ ...f, [campo]: valor }));

  const guardar = async () => {
    setOcupado(true);
    setError("");
    try {
      const r = await guardarPlan(plan?.id, {
        ...form, cliente_id: deportista.id, nombre: form.nombre.trim(), entrenador_id: form.entrenador_id || null, fecha_fin: form.fecha_fin || null,
        objetivo: form.objetivo.trim() || null, observaciones: form.observaciones.trim() || null,
      });
      onGuardado(r.datos, !plan);
    } catch (e) { setError(normalizeApiError(e, "No se pudo guardar el plan.")); setOcupado(false); }
  };

  return <AppConfirmacion visible titulo={plan ? "Editar plan" : "Plan nuevo"} icon="clipboard-edit-outline" textoConfirmar="Sí, guardar" cargando={ocupado} error={error}
    descripcion={plan ? "" : "Se crea vacío y enseguida armas sus días."} deshabilitado={!form.nombre.trim() || !form.sistema || !form.fecha_inicio || (plan?.es_pretemporada && !form.fecha_fin)} onClose={onClose} onConfirmar={guardar}>
    <AppInput label="Nombre del plan" value={form.nombre} onChangeText={cambiar("nombre")} maxLength={150} />
    <AppSelect label="Sistema" value={form.sistema} onChange={cambiar("sistema")} options={(catalogos.sistemas || []).map((s) => ({ value: s, label: s }))} />
    <AppSelect label="Estado" value={form.estado} onChange={cambiar("estado")} options={ESTADOS} />
    <AppFecha label="Empieza el" value={form.fecha_inicio}
      onChange={(inicio) => setForm((f) => ({ ...f, fecha_inicio: inicio, fecha_fin: f.fecha_fin && f.fecha_fin < inicio ? "" : f.fecha_fin }))} />
    <AppFecha label="Termina el" value={form.fecha_fin} min={form.fecha_inicio} opcional={!plan?.es_pretemporada} onChange={cambiar("fecha_fin")} />
    <AppSelect label="Entrenador" value={form.entrenador_id} onChange={cambiar("entrenador_id")}
      options={[{ value: "", label: "Sin asignar" }, ...(catalogos.entrenadores || []).map((e) => ({ value: e.id, label: e.nombre }))]} />
    <AppInput label="Objetivo" value={form.objetivo} onChangeText={cambiar("objetivo")} multiline />
    <AppInput label="Observaciones" value={form.observaciones} onChangeText={cambiar("observaciones")} multiline />
  </AppConfirmacion>;
}
