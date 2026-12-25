import apiClient from "../../../services/apiClient";

export async function consultarMiRutina(semana, dia, planId = null) {
  const response = await apiClient.get("/app/rutinas", {
    params: { ...(semana ? { semana } : {}), dia: String(dia).toUpperCase(), ...(planId != null ? { plan_id: planId } : {}) },
  });
  return response.data?.datos ?? response.data?.data ?? null;
}
