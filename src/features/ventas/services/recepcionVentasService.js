import apiClient from "../../../services/apiClient";

// Ventas desde la app para el personal (recepción). Usa las mismas rutas y
// permisos de rol que Ventas en la web: el servidor aplica todas las reglas.
const datos = (response) => response?.data?.datos ?? null;

export const PERMISOS_VENTAS = {
  caja: "VENTAS-TURNOS-CAJA",
  ventas: "VENTAS-VENTAS",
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

export async function obtenerDetalleCuenta(ventaId) {
  return datos(await apiClient.get(`/base/ventas/ventas/${ventaId}/detalle`));
}

export async function cobrarSaldoCuenta(ventaId, pagos) {
  return datos(await apiClient.post(`/base/ventas/pos/${ventaId}/cobrar-saldo`, { pagos }));
}

// Venta nueva: clientes, productos y planes de la sede del turno abierto.
export async function obtenerContextoVenta() {
  return datos(await apiClient.get("/base/ventas/pos/contexto")) || {};
}

export async function cobrarVentaNueva({ clienteId, membresiaId = null, detalles, descuento = 0, observaciones = null, pagos }) {
  return datos(await apiClient.post("/base/ventas/pos/cobrar", {
    cliente_id: clienteId || null, membresia_id: membresiaId, detalles, descuento, observaciones, pagos,
  }));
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
