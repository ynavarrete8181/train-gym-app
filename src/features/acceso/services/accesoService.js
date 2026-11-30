import apiClient from "../../../services/apiClient";

export const getAccessCredential = async () => {
  const { data } = await apiClient.get("/app/acceso");
  return data.data;
};
