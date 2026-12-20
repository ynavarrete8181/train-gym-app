import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system/legacy";
import apiClient from "../../../services/apiClient";
import { STORAGE_KEYS } from "../../../utils/storageKeys";

// Comprobantes de venta: las mismas rutas y permisos (VENTAS-COMPROBANTES) que la web.
const datos = (response) => response?.data?.datos ?? null;

export async function listarComprobantes({ busqueda = "", page = 1, perPage = 10 } = {}) {
  const { data } = await apiClient.get("/base/ventas/comprobantes", { params: { busqueda: busqueda || undefined, page, per_page: perPage } });
  return { items: Array.isArray(data?.datos) ? data.datos : [], meta: data?.meta || {} };
}

/** Descarga el PDF del comprobante de una venta al teléfono y devuelve su ruta local. */
export async function descargarComprobantePdf(ventaId, nombre) {
  const token = await AsyncStorage.getItem(STORAGE_KEYS.accessToken);
  const destino = `${FileSystem.cacheDirectory}${String(nombre || `comprobante-${ventaId}`).replace(/[^\w.-]/g, "_")}.pdf`;
  const r = await FileSystem.downloadAsync(`${apiClient.defaults.baseURL}/base/ventas/ventas/${ventaId}/comprobante.pdf`, destino, {
    headers: { Accept: "application/pdf", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  if (r.status !== 200) throw new Error("No se pudo descargar el comprobante.");
  return r.uri;
}

export async function reenviarComprobante(comprobanteId) {
  return datos(await apiClient.post(`/base/ventas/comprobantes/${comprobanteId}/reenviar`));
}

export async function historialWhatsApp(comprobanteId) {
  const lista = datos(await apiClient.get(`/base/ventas/comprobantes/${comprobanteId}/whatsapp`));
  return Array.isArray(lista) ? lista : [];
}

export async function enviarWhatsApp(comprobanteId, telefono) {
  return datos(await apiClient.post(`/base/ventas/comprobantes/${comprobanteId}/whatsapp`, { telefono: telefono || null }));
}

/** Anula una venta ya cobrada: devuelve el dinero desde el turno propio y regresa el stock. */
export async function anularVentaPagada(ventaId, motivo) {
  return datos(await apiClient.post(`/base/ventas/ventas/${ventaId}/anular-pagada`, { motivo }));
}
