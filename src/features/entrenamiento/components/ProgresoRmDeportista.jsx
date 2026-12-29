import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import AppAviso from "../../../components/common/AppAviso";
import AppButton from "../../../components/common/AppButton";
import { normalizeApiError } from "../../../services/apiClient";
import { colors } from "../../../styles/colors";
import { fechaCorta, hoyEcuador } from "../../../utils/fechas";
import { obtenerEvolucionRm, obtenerRegistrosRm } from "../services/planificacionService";
import { kilos, TIPOS_RM_CORTOS } from "../utils/rm";
import LineaRm from "./LineaRm";
import { planificacionStyles as styles } from "./planificacionStyles";
import RegistroRmModal from "./RegistroRmModal";
import TomarRmModal from "./TomarRmModal";

function avisoPrueba(prueba) {
  if (!prueba) return null;
  const fechas = `del ${fechaCorta(prueba.desde)} al ${fechaCorta(prueba.hasta)}`;
  const cual = prueba.mes ? `del mes ${prueba.mes}` : "de la pretemporada";
  if (prueba.estado === "TOCA" && !prueba.mes && prueba.hasta < hoyEcuador()) return { tipo: "warning", texto: `Terminó la pretemporada (${fechaCorta(prueba.hasta)}) y falta su prueba de RM.` };
  if (prueba.estado === "TOCA") return { tipo: "warning", texto: `Esta semana toca la prueba de RM ${cual} (${fechas}).` };
  if (prueba.estado === "HECHA") return { tipo: "success", texto: `Prueba de RM ${cual} registrada.` };
  return { tipo: "info", texto: `La prueba de RM ${cual} es ${fechas}.` };
}

/** «100 kg → 105 kg», con cuánto cambió desde el punto de partida. */
function textoCambio({ inicial, actual }) {
  const cambio = actual - inicial;
  if (!cambio) return "Sin cambio";
  const signo = cambio > 0 ? "+" : "";
  return `${signo}${kilos(cambio)} (${signo}${String(Math.round((cambio / inicial) * 1000) / 10).replace(".", ",")} %)`;
}

/** RM por ejercicio: punto de partida, pruebas de fin de mes y su línea de progreso. */
export default function ProgresoRmDeportista({ deportista, version, onAviso }) {
  const [datos, setDatos] = useState(null);
  const [registros, setRegistros] = useState([]);
  const [error, setError] = useState("");
  const [tomar, setTomar] = useState(null);
  const [editar, setEditar] = useState(null);
  const [verRegistros, setVerRegistros] = useState(false);

  const cargar = useCallback(() => Promise.all([obtenerEvolucionRm(deportista.id), obtenerRegistrosRm({ cliente_id: deportista.id, page: 1, per_page: 100 })])
    .then(([evolucion, lista]) => { setDatos(evolucion.datos); setRegistros(lista.datos || []); setError(""); })
    .catch((e) => setError(normalizeApiError(e, "No se pudo cargar el progreso."))), [deportista.id]);
  useEffect(() => { cargar(); }, [cargar, version]);

  if (error) return <AppAviso tipo="error">{error}</AppAviso>;
  if (!datos) return <ActivityIndicator color={colors.accent} />;

  const medibles = datos.ejercicios.filter((e) => e.se_mide);
  const conRm = datos.ejercicios.filter((e) => e.puntos.length);
  const sinRm = medibles.filter((e) => !e.puntos.length);
  const aviso = avisoPrueba(datos.prueba);
  const alGuardar = (mensaje) => { setTomar(null); setEditar(null); onAviso(mensaje); cargar(); };

  return <>
    {aviso ? <AppAviso tipo={aviso.tipo}>{aviso.texto}</AppAviso> : null}
    <View style={[styles.acciones, { marginTop: 0 }]}>
      <AppButton mode="outlined" style={styles.accion} labelStyle={styles.accionTexto} disabled={!medibles.length} onPress={() => { onAviso(""); setTomar("INICIAL"); }}>RM a ojo</AppButton>
      <AppButton mode="contained" style={styles.accion} labelStyle={styles.accionTexto} disabled={!medibles.length} onPress={() => { onAviso(""); setTomar("PRUEBA"); }}>Tomar prueba</AppButton>
    </View>
    {!medibles.length ? <AppAviso tipo="warning">Ningún ejercicio está marcado «Se le toma RM». Márcalos en Ejercicios.</AppAviso> : null}
    {sinRm.length ? <Text style={styles.meta}>Sin RM todavía: {sinRm.map((e) => e.nombre).join(", ")}.</Text> : null}
    {conRm.map((e) => <View key={e.ejercicio_id} style={styles.tarjeta}>
      <Text style={styles.nombre}>{e.nombre}</Text>
      {e.puntos.length < 2 ? <>
        <Text style={styles.fuerte}>{kilos(e.actual)} <Text style={styles.meta}>{TIPOS_RM_CORTOS[e.puntos[0].tipo] || e.puntos[0].tipo} · {fechaCorta(e.puntos[0].fecha)}</Text></Text>
        <Text style={styles.meta}>La línea aparece con la próxima prueba.</Text>
      </> : <>
        <Text style={styles.fuerte}>{kilos(e.inicial)} → {kilos(e.actual)} <Text style={styles.meta}>{textoCambio(e)}</Text></Text>
        <LineaRm nombre={e.nombre} puntos={e.puntos} />
      </>}
    </View>)}
    {conRm.some((e) => e.puntos.length > 1 && e.puntos.some((p) => p.tipo === "INICIAL")) ? <Text style={styles.meta}>Punto hueco: puesto a ojo. Punto lleno: medido en una prueba.</Text> : null}

    {registros.length ? <Pressable onPress={() => setVerRegistros(!verRegistros)} style={[styles.fila, { paddingVertical: 8 }]} accessibilityRole="button" accessibilityState={{ expanded: verRegistros }}>
      <Text style={[styles.titulo, { flex: 1 }]}>Registros ({registros.length})</Text>
      <MaterialCommunityIcons name={verRegistros ? "chevron-up" : "chevron-down"} size={24} color={colors.text} />
    </Pressable> : null}
    {verRegistros ? registros.map((r) => <Pressable key={r.id} onPress={() => { onAviso(""); setEditar(r); }} style={[styles.tarjeta, styles.fila]} accessibilityRole="button" accessibilityLabel={`Corregir RM de ${r.ejercicio_nombre}`}>
      <View style={{ flex: 1 }}>
        <Text style={styles.nombre}>{r.ejercicio_nombre}</Text>
        <Text style={styles.meta}>{fechaCorta(r.fecha_registro)} · {TIPOS_RM_CORTOS[r.tipo_registro] || r.tipo_registro}{r.repeticiones ? ` · ${kilos(r.peso)} × ${r.repeticiones}` : ""}</Text>
      </View>
      <Text style={styles.nombre}>{kilos(r.rm_estimado)}</Text>
      <MaterialCommunityIcons name="pencil-outline" size={18} color={colors.muted} />
    </Pressable>) : null}

    {tomar ? <TomarRmModal deportista={deportista} tipo={tomar} ejercicios={medibles} onClose={() => setTomar(null)} onGuardado={alGuardar} /> : null}
    {editar ? <RegistroRmModal deportista={deportista} registro={editar} onClose={() => setEditar(null)} onGuardado={alGuardar} /> : null}
  </>;
}
