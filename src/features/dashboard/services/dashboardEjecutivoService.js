import apiClient from "../../../services/apiClient";

// Misma ruta y permiso (DASHBOARD-EJECUTIVO) que el Dashboard ejecutivo de la web;
// la app solo lo consulta por un rango corto (hoy, ayer o esta semana).
export async function consultarDashboardEjecutivo({ desde, hasta, sedeId } = {}) {
  const { data } = await apiClient.get("/base/dashboard/ejecutivo", {
    params: { desde, hasta, sede_id: sedeId || undefined },
  });
  return data?.datos ?? null;
}
