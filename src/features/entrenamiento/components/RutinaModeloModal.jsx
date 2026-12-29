import { useState } from "react";
import AppConfirmacion from "../../../components/common/AppConfirmacion";
import AppFecha from "../../../components/common/AppFecha";
import AppInput from "../../../components/common/AppInput";
import AppSelect from "../../../components/common/AppSelect";
import { normalizeApiError } from "../../../services/apiClient";
import { hoyEcuador } from "../../../utils/fechas";
import { guardarModelo } from "../services/planificacionService";
import { SEXOS } from "../utils/rutina";

const ESTADOS = [{ value: "BORRADOR", label: "Borrador" }, { value: "ACTIVO", label: "Activa" }, { value: "PAUSADO", label: "Pausada" }];
// Sin membresía: solo se ve cuando quien planifica la publica en la pizarra.
const SOLO_PIZARRA = "PIZARRA";
// La membresía solo sugiere el sistema; el entrenador puede cambiarlo.
const sistemaSugerido = (membresia = "") => (/h[ií]brido/i.test(membresia) ? "Híbrido" : /deportivo/i.test(membresia) ? "Deportivo General" : /musculaci/i.test(membresia) ? "Musculación" : "");

/** Datos de la rutina modelo; los días se arman después. */
export default function RutinaModeloModal({ modelo, catalogos, onClose, onGuardado }) {
  const [form, setForm] = useState(() => ({
    nombre: modelo?.nombre || "", sistema: modelo?.sistema || "", membresia_plan_id: modelo?.membresia_plan_id || SOLO_PIZARRA, genero: modelo?.genero || "",
    estado: modelo?.estado || "ACTIVO", fecha_inicio: String(modelo?.fecha_inicio || hoyEcuador()).slice(0, 10), objetivo: modelo?.objetivo || "", observaciones: modelo?.observaciones || "",
  }));
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const cambiar = (campo) => (valor) => setForm((f) => ({ ...f, [campo]: valor }));
  const soloPizarra = form.membresia_plan_id === SOLO_PIZARRA;

  const guardar = async () => {
    setOcupado(true);
    setError("");
    try {
      const r = await guardarModelo(modelo?.id, {
        ...form, nombre: form.nombre.trim(), membresia_plan_id: soloPizarra ? null : Number(form.membresia_plan_id), genero: form.genero || null,
        objetivo: form.objetivo.trim() || null, observaciones: form.observaciones.trim() || null,
      });
      onGuardado(r.datos, !modelo);
    } catch (e) { setError(normalizeApiError(e, "No se pudo guardar la rutina modelo.")); setOcupado(false); }
  };

  return <AppConfirmacion visible titulo={modelo ? "Editar rutina modelo" : "Nueva rutina modelo"} icon="view-week-outline" textoConfirmar="Sí, guardar" cargando={ocupado} error={error}
    descripcion={modelo ? "" : "Se crea vacía y enseguida armas sus días."} deshabilitado={!form.nombre.trim() || !form.sistema} onClose={onClose} onConfirmar={guardar}>
    <AppInput label="Nombre" placeholder="Híbrido mujer · fuerza" value={form.nombre} onChangeText={cambiar("nombre")} maxLength={150} />
    <AppSelect label="Para quién es" value={form.membresia_plan_id}
      onChange={(valor, opcion) => setForm((f) => ({ ...f, membresia_plan_id: valor, sistema: f.sistema || sistemaSugerido(opcion.label) }))}
      ayuda={soloPizarra ? "La ven todos cuando la publicas en Pizarra." : "Es la rutina fija de esa membresía. También se puede publicar en la pizarra."}
      options={[{ value: SOLO_PIZARRA, label: "Para la pizarra (todos)" }, ...(catalogos.membresias || []).map((m) => ({ value: m.id, label: m.nombre }))]} />
    <AppSelect label="Sistema" value={form.sistema} onChange={cambiar("sistema")} options={(catalogos.sistemas || []).map((s) => ({ value: s, label: s }))} />
    <AppSelect label="Sexo" value={form.genero} onChange={cambiar("genero")} options={[{ value: "", label: "Mujeres y hombres" }, ...Object.entries(SEXOS).map(([value, label]) => ({ value, label }))]} />
    <AppSelect label="Estado" value={form.estado} onChange={cambiar("estado")} options={ESTADOS}
      ayuda={form.estado !== "ACTIVO" ? "No la ve ningún cliente todavía." : soloPizarra ? "Lista para elegirla en la pizarra." : "La ven en la app los clientes de esa membresía y sexo sin plan propio."} />
    <AppFecha label="El grupo empieza el" value={form.fecha_inicio} onChange={cambiar("fecha_inicio")} ayuda="Esa es la semana 1 para todos. Cambia cada lunes y quien llega después entra en la semana del grupo." />
    <AppInput label="Objetivo" value={form.objetivo} onChangeText={cambiar("objetivo")} multiline maxLength={1000} />
    <AppInput label="Observaciones" value={form.observaciones} onChangeText={cambiar("observaciones")} multiline maxLength={1000} />
  </AppConfirmacion>;
}
