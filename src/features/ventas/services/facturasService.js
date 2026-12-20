import apiClient, { normalizeApiError } from "../../../services/apiClient";

export const getFacturas = async () => {
  try {
    const response = await apiClient.get("/app/facturas");
    return response.data?.datos ?? response.data?.data ?? [];
  } catch (error) {
    const errorMsg = normalizeApiError(error);
    console.error("Error fetching facturas:", errorMsg);
    throw new Error(errorMsg);
  }
};
