import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { Text } from "react-native-paper";
import AppAviso from "../../../components/common/AppAviso";
import AppBadge from "../../../components/common/AppBadge";
import AppButton from "../../../components/common/AppButton";
import { normalizeApiError } from "../../../services/apiClient";
import { colors } from "../../../styles/colors";
import { fechaCorta } from "../../../utils/fechas";
import { obtenerModelos, obtenerPlanes } from "../services/planificacionService";
import DuplicarPlanModal from "./DuplicarPlanModal";
import PlanFormModal from "./PlanFormModal";
import { planificacionStyles as styles } from "./planificacionStyles";
import PretemporadaModal from "./PretemporadaModal";
import UsarModeloModal from "./UsarModeloModal";

const ESTADOS = { BORRADOR: ["Borrador", "warning"], ACTIVO: ["Activo", "success"], PAUSADO: ["Pausado", "purple"], FINALIZADO: ["Finalizado", "neutral"] };

/** Planes propios del deportista: crear, partir de una rutina modelo, pretemporada, duplicar y armar. */
export default function PlanesDeportista({ deportista, sistemas, version, onArmar, onCambio, onAviso }) {
  const [planes, setPlanes] = useState(null);
  const [catalogos, setCatalogos] = useState({});
  const [error, setError] = useState("");
  const [modal, setModal] = useState(null); // { tipo, plan?, modelos? }
  const [abriendo, setAbriendo] = useState("");

  const cargar = useCallback(() => obtenerPlanes({ cliente_id: deportista.id, page: 1, per_page: 100 })
    .then((r) => { setPlanes(r.datos || []); setCatalogos(r.meta?.catalogos || {}); setError(""); })
    .catch((e) => setError(normalizeApiError(e, "No se pudieron cargar los planes."))), [deportista.id]);
  useEffect(() => { cargar(); }, [cargar, version]);

  const abrirConModelos = async (tipo) => {
    setAbriendo(tipo);
    try {
      const armados = ((await obtenerModelos()).datos || []).filter((m) => Number(m.semanas));
      if (tipo === "modelo" && !armados.length) onAviso("Todavía no hay rutinas modelo armadas. Créalas en Rutinas.", "warning");
      else { onAviso(""); setModal({ tipo, modelos: armados }); }
    } catch (e) {
      onAviso(normalizeApiError(e, "No se pudieron cargar las rutinas modelo."), "error");
    } finally { setAbriendo(""); }
  };
  const cerrar = () => setModal(null);
  const alCrear = (plan) => { cerrar(); onCambio(); onArmar(plan.id); };
  const alGuardar = (plan, nuevo) => {
    if (nuevo) { alCrear(plan); return; }
    cerrar(); cargar(); onCambio(); onAviso("Plan actualizado.");
  };
  const alDuplicar = (copia) => {
    cerrar(); cargar(); onCambio();
    onAviso(copia.es_modelo ? `«${copia.nombre}» creada en Rutinas. Ya puedes elegirla para la pizarra.` : `«${copia.nombre}» quedó en el plan de ${copia.cliente_nombre || "la persona elegida"}.`);
  };

  return <>
    <AppButton mode="contained" icon="content-copy" loading={abriendo === "modelo"} disabled={Boolean(abriendo)} onPress={() => abrirConModelos("modelo")}>Usar rutina modelo</AppButton>
    <View style={[styles.acciones, { marginTop: 0 }]}>
      <AppButton mode="outlined" style={styles.accion} labelStyle={styles.accionTexto} loading={abriendo === "pretemporada"} disabled={Boolean(abriendo)} onPress={() => abrirConModelos("pretemporada")}>Pretemporada</AppButton>
      <AppButton mode="outlined" style={styles.accion} labelStyle={styles.accionTexto} disabled={!planes} onPress={() => { onAviso(""); setModal({ tipo: "plan" }); }}>Plan nuevo</AppButton>
    </View>
    {error ? <AppAviso tipo="error">{error}</AppAviso> : null}
    {!planes && !error ? <ActivityIndicator color={colors.accent} /> : null}
    {planes && !planes.length ? <AppAviso>{deportista.membresia ? "No tiene plan propio: ve la rutina modelo de su membresía, si hay una activa." : "No tiene plan propio."}</AppAviso> : null}
    {(planes || []).map((plan) => {
      const [estado, tono] = ESTADOS[plan.estado] || [plan.estado, "neutral"];
      const actual = Number(plan.id) === Number(deportista.plan_id);
      return <View key={plan.id} style={[styles.tarjeta, actual && { borderColor: colors.primary, borderWidth: 1.5 }]}>
        <View style={styles.fila}>
          <Text style={[styles.nombre, { flex: 1 }]}>{plan.nombre}</Text>
          <AppBadge tone={tono}>{actual ? "Plan actual" : estado}</AppBadge>
        </View>
        <Text style={styles.meta}>{[plan.es_pretemporada ? "Pretemporada" : null, plan.sistema || "Sin sistema", `${fechaCorta(plan.fecha_inicio)} – ${fechaCorta(plan.fecha_fin) || "abierto"}`].filter(Boolean).join(" · ")}</Text>
        {plan.objetivo ? <Text style={styles.meta}>{plan.objetivo}</Text> : null}
        <View style={styles.acciones}>
          <AppButton mode="contained" compact icon="view-week-outline" style={{ flex: 1.3 }} labelStyle={styles.accionTexto} onPress={() => onArmar(plan.id)}>Armar</AppButton>
          <AppButton mode="outlined" compact style={styles.accion} labelStyle={styles.accionTexto} onPress={() => setModal({ tipo: "duplicar", plan })}>Duplicar</AppButton>
          <AppButton mode="outlined" compact style={styles.accion} labelStyle={styles.accionTexto} onPress={() => setModal({ tipo: "plan", plan })}>Editar</AppButton>
        </View>
      </View>;
    })}

    {modal?.tipo === "plan" ? <PlanFormModal deportista={deportista} plan={modal.plan} catalogos={catalogos} onClose={cerrar} onGuardado={alGuardar} /> : null}
    {modal?.tipo === "modelo" ? <UsarModeloModal deportista={deportista} modelos={modal.modelos} onClose={cerrar} onCreado={alCrear} /> : null}
    {modal?.tipo === "pretemporada" ? <PretemporadaModal deportista={deportista} modelos={modal.modelos} sistemas={sistemas} onClose={cerrar} onCreada={alCrear} /> : null}
    {modal?.tipo === "duplicar" ? <DuplicarPlanModal origen={modal.plan} catalogos={catalogos} deportistaId={deportista.id} onClose={cerrar} onDuplicada={alDuplicar} /> : null}
  </>;
}
