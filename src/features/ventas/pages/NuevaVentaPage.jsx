import { useEffect, useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text, TextInput } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppHeader from "../../../components/common/AppHeader";
import AppButton from "../../../components/common/AppButton";
import AppInput from "../../../components/common/AppInput";
import AppSegmentedSelector from "../../../components/common/AppSegmentedSelector";
import LoadingView from "../../../components/common/LoadingView";
import { normalizeApiError } from "../../../services/apiClient";
import { colors } from "../../../styles/colors";
import { getScreenBottomPadding } from "../../../styles/layout";
import { PagosCobroEditor, usePagosCobro } from "../components/PagosCobroEditor";
import ResultadoCobro from "../components/ResultadoCobro";
import { actualizarCuenta, cobrarCuenta, cobrarVentaNueva, cotizarBeneficio, guardarVentaPendiente, obtenerContextoVenta, obtenerDetalleCuenta } from "../services/recepcionVentasService";
import { dinero } from "../utils/dinero";

const CONSUMIDOR_FINAL = { id: null, nombre: "Consumidor final", consumidorFinal: true };
const TABS = [{ value: "MEMBRESIA", label: "Membresías" }, { value: "PRODUCTO", label: "Productos" }];
// Igual que la web: un pase puede cargarse para hoy o hasta 30 días atrás.
const DIAS_ATRAS_PASE = 30;
const normalizar = (texto) => String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const hoyEcuador = () => new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10);
const sumarDias = (fecha, dias) => {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
};
const fechaCorta = (fecha) => String(fecha || "").split("-").reverse().join("/");
const redondear = (n) => Math.round(Number(n || 0) * 100) / 100;
const esPaseLibre = (m) => m.tipo_producto === "PASE_DIARIO" && !m.requiere_entrenador;

/**
 * Venta nueva en el turno propio, con las mismas reglas que el POS de la web:
 * - Consumidor final: solo los pases marcados en Planes «Se cobra a consumidor final».
 * - Cliente: sus membresías y pases asignados (con su tarifa y descuento), y productos.
 * - Pase diario: día de uso de hoy a 30 días atrás, sin repetir días ya registrados.
 * El servidor vuelve a validar todo (turno, sede, stock, beneficios, pagos).
 *
 * Con ?cuenta=<id> es «Abrir cuenta» de la web: carga la cuenta abierta con sus líneas
 * (la de la membresía queda fija), permite agregar productos o días a su pase, y se
 * guarda pendiente (PUT pos/{id}) o se cobra todo (POST pos/{id}/cobrar) descontando lo pagado.
 */
export default function NuevaVentaPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { cuenta: cuentaId } = useLocalSearchParams();
  const [ventaInicial, setVentaInicial] = useState(null);
  const [categoria, setCategoria] = useState("TODAS");
  const [contexto, setContexto] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [paso, setPaso] = useState("cliente");
  const [cliente, setCliente] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [pestana, setPestana] = useState("MEMBRESIA");
  const [carrito, setCarrito] = useState([]);
  const [aviso, setAviso] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [cotizacionesCatalogo, setCotizacionesCatalogo] = useState({ clave: "", datos: {} });
  const [cotizacionCarrito, setCotizacionCarrito] = useState({ clave: "", lineas: {}, error: "" });

  useEffect(() => {
    let vigente = true;
    Promise.all([obtenerContextoVenta(), cuentaId ? obtenerDetalleCuenta(cuentaId) : Promise.resolve(null)])
      .then(([datos, venta]) => {
        if (!vigente) return;
        setContexto(datos);
        if (!venta) return;
        // Como la web: el cliente de la cuenta queda fijo y sus líneas pasan al carrito;
        // la de la membresía (contractual) no se puede quitar ni cambiar.
        setVentaInicial(venta);
        setCliente((datos.clientes || []).find((c) => Number(c.id) === Number(venta.cliente_id))
          || (venta.cliente_id ? { id: venta.cliente_id, nombre: venta.cliente_nombre || "Cliente", codigo: venta.codigo_deportista || "" } : CONSUMIDOR_FINAL));
        setCarrito((venta.detalles || []).map((fila, indice) => {
          const contractual = Boolean(venta.membresia_id) && (String(fila.tipo_item || "").toUpperCase() === "MEMBRESIA" || (!fila.tipo_item && indice === 0));
          return {
            clave: `CUENTA-${fila.id || indice}`, tipo: String(fila.tipo_item || (contractual ? "MEMBRESIA" : "OTRO")).toUpperCase(),
            referencia_id: fila.referencia_id || (contractual ? venta.membresia_plan_id : null), membresia_id: contractual ? venta.membresia_id : null,
            producto_id: fila.producto_id || null, descripcion: fila.descripcion, cantidad: Number(fila.cantidad || 1),
            precio_unitario: Number(fila.precio_unitario || 0), bloqueado: contractual, deCuenta: true,
          };
        }));
        const pase = (datos.membresias || []).find((m) => Number(m.id) === Number(venta.membresia_id) && esPaseLibre(m));
        setPestana(pase ? "MEMBRESIA" : "PRODUCTO");
        setPaso("carrito");
      })
      .catch((e) => { if (vigente) setError(normalizeApiError(e, "No se pudo preparar la venta.")); })
      .finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, [cuentaId]);

  const esCF = Boolean(cliente?.consumidorFinal);
  const esCuenta = Boolean(ventaInicial);
  // Cuenta abierta de un pase diario: su pase, para agregarle más días (como la web).
  const paseCuenta = useMemo(() => (ventaInicial?.membresia_id
    ? (contexto?.membresias || []).find((m) => Number(m.id) === Number(ventaInicial.membresia_id) && esPaseLibre(m)) || null : null), [contexto, ventaInicial]);
  const asignadas = useMemo(() => {
    if (esCuenta) return paseCuenta ? [{ ...paseCuenta, cobro_disponible: true }] : [];
    return cliente?.id ? (contexto?.membresias || []).filter((m) => Number(m.cliente_id) === Number(cliente.id)) : [];
  }, [contexto, cliente, esCuenta, paseCuenta]);
  const tabs = esCuenta ? (paseCuenta ? TABS : TABS.filter((t) => t.value === "PRODUCTO")) : TABS;
  const categorias = useMemo(() => ["TODAS", ...Array.from(new Set((contexto?.productos || []).map((p) => p.categoria).filter(Boolean))).sort((a, b) => a.localeCompare(b, "es"))], [contexto]);

  // Como la web: al elegir al cliente se cotizan sus membresías y pases asignados (precio y descuento).
  const claveCatalogo = cliente?.id ? `${cliente.id}|${asignadas.filter((m) => m.cobro_disponible !== false).map((m) => `${m.id}:${m.plan_id}`).join(",")}` : "";
  useEffect(() => {
    if (!claveCatalogo) return undefined;
    let vigente = true;
    const [clienteId, resto] = claveCatalogo.split("|");
    const lista = resto.split(",").filter(Boolean).map((t) => t.split(":"));
    Promise.all(lista.map(async ([id, planId]) => {
      try {
        return [id, { datos: await cotizarBeneficio({ clienteId, planId, membresiaId: id }) }];
      } catch (e) {
        return [id, { error: normalizeApiError(e, "No se pudo cotizar esta membresía.") }];
      }
    })).then((res) => { if (vigente) setCotizacionesCatalogo({ clave: claveCatalogo, datos: Object.fromEntries(res) }); });
    return () => { vigente = false; };
  }, [claveCatalogo]);
  const cotizacionesCliente = useMemo(() => (cotizacionesCatalogo.clave === claveCatalogo ? cotizacionesCatalogo.datos : {}), [cotizacionesCatalogo, claveCatalogo]);

  const clientes = useMemo(() => {
    const q = normalizar(busqueda);
    const lista = contexto?.clientes || [];
    if (!q) return lista.slice(0, 20);
    return lista.filter((c) => [c.nombre, c.identificacion, c.codigo, c.email].some((v) => normalizar(v).includes(q))).slice(0, 30);
  }, [contexto, busqueda]);

  const catalogo = useMemo(() => {
    const q = normalizar(busqueda);
    let items = [];
    if (pestana === "PRODUCTO") items = (contexto?.productos || []).filter((p) => categoria === "TODAS" || p.categoria === categoria);
    else if (esCF) items = (contexto?.planes || []).filter((p) => p.permite_consumidor_final && p.tipo_producto === "PASE_DIARIO");
    else items = asignadas.map((m) => ({
      ...m,
      cobro_bloqueado: m.cobro_disponible === false,
      precio: cotizacionesCliente[m.id]?.datos?.precio_base ?? m.precio,
      precio_final: cotizacionesCliente[m.id]?.datos?.total,
      descuento_aplicado: cotizacionesCliente[m.id]?.datos?.importe_descuento,
      error_cotizacion: cotizacionesCliente[m.id]?.error,
    }));
    return q ? items.filter((p) => [p.nombre, p.codigo, p.categoria, p.descripcion].some((v) => normalizar(v).includes(q))) : items;
  }, [contexto, pestana, busqueda, esCF, asignadas, cotizacionesCliente, categoria]);

  // Cotización del carrito (como la web): cada pase de un cliente por su día de uso,
  // y la membresía con su contrato. De ahí salen el precio y el descuento que se envían.
  // En una cuenta abierta solo se cotizan los días de pase nuevos; su descuento se suma al que ya tenía la cuenta.
  const lineasACotizar = carrito.filter((f) => (esCuenta
    ? f.tipo === "PASE_DIARIO" && f.fecha_uso && !esCF
    : (f.tipo === "PASE_DIARIO" && !esCF) || (f.tipo === "MEMBRESIA" && f.membresia_id)));
  const claveCarrito = cliente?.id && lineasACotizar.length
    ? `${cliente.id}|${lineasACotizar.map((f) => [f.clave, f.referencia_id, f.tipo === "MEMBRESIA" ? f.membresia_id : "", f.tipo === "PASE_DIARIO" ? f.fecha_uso : ""].join(":")).join(",")}` : "";
  useEffect(() => {
    if (!claveCarrito) return undefined;
    let vigente = true;
    const [clienteId, resto] = claveCarrito.split("|");
    Promise.all(resto.split(",").map(async (t) => {
      const [clave, planId, membresiaId, fechaUso] = t.split(":");
      return [clave, await cotizarBeneficio({ clienteId, planId, membresiaId: membresiaId || null, fechaUso: fechaUso || null })];
    }))
      .then((res) => { if (vigente) setCotizacionCarrito({ clave: claveCarrito, lineas: Object.fromEntries(res), error: "" }); })
      .catch((e) => { if (vigente) setCotizacionCarrito({ clave: claveCarrito, lineas: {}, error: normalizeApiError(e, "No se pudo validar la tarifa y el descuento.") }); });
    return () => { vigente = false; };
  }, [claveCarrito]);
  const cotizacionVigente = claveCarrito && cotizacionCarrito.clave === claveCarrito ? cotizacionCarrito : null;
  const cotizando = Boolean(claveCarrito) && !cotizacionVigente;
  const precioDe = (f) => Number(cotizacionVigente?.lineas?.[f.clave]?.precio_base ?? f.precio_unitario);
  const descuentoDe = (f) => Number(cotizacionVigente?.lineas?.[f.clave]?.importe_descuento || 0);
  const subtotal = carrito.reduce((suma, f) => suma + f.cantidad * precioDe(f), 0);
  const descuento = redondear((esCuenta ? Number(ventaInicial.descuento || 0) : 0) + carrito.reduce((suma, f) => suma + descuentoDe(f), 0));
  const impuesto = esCuenta ? Number(ventaInicial.impuesto || 0) : 0;
  const total = Math.max(0, redondear(subtotal - descuento + impuesto));
  const pagadoPrevio = esCuenta ? Math.max(0, Number(ventaInicial.total || 0) - Number(ventaInicial.saldo_pendiente ?? ventaInicial.total ?? 0)) : 0;
  const saldoCobro = Math.max(0, redondear(total - pagadoPrevio));
  const cobro = usePagosCobro(saldoCobro);

  const agregar = (item) => {
    setAviso("");
    if (pestana === "MEMBRESIA" && esCF) {
      if (carrito.some((f) => f.tipo === "PASE_DIARIO" && Number(f.referencia_id) !== Number(item.id))) return setAviso("En una venta, los pases diarios deben ser del mismo tipo.");
      if (!(Number(item.precio) > 0)) return setAviso("Este pase aún no tiene un precio configurado para la sede.");
      setCarrito((actual) => [...actual, {
        clave: `PASE-${item.id}-${Date.now()}`, tipo: "PASE_DIARIO", referencia_id: item.id, membresia_id: null, producto_id: null,
        descripcion: `${item.nombre} · consumidor final`, cantidad: 1, precio_unitario: Number(item.precio), fecha_uso: hoyEcuador(), bloqueado: true,
      }]);
      return;
    }
    if (pestana === "MEMBRESIA" && esPaseLibre(item)) {
      // Pase asignado al cliente: cada «Agregar» es un día; el primero hoy y los siguientes, días anteriores libres.
      if (carrito.some((f) => f.tipo === "MEMBRESIA" && Number(f.membresia_id) !== Number(item.id))) return setAviso("Cobra los pases diarios en una venta distinta a la de una membresía.");
      if (carrito.some((f) => f.tipo === "PASE_DIARIO" && Number(f.referencia_id) !== Number(item.plan_id))) return setAviso("En una venta, los pases diarios deben ser del mismo tipo.");
      if (!(Number(item.precio) > 0)) return setAviso("Este pase aún no tiene un precio configurado para la sede.");
      // Días ocupados: los nuevos del carrito, los ya cargados en la cuenta («· uso dd/mm/aaaa») y los registrados del cliente.
      const usadas = new Set([
        ...carrito.flatMap((f) => {
          if (f.tipo === "PASE_DIARIO" && f.fecha_uso) return [f.fecha_uso];
          const m = String(f.descripcion || "").match(/uso (\d{2})\/(\d{2})\/(\d{4})/);
          return m ? [`${m[3]}-${m[2]}-${m[1]}`] : [];
        }),
        ...(item.dias_registrados || []).map((d) => String(d).slice(0, 10)),
      ]);
      let fecha = hoyEcuador();
      for (let i = 0; i < DIAS_ATRAS_PASE && usadas.has(fecha); i += 1) fecha = sumarDias(fecha, -1);
      if (usadas.has(fecha)) return setAviso(`Ya agregaste pases para los últimos ${DIAS_ATRAS_PASE + 1} días.`);
      setCarrito((actual) => [...actual, {
        clave: `PASE-${item.plan_id}-${Date.now()}`, tipo: "PASE_DIARIO", referencia_id: item.plan_id, membresia_id: null, producto_id: null,
        descripcion: item.codigo ? `${item.nombre} · ${item.codigo}` : item.nombre, cantidad: 1, precio_unitario: Number(item.precio),
        fecha_uso: fecha, bloqueado: true, dias_registrados: item.dias_registrados || [],
      }]);
      return;
    }
    if (pestana === "MEMBRESIA") {
      if (carrito.some((f) => f.tipo === "PASE_DIARIO")) return setAviso("Cobra los pases diarios en una venta distinta a la de una membresía.");
      if (item.cobro_disponible === false) return setAviso(item.motivo_bloqueo || "Esta membresía ya tiene una venta asociada. Cóbrala desde Cuentas por cobrar.");
    }
    if (!(Number(item.precio) > 0)) return setAviso("Este ítem aún no tiene un precio comercial configurado para la sede.");
    const tipo = pestana;
    const clave = `${tipo}-${item.id}`;
    const existe = carrito.find((f) => f.clave === clave);
    if (existe && tipo === "MEMBRESIA") return setAviso("Esta membresía ya está agregada al carrito.");
    setCarrito((actual) => (existe
      ? actual.map((f) => (f.clave === clave ? { ...f, cantidad: f.cantidad + 1 } : f))
      : [...actual, {
        clave, tipo,
        referencia_id: tipo === "MEMBRESIA" ? item.plan_id : item.id,
        membresia_id: tipo === "MEMBRESIA" ? item.id : null,
        producto_id: tipo === "PRODUCTO" ? item.id : null,
        descripcion: tipo === "MEMBRESIA" ? `${item.nombre} · ${item.codigo || "Membresía"}` : item.nombre,
        cantidad: 1, precio_unitario: Number(item.precio), bloqueado: tipo === "MEMBRESIA",
      }]));
  };

  const cambiarCantidad = (clave, delta) => {
    setAviso("");
    setCarrito((actual) => actual.flatMap((f) => {
      if (f.clave !== clave) return [f];
      if (f.bloqueado && f.tipo !== "PASE_DIARIO") return [f];
      if (delta < 0 && (f.bloqueado || f.cantidad <= 1)) return [];
      if (f.bloqueado) return [f];
      return [{ ...f, cantidad: f.cantidad + delta }];
    }));
  };

  const cambiarFecha = (clave, dias) => {
    setAviso("");
    const fila = carrito.find((f) => f.clave === clave);
    const fecha = sumarDias(fila.fecha_uso, dias);
    if (fecha > hoyEcuador() || fecha < sumarDias(hoyEcuador(), -DIAS_ATRAS_PASE)) return;
    if (!esCF && carrito.some((f) => f.tipo === "PASE_DIARIO" && f.clave !== clave && f.fecha_uso === fecha)) return setAviso("Ya hay un pase para ese día en la venta.");
    if (!esCF && (fila.dias_registrados || []).some((d) => String(d).slice(0, 10) === fecha)) return setAviso(`El cliente ya tiene registrado un pase el ${fechaCorta(fecha)}.`);
    setCarrito((actual) => actual.map((f) => (f.clave === clave ? { ...f, fecha_uso: fecha } : f)));
  };

  // Mismas comprobaciones que la web antes de guardar o cobrar.
  const carritoListo = () => {
    setError("");
    if (!carrito.length) { setAviso("Agrega al menos un ítem a la venta."); return false; }
    if (cotizando || cotizacionVigente?.error) { setAviso(cotizacionVigente?.error || "Se está verificando la tarifa y el descuento. Intenta nuevamente."); return false; }
    return true;
  };
  const irACobrar = () => { if (carritoListo()) setPaso("pago"); };

  const armarVenta = (metodosTexto = "") => {
    const detalles = carrito.map(({ clave, bloqueado, dias_registrados, deCuenta, ...f }) => {
      const precio = precioDe({ clave, ...f });
      return { ...f, precio_unitario: precio, total_linea: redondear(f.cantidad * precio) };
    });
    const membresia = carrito.find((f) => f.tipo === "MEMBRESIA" && f.membresia_id);
    const observaciones = `${esCuenta ? `Cobro de la cuenta ${ventaInicial.numero || ""}` : "Venta"} a ${cliente?.nombre || "consumidor final"}: ${detalles.map((d) => `${d.cantidad} × ${d.descripcion} (${dinero(d.total_linea)})`).join("; ")}. Total ${dinero(total)}${descuento > 0 ? `, descuento ${dinero(descuento)}` : ""}${metodosTexto ? `. Pago: ${metodosTexto}` : ""}. Registrada desde la app.`;
    return { clienteId: cliente?.id || null, membresiaId: membresia?.membresia_id || null, detalles, descuento, impuesto, observaciones };
  };

  // «Guardar pendiente» de la web: la venta queda como cuenta abierta para cobrarla después.
  const guardarPendiente = async () => {
    if (!carritoListo()) return;
    setEnviando(true);
    try {
      const venta = esCuenta ? await actualizarCuenta(ventaInicial.id, armarVenta()) : await guardarVentaPendiente(armarVenta());
      setResultado({ pendiente: true, venta });
    } catch (e) {
      setAviso(normalizeApiError(e, "No se pudo guardar la venta."));
    } finally {
      setEnviando(false);
    }
  };

  const cobrar = async () => {
    const problema = cobro.errorPagos();
    if (problema) return setError(problema);
    const pagos = cobro.pagosParaEnviar();
    setEnviando(true);
    setError("");
    try {
      const datosVenta = { ...armarVenta(cobro.metodosTexto), pagos };
      const venta = esCuenta ? await cobrarCuenta(ventaInicial.id, datosVenta) : await cobrarVentaNueva(datosVenta);
      setResultado({ venta, pagos, metodosTexto: cobro.metodosTexto, saldoAnterior: saldoCobro });
    } catch (e) {
      setError(normalizeApiError(e, "No se pudo registrar la venta."));
    } finally {
      setEnviando(false);
    }
  };

  const contenido = [styles.content, { paddingBottom: getScreenBottomPadding(insets.bottom, 24) }];
  if (cargando) return <LoadingView message="Preparando la venta..." />;

  if (resultado) {
    return <View style={styles.root}>
      <AppHeader showBack title="Venta registrada" />
      <ScrollView contentContainerStyle={contenido}>
        {resultado.pendiente ? <View style={[styles.card, { alignItems: "center" }]}>
          <MaterialCommunityIcons name="clock-outline" size={36} color={colors.primaryStrong} />
          <Text style={styles.titulo}>{esCuenta ? "Cuenta guardada como pendiente" : "Venta guardada como pendiente"}</Text>
          <Text style={styles.muted}>{resultado.venta?.numero} · {dinero(resultado.venta?.total)}</Text>
          <Text style={[styles.muted, { textAlign: "center" }]}>Queda en Cuentas por cobrar para cobrarla cuando el cliente pague.</Text>
        </View> : <ResultadoCobro venta={resultado.venta} pagos={resultado.pagos} metodosTexto={resultado.metodosTexto} saldoAnterior={resultado.saldoAnterior} />}
        {esCuenta ? <AppButton mode="contained" onPress={() => router.back()}>Volver a las cuentas</AppButton> : <>
          <AppButton mode="contained" onPress={() => { setResultado(null); setCarrito([]); setCliente(null); setBusqueda(""); setPaso("cliente"); }}>Nueva venta</AppButton>
          <AppButton mode="outlined" onPress={() => router.back()}>Volver a Ventas</AppButton>
        </>}
      </ScrollView>
    </View>;
  }

  if (!contexto?.turno) {
    return <View style={styles.root}>
      <AppHeader showBack title="Nueva venta" />
      <ScrollView contentContainerStyle={contenido}>
        <Text style={styles.error}>{error || "Debes abrir un turno de caja antes de registrar una venta."}</Text>
        <AppButton mode="contained" onPress={() => router.replace("/(tabs)/explore/ventas-caja")}>Abrir caja</AppButton>
      </ScrollView>
    </View>;
  }

  const volver = paso === "cliente" || (esCuenta && paso === "carrito") ? undefined : () => {
    setAviso(""); setError(""); setBusqueda("");
    if (paso === "pago") return setPaso("carrito");
    setCarrito([]); setPaso("cliente");
  };
  const subtitulo = paso === "cliente" ? `${contexto.turno.caja_nombre} · ${contexto.turno.sede_nombre}` : cliente?.nombre;

  return (
    <View style={styles.root}>
      <AppHeader showBack title={esCuenta ? `Cuenta ${ventaInicial.numero || ""}` : paso === "pago" ? "Cobrar venta" : "Nueva venta"} subtitle={subtitulo} onBack={volver} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={contenido}>
          {paso === "cliente" ? <>
            <Text style={styles.titulo}>¿A quién le vendes?</Text>
            <AppInput label="Buscar cliente, cédula o código" value={busqueda} onChangeText={setBusqueda} autoCorrect={false} autoCapitalize="none" left={<TextInput.Icon icon="magnify" />} />
            <Fila icono="receipt" titulo="Consumidor final" detalle="Productos o pases habilitados, sin registrar cliente" punteada
              onPress={() => { setCliente(CONSUMIDOR_FINAL); setBusqueda(""); setPestana("MEMBRESIA"); setPaso("carrito"); }} />
            {clientes.map((c) => <Fila key={c.id} icono="account-outline" titulo={c.nombre} detalle={[c.identificacion, c.codigo].filter(Boolean).join(" · ")}
              onPress={() => { setCliente(c); setBusqueda(""); setPestana("MEMBRESIA"); setPaso("carrito"); }} />)}
          </> : null}

          {paso === "carrito" ? <>
            {esCuenta ? <Text style={styles.muted}>Agrega consumos a la cuenta del cliente y cobra todo en una sola operación.</Text> : null}
            {ventaInicial?.membresia_estado === "CANCELADA" && ventaInicial?.membresia_tipo_producto === "PASE_DIARIO"
              ? <Text style={styles.aviso}>Pase cancelado: este cobro salda la deuda, pero no habilita el acceso ni admite más consumos.</Text> : null}
            <AppSegmentedSelector options={tabs} value={pestana} onChange={(v) => { setPestana(v); setBusqueda(""); setAviso(""); }} compact />
            <AppInput label={pestana === "PRODUCTO" ? "Buscar producto" : "Buscar membresía o pase"} value={busqueda} onChangeText={setBusqueda} autoCorrect={false} autoCapitalize="none" left={<TextInput.Icon icon="magnify" />} />
            {pestana === "PRODUCTO" && categorias.length > 2 ? <AppSegmentedSelector options={categorias.map((c) => ({ value: c, label: c === "TODAS" ? "Todas" : c }))} value={categoria} onChange={setCategoria} compact /> : null}
            {catalogo.length ? <View style={styles.grid}>
              {catalogo.map((item) => <ItemCatalogo key={`${pestana}-${item.id}`} item={item} tipo={pestana} esCF={esCF} onPress={() => agregar(item)} />)}
            </View> : <Text style={styles.muted}>{pestana === "PRODUCTO" ? "No hay productos disponibles."
              : esCF ? "No hay pases habilitados para consumidor final. Se activan en Planes con «Se cobra a consumidor final»."
                : "Este cliente no tiene membresías ni pases asignados. Asígnalos desde la web antes de cobrar."}</Text>}
            {aviso ? <Text style={styles.aviso}>{aviso}</Text> : null}

            <View style={styles.card}>
              <Text style={styles.titulo}>Carrito</Text>
              {carrito.length ? carrito.map((f) => <View key={f.clave} style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.lineaNombre}>{f.descripcion}</Text>
                  <Text style={styles.meta}>{dinero(precioDe(f))} c/u{descuentoDe(f) > 0 ? ` · desc. ${dinero(descuentoDe(f))}` : ""}</Text>
                  {f.tipo === "PASE_DIARIO" && f.fecha_uso ? <View style={styles.fechaRow}>
                    <Text style={styles.meta}>Día de uso</Text>
                    <Pressable onPress={() => cambiarFecha(f.clave, -1)} style={styles.btnFecha} accessibilityLabel="Día anterior"><MaterialCommunityIcons name="chevron-left" size={18} color={colors.text} /></Pressable>
                    <Text style={styles.fecha}>{fechaCorta(f.fecha_uso)}</Text>
                    <Pressable onPress={() => cambiarFecha(f.clave, 1)} style={styles.btnFecha} accessibilityLabel="Día siguiente"><MaterialCommunityIcons name="chevron-right" size={18} color={colors.text} /></Pressable>
                    <Text style={[styles.meta, { color: f.fecha_uso === hoyEcuador() ? colors.success : colors.warning }]}>{f.fecha_uso === hoyEcuador() ? "Da acceso hoy" : "Día anterior: no da acceso"}</Text>
                  </View> : null}
                </View>
                {f.bloqueado && f.tipo !== "PASE_DIARIO" ? <MaterialCommunityIcons name="lock-outline" size={18} color={colors.textMuted} accessibilityLabel="Cargo original" />
                  : <Pressable onPress={() => cambiarCantidad(f.clave, -1)} style={styles.btnCant} accessibilityLabel={f.bloqueado ? "Quitar" : "Quitar uno"}>
                    <MaterialCommunityIcons name={f.bloqueado ? "trash-can-outline" : "minus"} size={18} color={f.bloqueado ? colors.danger : colors.text} />
                  </Pressable>}
                {!f.bloqueado ? <>
                  <Text style={styles.cantidad}>{f.cantidad}</Text>
                  <Pressable onPress={() => cambiarCantidad(f.clave, 1)} style={styles.btnCant} accessibilityLabel="Agregar uno"><MaterialCommunityIcons name="plus" size={18} color={colors.text} /></Pressable>
                </> : null}
              </View>) : <Text style={styles.muted}>Toca una membresía, pase o producto para agregarlo.</Text>}
              <View style={styles.separador} />
              {descuento > 0 ? <View style={styles.row}><Text style={[styles.muted, { flex: 1 }]}>Descuento</Text><Text style={styles.valor}>−{dinero(descuento)}</Text></View> : null}
              <View style={styles.row}><Text style={styles.fuerte}>Total</Text><Text style={styles.total}>{dinero(total)}</Text></View>
              {pagadoPrevio > 0 ? <View style={styles.row}><Text style={[styles.muted, { flex: 1 }]}>Ya pagado · saldo a cobrar</Text><Text style={styles.valor}>{dinero(pagadoPrevio)} · {dinero(saldoCobro)}</Text></View> : null}
              {cotizando ? <Text style={styles.meta}>Verificando la tarifa y el descuento…</Text> : null}
              {cotizacionVigente?.error ? <Text style={styles.error}>{cotizacionVigente.error}</Text> : null}
            </View>
            <AppButton mode="contained" onPress={irACobrar} disabled={enviando}>Cobrar {dinero(saldoCobro)}</AppButton>
            <AppButton mode="outlined" icon="content-save-outline" onPress={guardarPendiente} loading={enviando} disabled={enviando}>{esCuenta ? "Guardar cuenta" : "Guardar pendiente"}</AppButton>
          </> : null}

          {paso === "pago" ? <>
            <View style={styles.card}>
              {carrito.map((f) => <View key={f.clave} style={styles.row}>
                <Text style={[styles.muted, { flex: 1 }]}>{f.cantidad} × {f.descripcion}{f.tipo === "PASE_DIARIO" ? ` · uso ${fechaCorta(f.fecha_uso)}` : ""}</Text>
                <Text style={styles.valor}>{dinero(f.cantidad * precioDe(f))}</Text>
              </View>)}
              <View style={styles.separador} />
              {descuento > 0 ? <View style={styles.row}><Text style={[styles.muted, { flex: 1 }]}>Descuento</Text><Text style={styles.valor}>−{dinero(descuento)}</Text></View> : null}
              <View style={styles.row}><Text style={styles.fuerte}>Total</Text><Text style={styles.total}>{dinero(total)}</Text></View>
              {pagadoPrevio > 0 ? <View style={styles.row}><Text style={[styles.muted, { flex: 1 }]}>Ya pagado · saldo a cobrar</Text><Text style={styles.valor}>{dinero(pagadoPrevio)} · {dinero(saldoCobro)}</Text></View> : null}
            </View>
            <PagosCobroEditor cobro={cobro} saldoCobro={saldoCobro} />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <AppButton mode="contained" onPress={cobrar} loading={enviando} disabled={enviando}>Cobrar {dinero(cobro.totalPagos)}</AppButton>
          </> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function ItemCatalogo({ item, tipo, esCF, onPress }) {
  const sinStock = tipo === "PRODUCTO" && item.controla_stock && Number(item.stock_actual || 0) <= 0;
  const esPase = tipo === "MEMBRESIA" && (esCF || item.tipo_producto === "PASE_DIARIO");
  const descuento = Number(item.descuento_aplicado || 0);
  const icono = tipo === "PRODUCTO" ? "package-variant-closed" : esPase ? "ticket-confirmation-outline" : "card-account-details-outline";
  let accion = <Text style={styles.agregar}>+ Agregar</Text>;
  if (sinStock) accion = <Text style={styles.bloqueo}>Sin stock</Text>;
  else if (item.cobro_bloqueado) accion = <Text style={styles.bloqueo}>Ya tiene venta</Text>;
  else if (item.error_cotizacion) accion = <Text style={[styles.bloqueo, { color: colors.danger }]}>{item.error_cotizacion}</Text>;
  return <Pressable onPress={onPress} style={({ pressed }) => [styles.item, pressed && { opacity: 0.8 }]} accessibilityRole="button">
    <MaterialCommunityIcons name={icono} size={24} color={colors.textSoft} />
    <Text style={styles.itemNombre} numberOfLines={2}>{item.nombre}</Text>
    {item.codigo && tipo === "MEMBRESIA" && !esCF ? <Text style={styles.meta}>{item.codigo}{item.estado ? ` · ${String(item.estado).toLowerCase()}` : ""}</Text> : null}
    <Text style={styles.itemPrecio}>{dinero(item.precio_final ?? item.precio)}</Text>
    {descuento > 0 ? <Text style={styles.desc}>Antes {dinero(item.precio)} · desc. {dinero(descuento)}</Text> : null}
    {tipo === "PRODUCTO" && item.controla_stock ? <Text style={styles.meta}>Stock {Number(item.stock_actual || 0)}</Text> : null}
    {accion}
  </Pressable>;
}

function Fila({ icono, titulo, detalle, punteada, onPress }) {
  return <Pressable onPress={onPress} style={({ pressed }) => [styles.fila, punteada && styles.punteada, pressed && { opacity: 0.85 }]} accessibilityRole="button">
    <View style={styles.icono}><MaterialCommunityIcons name={icono} size={20} color={colors.primaryStrong} /></View>
    <View style={{ flex: 1 }}>
      <Text style={styles.lineaNombre}>{titulo}</Text>
      {detalle ? <Text style={styles.meta}>{detalle}</Text> : null}
    </View>
    <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textMuted} />
  </Pressable>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, gap: 12 },
  titulo: { fontSize: 17, fontWeight: "900", color: colors.text },
  card: { backgroundColor: colors.white, borderRadius: 18, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 10 },
  fila: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 12 },
  punteada: { borderStyle: "dashed", borderColor: colors.primaryStrong },
  icono: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primaryPale, alignItems: "center", justifyContent: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  item: { width: "48%", flexGrow: 1, backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 12, gap: 4, alignItems: "center" },
  itemNombre: { fontSize: 13, fontWeight: "800", color: colors.text, textAlign: "center" },
  itemPrecio: { fontSize: 15, fontWeight: "900", color: colors.text },
  desc: { fontSize: 11, color: colors.success, fontWeight: "700", textAlign: "center" },
  agregar: { fontSize: 12, fontWeight: "900", color: colors.primaryStrong },
  bloqueo: { fontSize: 12, fontWeight: "900", color: colors.textMuted, textAlign: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  lineaNombre: { fontSize: 14, fontWeight: "800", color: colors.text },
  meta: { fontSize: 11, color: colors.textMuted },
  muted: { color: colors.textSoft, fontSize: 13 },
  valor: { color: colors.text, fontWeight: "700" },
  fuerte: { flex: 1, color: colors.text, fontWeight: "900", fontSize: 15 },
  total: { color: colors.text, fontWeight: "900", fontSize: 20 },
  separador: { height: 1, backgroundColor: colors.border },
  btnCant: { width: 32, height: 32, borderRadius: 10, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  cantidad: { minWidth: 22, textAlign: "center", fontWeight: "900", color: colors.text },
  fechaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6, flexWrap: "wrap" },
  btnFecha: { width: 28, height: 28, borderRadius: 8, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  fecha: { fontWeight: "900", color: colors.text, minWidth: 82, textAlign: "center" },
  aviso: { color: colors.warning, fontWeight: "700" },
  error: { color: colors.danger, fontWeight: "700" },
});
