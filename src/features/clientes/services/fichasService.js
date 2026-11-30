import apiClient, { normalizeApiError } from "../../../services/apiClient";

export const getFichas = async () => {
  try {
    const response = await apiClient.get("/app/fichas");
    return response.data.data;
  } catch (error) {
    const errorMsg = normalizeApiError(error);
    console.error("Error fetching fichas:", errorMsg);
    throw new Error(errorMsg);
  }
};

export const getEvaluaciones = async () => {
  try {
    const response = await apiClient.get("/app/fichas");
    const data = response.data?.data || {};
    return data.evaluaciones || (data.ficha ? [data.ficha] : []);
  } catch (error) {
    const errorMsg = normalizeApiError(error);
    console.error("Error fetching evaluaciones:", errorMsg);
    throw new Error(errorMsg);
  }
};
