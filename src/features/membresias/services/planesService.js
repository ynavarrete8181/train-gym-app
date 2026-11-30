import apiClient, { normalizeApiError } from "../../../services/apiClient";

export const getPlanes = async () => {
  try {
    const response = await apiClient.get("/app/planes");
    return response.data?.datos ?? response.data?.data ?? [];
  } catch (error) {
    // El componente muestra el error de manera recuperable, sin activar RedBox.
    throw new Error(normalizeApiError(error, "No se pudieron consultar los planes disponibles."));
  }
};
