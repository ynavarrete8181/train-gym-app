import apiClient from "../../../services/apiClient";

export async function consultarMiRutina(semana, dia) {
  const response = await apiClient.get("/app/rutinas", {
    params: { ...(semana ? { semana } : {}), dia: String(dia).toUpperCase() },
  });
  return response.data?.datos ?? response.data?.data ?? null;
}
