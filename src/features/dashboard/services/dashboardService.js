import { Platform } from "react-native";
import Constants from "expo-constants";
import apiClient from "../../../services/apiClient";

// El endpoint personal devuelve ApiResponse::exito con los datos bajo "datos".
// Las fallas se propagan al hook para mostrar un estado de reintento sin RedBox.
export const getDashboardSummary = async () => {
  const { data } = await apiClient.get("/app/dashboard");
  return data?.datos ?? data?.data ?? null;
};

// Comunicados publicados por la administración en el "Carrusel app".
export const getComunicadosInicio = async () => {
  const { data } = await apiClient.get("/base/notificaciones/comunicaciones-inicio-app");
  const items = data?.datos ?? data?.data;
  return Array.isArray(items) ? items : [];
};

// Informa la plataforma y versión de la app (el Inicio ya registra el acceso).
export const registrarPresenciaApp = async () => {
  const plataforma = Platform.OS === "ios" || Platform.OS === "android" ? Platform.OS : null;
  await apiClient.post("/base/notificaciones/presencia-app", {
    plataforma,
    version_app: Constants.expoConfig?.version ?? null,
  });
};

// Lecturas heredadas de otras vistas; no ejecutadas por el Home.
export const getFichaResumen = async () => {
  const { data } = await apiClient.get("/app/fichas");
  return data?.datos ?? data?.data ?? null;
};
