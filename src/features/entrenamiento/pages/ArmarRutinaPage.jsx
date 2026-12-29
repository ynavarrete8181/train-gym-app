import { useCallback, useEffect, useMemo, useState } from "react";
import { BackHandler, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import AppAviso from "../../../components/common/AppAviso";
import AppButton from "../../../components/common/AppButton";
import AppConfirmacion from "../../../components/common/AppConfirmacion";
import AppHeader from "../../../components/common/AppHeader";
import LoadingView from "../../../components/common/LoadingView";
import { normalizeApiError } from "../../../services/apiClient";
import { colors } from "../../../styles/colors";
import { fechaCorta } from "../../../utils/fechas";
import CopiarRutinaModal from "../components/CopiarRutinaModal";
import EjercicioRutinaModal from "../components/EjercicioRutinaModal";
import { planificacionStyles } from "../components/planificacionStyles";
import { guardarDiaRutina, obtenerEjercicios, obtenerRutinaPlan } from "../services/planificacionService";
import { aFila, DIA_CORTO, DIA_LARGO, DIAS, filasParaGuardar, filaVacia, MAX_SEMANAS, mesDe, problemaFila, resumenFila, resumenTransferencia, SEMANAS_POR_MES, sexoDe } from "../utils/rutina";
import { MODOS_TRANSFERENCIA } from "../utils/transferencias";

const filasDe = (rutinas, semana, dia) => rutinas.filter((r) => Number(r.semana) === semana && r.dia === dia).map(aFila);

/** Arma la rutina de un plan o de una rutina modelo: mes → semana → día, y un día completo por vez (como la web). */
export default function ArmarRutinaPage() {
  const router = useRouter();
  const navigation = useNavigation();
  const { planId } = useLocalSearchParams();
  const [plan, setPlan] = useState(null);
  const [rutinas, setRutinas] = useState([]);
  const [ejercicios, setEjercicios] = useState([]);
  const [meses, setMeses] = useState(1);
  const [semana, setSemana] = useState(1);
  const [dia, setDia] = useState("LUNES");
  const [filas, setFilas] = useState([]);
  const [editando, setEditando] = useState(null); // { fila, indice } · indice null: ejercicio nuevo
  const [copia, setCopia] = useState(null);
  const [pendiente, setPendiente] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState({ texto: "", tipo: "success" });

  const aplicar = (datos, enSemana, enDia) => {
    setPlan(datos.plan);
    setRutinas(datos.rutinas || []);
    setMeses((m) => Math.max(m, mesDe(datos.semanas || 1)));
    setFilas(filasDe(datos.rutinas || [], enSemana, enDia));
  };

  const cargar = useCallback(() => {
    Promise.all([obtenerRutinaPlan(planId), obtenerEjercicios({ activo: true })])
      .then(([rutina, lista]) => { setEjercicios(lista.datos || []); aplicar(rutina.datos, 1, "LUNES"); setError(""); })
      .catch((e) => setError(normalizeApiError(e, "No se pudo cargar la rutina.")));
  }, [planId]);
  useEffect(() => { cargar(); }, [cargar]);

  const delDia = useMemo(() => filasDe(rutinas, semana, dia), [rutinas, semana, dia]);
  const cambiado = JSON.stringify(filas) !== JSON.stringify(delDia);
  const nombres = useMemo(() => new Map(ejercicios.map((e) => [Number(e.id), e])), [ejercicios]);
  // Un ejercicio inactivo no está en la lista, pero la rutina ya guardada sí trae su nombre.
  const nombreDe = (id) => nombres.get(Number(id))?.nombre || rutinas.find((r) => Number(r.ejercicio_id) === Number(id))?.ejercicio_nombre || "Ejercicio";
  const conteo = useMemo(() => rutinas.reduce((acc, r) => {
    [`${r.semana}-${r.dia}`, `s${r.semana}`, `m${mesDe(r.semana)}`].forEach((k) => { acc[k] = (acc[k] || 0) + 1; });
    return acc;
  }, {}), [rutinas]);

  const abrirDia = (s, d) => { setSemana(s); setDia(d); setFilas(filasDe(rutinas, s, d)); setAviso({ texto: "", tipo: "success" }); };
  const ir = (s, d) => {
    if (s === semana && d === dia) return;
    if (cambiado) setPendiente({ semana: s, dia: d }); else abrirDia(s, d);
  };
  const volver = () => { if (cambiado) setPendiente({ volver: true }); else router.back(); };

  // Con cambios sin guardar no se sale por accidente: ni deslizando (iOS) ni con el botón atrás (Android).
  useEffect(() => { navigation.setOptions({ gestureEnabled: !cambiado }); }, [navigation, cambiado]);
  useFocusEffect(useCallback(() => {
    const escucha = BackHandler.addEventListener("hardwareBackPress", () => { if (cambiado) setPendiente({ volver: true }); return cambiado; });
    return () => escucha.remove();
  }, [cambiado]));

  const mover = (i, paso) => setFilas((lista) => { const c = [...lista]; [c[i], c[i + paso]] = [c[i + paso], c[i]]; return c; });
  const ponerFila = (fila) => {
    setFilas((lista) => (editando.indice == null ? [...lista, fila] : lista.map((f, i) => (i === editando.indice ? fila : f))));
    setEditando(null);
  };

  const guardar = async () => {
    const i = filas.findIndex((f) => problemaFila(f));
    if (i >= 0) { setAviso({ texto: `Ejercicio ${i + 1}: ${problemaFila(filas[i])}`, tipo: "warning" }); return; }
    setGuardando(true);
    try {
      const r = await guardarDiaRutina(planId, { semana, dia, ejercicios: filasParaGuardar(filas) });
      aplicar(r.datos, semana, dia);
      setAviso({ texto: `${DIA_LARGO[dia]} de la semana ${semana} guardado.`, tipo: "success" });
    } catch (e) {
      setAviso({ texto: normalizeApiError(e, "No se pudo guardar el día."), tipo: "error" });
    } finally { setGuardando(false); }
  };

  if (!plan && !error) return <LoadingView message="Cargando la rutina..." />;

  const mes = mesDe(semana);
  const semanas = Array.from({ length: SEMANAS_POR_MES }, (_, i) => (mes - 1) * SEMANAS_POR_MES + i + 1);
  const subtitulo = plan ? (plan.es_modelo
    ? ["Rutina modelo", plan.sistema, plan.membresia_plan_nombre, sexoDe(plan.genero)]
    : [plan.cliente_nombre, plan.sistema, `desde ${fechaCorta(plan.fecha_inicio)}`]).filter(Boolean).join(" · ") : "";

  return <View style={planificacionStyles.root}>
    <AppHeader showBack onBack={volver} title={plan?.nombre || "Armar rutina"} subtitle={subtitulo} />
    <ScrollView contentContainerStyle={[planificacionStyles.content, { paddingBottom: 28 }]}>
      {error ? <><AppAviso tipo="error">{error}</AppAviso><AppButton onPress={cargar}>Reintentar</AppButton></> : null}
      {plan ? <>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {Array.from({ length: meses }, (_, i) => i + 1).map((m) => <Chip key={m} texto={`Mes ${m}`} activo={m === mes} lleno={conteo[`m${m}`]} onPress={() => ir((m - 1) * SEMANAS_POR_MES + 1, dia)} />)}
          {meses * SEMANAS_POR_MES < MAX_SEMANAS ? <Chip texto="+ Mes" onPress={() => { setMeses(meses + 1); ir(meses * SEMANAS_POR_MES + 1, dia); }} /> : null}
        </ScrollView>
        <View style={styles.repartidos}>{semanas.map((s) => <Chip key={s} flex texto={`Sem ${s}`} activo={s === semana} lleno={conteo[`s${s}`]} onPress={() => ir(s, dia)} />)}</View>
        <View style={styles.repartidos}>{DIAS.map((d) => <Chip key={d} flex texto={DIA_CORTO[d]} activo={d === dia} lleno={conteo[`${semana}-${d}`]} onPress={() => ir(semana, d)} />)}</View>

        <View>
          <Text style={planificacionStyles.titulo}>{DIA_LARGO[dia]} · semana {semana}</Text>
          <Text style={planificacionStyles.meta}>{filas.length ? `${filas.length} ejercicio${filas.length === 1 ? "" : "s"}` : "Día de descanso: agrega ejercicios para entrenar este día."}</Text>
        </View>
        {aviso.texto ? <AppAviso tipo={aviso.tipo}>{aviso.texto}</AppAviso> : null}

        {filas.map((fila, i) => <View key={fila.clave} style={planificacionStyles.tarjeta}>
          <Pressable onPress={() => setEditando({ fila, indice: i })} accessibilityRole="button" accessibilityLabel={`Editar ${nombreDe(fila.ejercicio_id)}`} style={styles.ejercicio}>
            <View style={styles.numero}><Text style={styles.numeroTexto}>{i + 1}</Text></View>
            <View style={{ flex: 1, gap: 3 }}>
              {fila.bloque ? <Text style={styles.bloque}>{fila.bloque}</Text> : null}
              <Text style={planificacionStyles.nombre}>{nombreDe(fila.ejercicio_id)}</Text>
              <Text style={planificacionStyles.fuerte}>{resumenFila(fila)}</Text>
              {fila.transferencias.map((t, n) => <Text key={n} style={planificacionStyles.meta}>{MODOS_TRANSFERENCIA[t.modo_aplicacion]}: {resumenTransferencia(t, nombreDe(t.ejercicio_id))}</Text>)}
              {fila.notas ? <Text style={planificacionStyles.meta}>{fila.notas}</Text> : null}
            </View>
            <MaterialCommunityIcons name="pencil-outline" size={19} color={colors.muted} />
          </Pressable>
          <View style={styles.orden}>
            <Text style={[planificacionStyles.meta, { flex: 1 }]}>{fila.descanso_segundos ? `Descanso ${fila.descanso_segundos} s` : ""}</Text>
            <Icono name="arrow-up" label="Subir" disabled={i === 0} onPress={() => mover(i, -1)} />
            <Icono name="arrow-down" label="Bajar" disabled={i === filas.length - 1} onPress={() => mover(i, 1)} />
            <Icono name="trash-can-outline" label="Quitar" color={colors.danger} onPress={() => setFilas(filas.filter((_, j) => j !== i))} />
          </View>
        </View>)}
        <AppButton mode="outlined" icon="plus" onPress={() => setEditando({ fila: filaVacia(), indice: null })}>Agregar ejercicio</AppButton>
        <View style={[planificacionStyles.acciones, { marginTop: 0 }]}>
          <AppButton mode="outlined" style={{ flex: 1 }} labelStyle={planificacionStyles.accionTexto} disabled={!delDia.length || cambiado} onPress={() => setCopia("dia")}>Copiar día</AppButton>
          <AppButton mode="outlined" style={{ flex: 1 }} labelStyle={planificacionStyles.accionTexto} disabled={!conteo[`s${semana}`] || cambiado} onPress={() => setCopia("semana")}>Copiar semana</AppButton>
        </View>
      </> : null}
    </ScrollView>
    {cambiado ? <View style={styles.barra}>
      <Text style={[planificacionStyles.fuerte, { flex: 1 }]}>Cambios sin guardar</Text>
      <AppButton mode="contained" onPress={guardar} loading={guardando} disabled={guardando}>Guardar día</AppButton>
    </View> : null}

    {editando ? <EjercicioRutinaModal fila={editando.fila} nuevo={editando.indice == null} ejercicios={ejercicios} nombreDe={nombreDe} onClose={() => setEditando(null)} onListo={ponerFila} /> : null}
    {copia ? <CopiarRutinaModal planId={planId} modo={copia} semana={semana} dia={dia} onClose={() => setCopia(null)}
      onCopiada={(datos) => { setCopia(null); aplicar(datos, semana, dia); setAviso({ texto: "Rutina copiada.", tipo: "success" }); }} /> : null}
    <AppConfirmacion visible={Boolean(pendiente)} titulo="Cambios sin guardar" icon="alert-outline" textoConfirmar="Sí, descartar"
      descripcion={`Tienes cambios sin guardar en ${DIA_LARGO[dia]} de la semana ${semana}. Si sales, se pierden.`} onClose={() => setPendiente(null)}
      onConfirmar={() => { const p = pendiente; setPendiente(null); if (p.volver) router.back(); else abrirDia(p.semana, p.dia); }} />
  </View>;
}

function Chip({ texto, activo, lleno, flex, onPress }) {
  return <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={lleno ? `${texto}, ${lleno} ${lleno === 1 ? "ejercicio" : "ejercicios"}` : texto} accessibilityState={{ selected: Boolean(activo) }}
    style={[styles.chip, flex && { flex: 1, paddingHorizontal: 2 }, activo && styles.chipActivo]}>
    <Text style={[styles.chipTexto, activo && { color: colors.white }]} numberOfLines={1}>{texto}</Text>
    <View style={[styles.punto, lleno ? { backgroundColor: colors.success } : null]} />
  </Pressable>;
}

function Icono({ name, label, color = colors.text, disabled, onPress }) {
  return <Pressable onPress={onPress} disabled={disabled} hitSlop={4} accessibilityRole="button" accessibilityLabel={label} style={[styles.icono, disabled && { opacity: 0.25 }]}>
    <MaterialCommunityIcons name={name} size={20} color={color} />
  </Pressable>;
}

const styles = StyleSheet.create({
  chips: { gap: 6 },
  repartidos: { flexDirection: "row", gap: 5 },
  chip: { minHeight: 44, alignItems: "center", justifyContent: "center", gap: 4, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, paddingHorizontal: 16 },
  chipActivo: { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark },
  chipTexto: { fontSize: 12, fontWeight: "800", color: colors.text },
  punto: { width: 5, height: 5, borderRadius: 3, backgroundColor: "transparent" },
  ejercicio: { flexDirection: "row", alignItems: "flex-start", gap: 11 },
  numero: { width: 32, height: 32, borderRadius: 10, backgroundColor: colors.primaryPale, alignItems: "center", justifyContent: "center" },
  numeroTexto: { fontSize: 15, fontWeight: "900", color: colors.primaryStrong },
  bloque: { fontSize: 11, fontWeight: "900", color: colors.primaryStrong, textTransform: "uppercase" },
  orden: { flexDirection: "row", alignItems: "center", borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 4 },
  icono: { width: 42, height: 38, alignItems: "center", justifyContent: "center" },
  barra: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.border, paddingHorizontal: 18, paddingVertical: 10 },
});
