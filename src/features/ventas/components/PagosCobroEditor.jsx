import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text, TextInput } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import AppInput from "../../../components/common/AppInput";
import AppModal from "../../../components/common/AppModal";
import { colors } from "../../../styles/colors";
import { listarInstitucionesFinancieras } from "../services/recepcionVentasService";
import { aNumero, dinero } from "../utils/dinero";

/*
 * Copia del editor de pagos del POS web (train-gym-web/.../PagosCobroEditor.jsx):
 * mismos métodos, mismas validaciones (errorPagos) y mismo formato de envío
 * (pagosParaEnviar). Si cambia uno, cambiar el otro.
 */
export const METODOS_PAGO = [
  { codigo: "EFECTIVO", etiqueta: "Efectivo", icono: "cash" },
  { codigo: "TRANSFERENCIA", etiqueta: "Transferencia", icono: "bank-transfer" },
  { codigo: "TARJETA", etiqueta: "Tarjeta", icono: "credit-card-outline" },
  { codigo: "DEPOSITO", etiqueta: "Depósito", icono: "receipt" },
];
const CON_BANCO = ["TRANSFERENCIA", "DEPOSITO"];
const TIPOS = [["BANCO", "Bancos"], ["COOPERATIVA", "Cooperativas"], ["MUTUALISTA", "Mutualistas"], ["OTRA", "Otras"]];
const pagoInicial = () => ({ clave: "PAGO-1", metodo_pago: "EFECTIVO", monto: "0.00", referencia: "", institucion_financiera_id: "", recibido: "0.00", montoManual: false, recibidoManual: false });
const num = (valor) => { const n = aNumero(valor); return Number.isFinite(n) ? n : 0; };

/**
 * Estado de las formas de pago de un cobro. La primera forma propone el saldo
 * completo; al editar el monto a mano se respeta el valor (pagos divididos).
 */
export function usePagosCobro(saldoCobro) {
  const [pagos, setPagos] = useState([pagoInicial()]);
  const [instituciones, setInstituciones] = useState([]);
  const [errorInstituciones, setErrorInstituciones] = useState("");

  useEffect(() => {
    let vigente = true;
    listarInstitucionesFinancieras()
      .then((lista) => { if (vigente) { setInstituciones(lista); setErrorInstituciones(""); } })
      .catch(() => { if (vigente) setErrorInstituciones("No se pudo cargar la lista de bancos. Vuelve a abrir la pantalla."); });
    return () => { vigente = false; };
  }, []);
  const nombreInstitucion = (id) => instituciones.find((i) => String(i.id) === String(id))?.nombre || "";

  // Mientras haya una sola forma de pago sin monto escrito a mano, propone el saldo completo.
  const sugerido = Number(saldoCobro || 0).toFixed(2);
  const pagosVista = pagos.length === 1 && !pagos[0].montoManual
    ? [{ ...pagos[0], monto: sugerido, recibido: pagos[0].recibidoManual ? pagos[0].recibido : sugerido }]
    : pagos;

  const actualizarPago = (clave, campo, valor) => {
    setPagos(() => pagosVista.map((pago) => (
      pago.clave === clave
        ? { ...pago, [campo]: valor, ...(campo === "monto" ? { montoManual: true } : {}),
            ...(campo === "recibido" ? { recibidoManual: true } : {}),
            ...(campo === "metodo_pago" ? { referencia: "", institucion_financiera_id: "", recibido: pago.monto, recibidoManual: false } : {}) }
        : pago
    )));
  };

  const agregarPago = () => {
    setPagos(() => [
      ...pagosVista.map((p) => ({ ...p, montoManual: true })),
      { clave: `PAGO-${Date.now()}-${pagosVista.length + 1}`, metodo_pago: "EFECTIVO", monto: "", referencia: "", institucion_financiera_id: "", recibido: "", montoManual: true, recibidoManual: false },
    ]);
  };

  const quitarPago = (clave) => {
    setPagos(() => (pagosVista.length > 1 ? pagosVista.filter((pago) => pago.clave !== clave) : pagosVista));
  };

  const totalPagos = pagosVista.reduce((acc, pago) => acc + num(pago.monto), 0);
  const excedentePagos = Math.max(0, totalPagos - Number(saldoCobro || 0));
  const saldoDespuesPago = Math.max(0, Number(saldoCobro || 0) - totalPagos);
  const metodosTexto = pagosVista.filter((p) => num(p.monto) > 0)
    .map((p) => { const banco = nombreInstitucion(p.institucion_financiera_id); return `${String(p.metodo_pago).toLowerCase()} ${dinero(p.monto)}${p.referencia || banco ? ` (${[p.referencia ? `N.º ${p.referencia}` : "", banco].filter(Boolean).join(", ")})` : ""}`; }).join(", ");

  /** Mensaje del primer problema que impide cobrar, o null si se puede cobrar. */
  const errorPagos = () => {
    if (totalPagos <= 0) return "Registra al menos un pago mayor que cero.";
    if (excedentePagos > 0.00001) return "La suma de los pagos no puede superar el saldo pendiente.";
    if (pagosVista.some((pago) => pago.metodo_pago === "EFECTIVO" && pago.recibido !== "" && num(pago.recibido) < num(pago.monto))) {
      return "En efectivo, el valor recibido no puede ser menor que el monto aplicado.";
    }
    const sinDetalle = pagosVista.find((pago) => num(pago.monto) > 0 && CON_BANCO.includes(pago.metodo_pago) && (!pago.referencia.trim() || !pago.institucion_financiera_id));
    if (sinDetalle) {
      return `Escribe el número de comprobante y el banco de la ${sinDetalle.metodo_pago === "DEPOSITO" ? "papeleta de depósito" : "transferencia"}.`;
    }
    return null;
  };

  /** Pagos con monto, en el formato que espera la API. */
  const pagosParaEnviar = () => pagosVista
    .filter((pago) => num(pago.monto) > 0)
    .map((pago) => {
      const monto = Math.round(num(pago.monto) * 100) / 100;
      const esEfectivo = pago.metodo_pago === "EFECTIVO";
      const recibido = esEfectivo ? (pago.recibido === "" ? monto : Math.round(num(pago.recibido) * 100) / 100) : null;
      const cambio = esEfectivo ? Math.round(Math.max(0, recibido - monto) * 100) / 100 : 0;
      return {
        metodo_pago: pago.metodo_pago,
        monto,
        efectivo_recibido: esEfectivo ? recibido : null,
        cambio_entregado: esEfectivo ? cambio : null,
        referencia: pago.referencia.trim() || null,
        institucion_financiera_id: esEfectivo || !pago.institucion_financiera_id ? null : Number(pago.institucion_financiera_id),
        observaciones: esEfectivo ? `Cobro POS. Recibido ${dinero(recibido)}. Cambio ${dinero(cambio)}.` : "Cobro registrado desde POS.",
      };
    });

  return {
    pagos: pagosVista, actualizarPago, agregarPago, quitarPago, instituciones, errorInstituciones, nombreInstitucion,
    totalPagos, excedentePagos, saldoDespuesPago, metodosTexto, errorPagos, pagosParaEnviar,
  };
}

/** Formas de pago de un cobro: método, valor, efectivo recibido y cambio, como en la web. */
export function PagosCobroEditor({ cobro, saldoCobro }) {
  const { pagos, actualizarPago, agregarPago, quitarPago, totalPagos, excedentePagos, saldoDespuesPago, instituciones, errorInstituciones, nombreInstitucion } = cobro;
  const [bancoDe, setBancoDe] = useState(null);

  return <View style={styles.card}>
    {pagos.map((pago, indice) => {
      const monto = num(pago.monto);
      const recibidoEfectivo = pago.recibido === "" ? monto : num(pago.recibido);
      const cambioEfectivo = pago.metodo_pago === "EFECTIVO" ? Math.max(0, recibidoEfectivo - monto) : 0;
      return <View key={pago.clave} style={pagos.length > 1 ? styles.bloque : null}>
        {pagos.length > 1 ? <View style={styles.row}>
          <Text style={styles.label}>Pago {indice + 1}</Text>
          <Pressable onPress={() => quitarPago(pago.clave)} accessibilityLabel="Quitar este pago"><MaterialCommunityIcons name="trash-can-outline" size={20} color={colors.danger} /></Pressable>
        </View> : null}
        <View style={styles.metodos}>
          {METODOS_PAGO.map(({ codigo, etiqueta, icono }) => {
            const activo = pago.metodo_pago === codigo;
            return <Pressable key={codigo} onPress={() => actualizarPago(pago.clave, "metodo_pago", codigo)} style={[styles.metodo, activo && styles.metodoActivo]} accessibilityState={{ selected: activo }}>
              <MaterialCommunityIcons name={icono} size={18} color={activo ? colors.primaryStrong : colors.textSoft} />
              <Text style={[styles.metodoTexto, activo && { color: colors.primaryStrong }]}>{etiqueta}</Text>
            </Pressable>;
          })}
        </View>
        <AppInput label="Valor que se va a cobrar" value={pago.monto} onChangeText={(v) => actualizarPago(pago.clave, "monto", v)} keyboardType="decimal-pad" />
        {pago.metodo_pago === "EFECTIVO" ? <>
          <AppInput label="Efectivo recibido" placeholder="Ej.: 5, 10, 20..." value={pago.recibido} onChangeText={(v) => actualizarPago(pago.clave, "recibido", v)} keyboardType="decimal-pad" />
          <View style={styles.rapidos}>
            {[["Exacto", monto], ["$5", 5], ["$10", 10], ["$20", 20]].map(([etiqueta, valor]) => <Pressable key={etiqueta} style={styles.rapido}
              onPress={() => actualizarPago(pago.clave, "recibido", Number(valor).toFixed(2))}><Text style={styles.rapidoTexto}>{etiqueta}</Text></Pressable>)}
          </View>
          {monto > 0 ? <View style={styles.cambio}>
            <View style={styles.row}><Text style={styles.cambioTexto}>Cambio a entregar</Text><Text style={styles.cambioValor}>{dinero(cambioEfectivo)}</Text></View>
            {recibidoEfectivo < monto ? <Text style={styles.alerta}>El efectivo recibido es menor que el importe del pago.</Text> : null}
          </View> : null}
        </> : <AppInput label={pago.metodo_pago === "TARJETA" ? "Referencia del voucher" : pago.metodo_pago === "DEPOSITO" ? "Número de depósito" : "Número de comprobante"}
          value={pago.referencia} onChangeText={(v) => actualizarPago(pago.clave, "referencia", v)} />}
        {CON_BANCO.includes(pago.metodo_pago) ? <Pressable onPress={() => setBancoDe(pago.clave)} style={styles.banco} accessibilityRole="button">
          <MaterialCommunityIcons name="bank-outline" size={20} color={colors.textSoft} />
          <Text style={[styles.bancoTexto, !pago.institucion_financiera_id && { color: colors.textMuted }]} numberOfLines={1}>
            {nombreInstitucion(pago.institucion_financiera_id) || "Selecciona el banco o cooperativa"}
          </Text>
          <MaterialCommunityIcons name="chevron-down" size={20} color={colors.textSoft} />
        </Pressable> : null}
        {CON_BANCO.includes(pago.metodo_pago) && errorInstituciones ? <Text style={styles.alerta}>{errorInstituciones}</Text> : null}
      </View>;
    })}
    <Pressable onPress={agregarPago} style={styles.dividir} accessibilityRole="button">
      <MaterialCommunityIcons name="plus" size={18} color={colors.primaryStrong} />
      <Text style={styles.dividirTexto}>Dividir pago con otro método</Text>
    </Pressable>
    <View style={styles.resumen}>
      <View style={styles.row}><Text style={styles.muted}>Total a cobrar</Text><Text style={styles.valor}>{dinero(saldoCobro)}</Text></View>
      <View style={styles.row}><Text style={styles.muted}>Pagos ingresados</Text><Text style={styles.valor}>{dinero(totalPagos)}</Text></View>
      {saldoDespuesPago > 0 ? <View style={styles.row}><Text style={styles.muted}>Saldo restante</Text><Text style={[styles.valor, { color: colors.warning }]}>{dinero(saldoDespuesPago)}</Text></View> : null}
    </View>
    {excedentePagos > 0 ? <Text style={styles.alerta}>Los pagos superan el saldo por {dinero(excedentePagos)}.</Text> : null}
    <SelectorBanco visible={Boolean(bancoDe)} instituciones={instituciones} onClose={() => setBancoDe(null)}
      onElegir={(id) => { actualizarPago(bancoDe, "institucion_financiera_id", String(id)); setBancoDe(null); }} />
  </View>;
}

function SelectorBanco({ visible, instituciones, onClose, onElegir }) {
  const [busqueda, setBusqueda] = useState("");
  const grupos = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return TIPOS.map(([tipo, nombre]) => [nombre, instituciones.filter((i) => i.tipo === tipo && (!q || i.nombre.toLowerCase().includes(q)))]).filter(([, lista]) => lista.length);
  }, [instituciones, busqueda]);
  return <AppModal visible={visible} title="Banco" subtitle="Elige el banco o cooperativa del pago" icon="bank-outline" onClose={() => { setBusqueda(""); onClose(); }}>
    <AppInput label="Buscar banco" value={busqueda} onChangeText={setBusqueda} autoCorrect={false} autoCapitalize="none" left={<TextInput.Icon icon="magnify" />} />
    <ScrollView style={{ maxHeight: 380, marginTop: 8 }} keyboardShouldPersistTaps="handled">
      {grupos.map(([nombre, lista]) => <View key={nombre}>
        <Text style={styles.grupo}>{nombre}</Text>
        {lista.map((i) => <Pressable key={i.id} onPress={() => { setBusqueda(""); onElegir(i.id); }} style={styles.opcion}><Text style={styles.opcionTexto}>{i.nombre}</Text></Pressable>)}
      </View>)}
      {!grupos.length ? <Text style={styles.muted}>Sin resultados.</Text> : null}
    </ScrollView>
  </AppModal>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.white, borderRadius: 18, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 10 },
  bloque: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 10, gap: 10 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  label: { fontSize: 12, fontWeight: "800", color: colors.textSoft },
  metodos: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 8 },
  metodo: { width: "48.5%", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, height: 42, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white },
  metodoActivo: { borderColor: colors.primary, backgroundColor: colors.primaryPale },
  metodoTexto: { fontSize: 13, fontWeight: "900", color: colors.text },
  rapidos: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  rapido: { paddingHorizontal: 12, height: 30, borderRadius: 6, borderWidth: 1, borderColor: colors.border, justifyContent: "center" },
  rapidoTexto: { fontSize: 12, fontWeight: "800", color: colors.text },
  cambio: { borderWidth: 1, borderColor: "rgba(16, 185, 129, 0.35)", backgroundColor: colors.successSoft, borderRadius: 8, padding: 10, gap: 4 },
  cambioTexto: { color: colors.success, fontWeight: "800" },
  cambioValor: { color: colors.success, fontWeight: "900", fontSize: 18 },
  alerta: { color: colors.warning, fontWeight: "700", fontSize: 12 },
  banco: { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: colors.border, borderRadius: 20, paddingHorizontal: 14, height: 52, backgroundColor: colors.surfaceAlt },
  bancoTexto: { flex: 1, fontSize: 15, color: colors.text },
  dividir: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", paddingVertical: 4 },
  dividirTexto: { color: colors.primaryStrong, fontWeight: "900" },
  resumen: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10, gap: 4 },
  muted: { color: colors.textSoft, fontSize: 13 },
  valor: { color: colors.text, fontWeight: "900" },
  grupo: { fontSize: 12, fontWeight: "900", color: colors.textSoft, marginTop: 10, marginBottom: 4 },
  opcion: { paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: colors.border },
  opcionTexto: { fontSize: 15, color: colors.text },
});
