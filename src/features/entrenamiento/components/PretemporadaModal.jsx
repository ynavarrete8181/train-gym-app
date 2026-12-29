import { useState } from "react";
import AppConfirmacion from "../../../components/common/AppConfirmacion";
import AppFecha from "../../../components/common/AppFecha";
import AppSelect from "../../../components/common/AppSelect";
import { normalizeApiError } from "../../../services/apiClient";
import { hoyEcuador, proximoLunes, sumarDias } from "../../../utils/fechas";
import { crearPretemporada } from "../services/planificacionService";
import { opcionesModelo } from "./UsarModeloModal";

const VACIA = "VACIA";
const DIAS_MES = 27; // 4 semanas, contando el primer día

/** Aparta al deportista del plan general por unas fechas (4 semanas si no se cambian). */
export default function PretemporadaModal({ deportista, modelos, sistemas, onClose, onCreada }) {
  const [form, setForm] = useState(() => {
    const inicio = proximoLunes();
    return { modelo_id: "", sistema: deportista.sistema || "", fecha_inicio: inicio, fecha_fin: sumarDias(inicio, DIAS_MES) };
  });
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const vacia = form.modelo_id === VACIA;
  const listo = form.fecha_fin >= form.fecha_inicio && form.modelo_id && (!vacia || form.sistema);

  const crear = async () => {
    setOcupado(true);
    setError("");
    try {
      const r = await crearPretemporada(deportista.id, { fecha_inicio: form.fecha_inicio, fecha_fin: form.fecha_fin, ...(vacia ? { sistema: form.sistema } : { modelo_id: form.modelo_id }) });
      onCreada(r.datos);
    } catch (e) { setError(normalizeApiError(e, "No se pudo crear la pretemporada.")); setOcupado(false); }
  };

  return <AppConfirmacion visible titulo="Pretemporada" icon="calendar-refresh" textoConfirmar="Sí, crear" cargando={ocupado} error={error} deshabilitado={!listo}
    descripcion="Mientras dura, manda sobre su plan actual, que no se borra. Al terminar vuelve solo a él o a la rutina de su membresía." onClose={onClose} onConfirmar={crear}>
    <AppSelect label="Rutina" value={form.modelo_id} onChange={(modelo_id) => setForm({ ...form, modelo_id })} options={[{ value: VACIA, label: "Armarla desde cero" }, ...opcionesModelo(modelos)]} />
    {vacia ? <AppSelect label="Sistema" value={form.sistema} onChange={(sistema) => setForm({ ...form, sistema })} options={sistemas.map((s) => ({ value: s, label: s }))} /> : null}
    <AppFecha label="Empieza el" value={form.fecha_inicio} onChange={(inicio) => setForm({ ...form, fecha_inicio: inicio, fecha_fin: sumarDias(inicio, DIAS_MES) })}
      ayuda="Mejor un lunes: cada semana de la rutina se cuenta desde este día." />
    <AppFecha label="Termina el" value={form.fecha_fin} min={form.fecha_inicio > hoyEcuador() ? form.fecha_inicio : hoyEcuador()} onChange={(fecha_fin) => setForm({ ...form, fecha_fin })} />
  </AppConfirmacion>;
}
