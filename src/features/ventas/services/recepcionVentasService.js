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

export async function cobrarSaldoCuenta(ventaId, pago) {
  return datos(await apiClient.post(`/base/ventas/pos/${ventaId}/cobrar-saldo`, { pagos: [pago] }));
}

// Venta nueva: clientes, productos y planes de la sede del turno abierto.
export async function obtenerContextoVenta() {
  return datos(await apiClient.get("/base/ventas/pos/contexto")) || {};
}

export async function cobrarVentaNueva({ clienteId, detalles, pago }) {
  return datos(await apiClient.post("/base/ventas/pos/cobrar", { cliente_id: clienteId || null, detalles, pagos: [pago] }));
}
