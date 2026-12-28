import apiClient from "../../../services/apiClient";

// Ventas desde la app para el personal (recepción). Usa las mismas rutas y
// permisos de rol que Ventas en la web: el servidor aplica todas las reglas.
const datos = (response) => response?.data?.datos ?? null;

export const PERMISOS_VENTAS = {
  caja: "VENTAS-TURNOS-CAJA",
  ventas: "VENTAS-VENTAS",
  comprobantes: "VENTAS-COMPROBANTES",
};

export async function obtenerMiCaja() {
  const response = await apiClient.get("/base/ventas/turnos-caja/actual");
  const turno = datos(response);
  return {
    turno: turno && turno.id ? turno : null,
    catalogos: response?.data?.meta?.catalogos || {},
  };
}

export async function abrirCaja({ cajaId, saldoInicial, observaciones }) {
  return datos(await apiClient.post("/base/ventas/turnos-caja/abrir", {
    caja_id: cajaId,
    saldo_inicial: Number(saldoInicial || 0),
    observaciones: observaciones || null,
  }));
}

export async function cerrarCaja(turnoId, { efectivoContado, observaciones }) {
  return datos(await apiClient.post(`/base/ventas/turnos-caja/${turnoId}/cerrar`, {
    efectivo_contado: Number(efectivoContado || 0),
    observaciones: observaciones || null,
  }));
}

export async function obtenerCuentasAbiertas() {
  const lista = datos(await apiClient.get("/base/ventas/pos/cuentas-abiertas"));
  return Array.isArray(lista) ? lista : [];
}

// Renovaciones que aún no empiezan y se pueden cobrar hoy en un cobro conjunto.
export async function obtenerRenovacionesPorAdelantar() {
  const lista = datos(await apiClient.get("/base/ventas/pos/renovaciones-por-adelantar"));
  return Array.isArray(lista) ? lista : [];
}

export async function obtenerDetalleCuenta(ventaId) {
  return datos(await apiClient.get(`/base/ventas/ventas/${ventaId}/detalle`));
}

// «Abrir cuenta» de la web: guardar la cuenta con lo agregado, o cobrarla completa.
const payloadVenta = ({ clienteId, membresiaId = null, detalles, descuento = 0, impuesto = 0, observaciones = null }) => ({
  cliente_id: clienteId || null, membresia_id: membresiaId, descuento, impuesto, observaciones, detalles,
});
export async function actualizarCuenta(ventaId, venta) {
  return datos(await apiClient.put(`/base/ventas/pos/${ventaId}`, payloadVenta(venta)));
}
export async function cobrarCuenta(ventaId, { pagos, ...venta }) {
  return datos(await apiClient.post(`/base/ventas/pos/${ventaId}/cobrar`, { ...payloadVenta(venta), pagos }));
}

// Venta nueva: clientes, productos y planes de la sede del turno abierto.
export async function obtenerContextoVenta() {
  return datos(await apiClient.get("/base/ventas/pos/contexto")) || {};
}

export async function cobrarVentaNueva({ pagos, ...venta }) {
  return datos(await apiClient.post("/base/ventas/pos/cobrar", { ...payloadVenta(venta), pagos }));
}

// Tarifa y beneficio del cliente para un plan (membresía asignada o pase por día de uso), igual que la web.
export async function cotizarBeneficio({ clienteId, planId, membresiaId = null, fechaUso = null }) {
  const params = { cliente_id: clienteId, plan_id: planId };
  if (membresiaId) params.membresia_id = membresiaId;
  if (fechaUso) params.fecha_uso = fechaUso;
  return datos(await apiClient.get("/base/ventas/pos/cotizar-beneficio", { params }));
}

// Bancos y cooperativas activos (los mismos de la web). Una sola consulta por sesión.
let institucionesCache = null;
export function listarInstitucionesFinancieras() {
  institucionesCache = institucionesCache || apiClient.get("/base/configuracion/instituciones-financieras", { params: { activas: 1 } })
    .then((r) => (Array.isArray(r?.data?.datos) ? r.data.datos : []))
    .catch((error) => { institucionesCache = null; throw error; });
  return institucionesCache;
}

// Venta sin cobrar: queda como cuenta abierta (igual que «Guardar pendiente» en la web).
export async function guardarVentaPendiente(venta) {
  return datos(await apiClient.post("/base/ventas/pos", payloadVenta(venta)));
}

// Anula una cuenta abierta sin cobros; su historial se conserva.
export async function anularCuenta(ventaId, motivo) {
  return datos(await apiClient.post(`/base/ventas/pos/${ventaId}/anular`, { motivo }));
}

// Un solo pago para varias cuentas: las del tutor, o un cobro conjunto (conjunto: true).
export async function cobrarGrupo({ responsablePersonaId, ventaIds, cuotaIds = [], conjunto = false, observaciones = null, pagos }) {
  return datos(await apiClient.post("/base/ventas/pos/cobrar-grupo", {
    ...(conjunto ? { conjunto: true, cuota_ids: cuotaIds } : {}),
    responsable_persona_id: responsablePersonaId, venta_ids: ventaIds, observaciones,
    pagos: pagos.map(({ metodo_pago, monto, efectivo_recibido, referencia, institucion_financiera_id }) => ({ metodo_pago, monto, efectivo_recibido, referencia, institucion_financiera_id })),
  }));
}
