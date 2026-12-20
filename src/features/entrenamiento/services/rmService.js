import apiClient, { normalizeApiError } from "../../../services/apiClient";

export const getRMs = async () => {
  try {
    const response = await apiClient.get("/app/rms");
    return response.data.data;
  } catch (error) {
    const errorMsg = normalizeApiError(error);
    console.error("Error fetching RMs:", errorMsg);
    throw new Error(errorMsg);
  }
};
