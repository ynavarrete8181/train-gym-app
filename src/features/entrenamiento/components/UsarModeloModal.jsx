import { useState } from "react";
import AppConfirmacion from "../../../components/common/AppConfirmacion";
import AppFecha from "../../../components/common/AppFecha";
import AppSelect from "../../../components/common/AppSelect";
import { normalizeApiError } from "../../../services/apiClient";
import { proximoLunes } from "../../../utils/fechas";
import { asignarModelo } from "../services/planificacionService";
import { sexoDe } from "../utils/rutina";

export const opcionesModelo = (modelos) => modelos.map((m) => ({ value: m.id, label: m.nombre, detalle: [m.sistema, sexoDe(m.genero), `${m.semanas} semana(s)`].filter(Boolean).join(" · ") }));

/** Copia una rutina modelo como plan propio del deportista. */
export default function UsarModeloModal({ deportista, modelos, onClose, onCreado }) {
  const [form, setForm] = useState({ modelo_id: "", fecha_inicio: proximoLunes() });
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");

  const copiar = async () => {
    setOcupado(true);
    setError("");
    try {
      const r = await asignarModelo(form.modelo_id, { cliente_id: deportista.id, fecha_inicio: form.fecha_inicio });
      onCreado(r.datos);
    } catch (e) { setError(normalizeApiError(e, "No se pudo copiar la rutina modelo.")); setOcupado(false); }
  };

  return <AppConfirmacion visible titulo="Usar rutina modelo" icon="content-copy" textoConfirmar="Sí, copiar" cargando={ocupado} error={error}
    descripcion="Se copia como plan propio del deportista. Luego puedes ajustarla sin cambiar la rutina modelo."
    deshabilitado={!form.modelo_id || !form.fecha_inicio} onClose={onClose} onConfirmar={copiar}>
    <AppSelect label="Rutina modelo" value={form.modelo_id} onChange={(modelo_id) => setForm({ ...form, modelo_id })} options={opcionesModelo(modelos)} />
    <AppFecha label="Empieza el" value={form.fecha_inicio} onChange={(fecha_inicio) => setForm({ ...form, fecha_inicio })} ayuda="Mejor un lunes: cada semana de la rutina se cuenta desde este día." />
  </AppConfirmacion>;
}
