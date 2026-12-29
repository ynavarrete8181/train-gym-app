import { useState } from "react";
import AppAviso from "../../../components/common/AppAviso";
import AppConfirmacion from "../../../components/common/AppConfirmacion";
import AppFecha from "../../../components/common/AppFecha";
import AppInput from "../../../components/common/AppInput";
import AppSelect from "../../../components/common/AppSelect";
import { normalizeApiError } from "../../../services/apiClient";
import { proximoLunes } from "../../../utils/fechas";
import { duplicarPlan } from "../services/planificacionService";

const AYUDA = {
  PIZARRA: "Para todos. Nadie la ve hasta que la elijas en Pizarra.",
  MEMBRESIA: "Queda en borrador. Al activarla la ven quienes tienen esa membresía.",
  PERSONAL: "Solo la ve esa persona en su app. Manda sobre el plan que tenga desde la fecha de inicio.",
  PRETEMPORADA: "Solo la ve esa persona. Al terminar vuelve sola a su plan anterior.",
};

/** Duplica una rutina modelo o un plan propio; la copia es independiente de la original. */
export default function DuplicarPlanModal({ origen, catalogos, deportistaId = null, onClose, onDuplicada }) {
  const [form, setForm] = useState(() => ({
    destino: origen.es_modelo ? "PIZARRA" : "PERSONAL", nombre: `${origen.nombre.replace(/( \(copia\))+$/, "")} (copia)`.slice(0, 150),
    fecha_inicio: proximoLunes(), cliente_id: deportistaId || "", entrenador_id: "",
  }));
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const cambiar = (campo) => (valor) => setForm((f) => ({ ...f, [campo]: valor }));
  const paraUno = form.destino === "PERSONAL" || form.destino === "PRETEMPORADA";
  const otraPersona = !origen.es_modelo && (!paraUno || (form.cliente_id && Number(form.cliente_id) !== Number(origen.cliente_id)));

  const duplicar = async () => {
    setOcupado(true);
    setError("");
    try {
      const r = await duplicarPlan(origen.id, {
        destino: form.destino, nombre: form.nombre.trim(), fecha_inicio: form.fecha_inicio,
        ...(paraUno ? { cliente_id: form.cliente_id } : {}), ...(form.destino === "PERSONAL" && form.entrenador_id ? { entrenador_id: form.entrenador_id } : {}),
      });
      onDuplicada(r.datos);
    } catch (e) { setError(normalizeApiError(e, "No se pudo duplicar la rutina.")); setOcupado(false); }
  };

  return <AppConfirmacion visible titulo="Duplicar rutina" icon="content-copy" textoConfirmar="Sí, duplicar" cargando={ocupado} error={error}
    descripcion={`Copia «${origen.nombre}» completa: semanas, días, series y transferencias. Cambiar la copia no toca la original.`}
    deshabilitado={!form.nombre.trim() || !form.fecha_inicio || (paraUno && !form.cliente_id)} onClose={onClose} onConfirmar={duplicar}>
    <AppSelect label="La copia es" value={form.destino} onChange={cambiar("destino")} ayuda={AYUDA[form.destino]} options={[
      { value: "PIZARRA", label: "Para la pizarra" },
      ...(origen.membresia_plan_id ? [{ value: "MEMBRESIA", label: `Para la membresía ${origen.membresia_plan_nombre || ""}`.trim() }] : []),
      { value: "PERSONAL", label: "Personalizada para un deportista" }, { value: "PRETEMPORADA", label: "Pretemporada de un deportista" },
    ]} />
    {paraUno ? <AppSelect label="Deportista" value={form.cliente_id} onChange={cambiar("cliente_id")}
      options={(catalogos.clientes || []).map((c) => ({ value: c.id, label: c.nombre, detalle: c.codigo_deportista }))} /> : null}
    <AppInput label="Nombre" value={form.nombre} onChangeText={cambiar("nombre")} maxLength={150} />
    <AppFecha label="Empieza el" value={form.fecha_inicio} onChange={cambiar("fecha_inicio")} />
    {form.destino === "PERSONAL" ? <AppSelect label="Entrenador" value={form.entrenador_id} onChange={cambiar("entrenador_id")}
      options={[{ value: "", label: "Sin asignar" }, ...(catalogos.entrenadores || []).map((e) => ({ value: e.id, label: e.nombre }))]} /> : null}
    {otraPersona ? <AppAviso>Viene de un plan personal: el objetivo y las observaciones no se copian. Revisa las notas de los ejercicios y el nombre.</AppAviso> : null}
  </AppConfirmacion>;
}
