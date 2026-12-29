import apiClient from "../../../services/apiClient";

/** Pide el correo para crear una nueva contraseña. Devuelve el mensaje del servidor. */
export const solicitarEnlaceClave = async (identificador) => {
  const { data } = await apiClient.post("/base/auth/olvide-clave", { identificador });
  return data.mensaje;
};

/** Reemplaza la clave temporal por una propia sin cerrar la sesión. */
export const cambiarClaveTemporal = (actual, nueva) =>
  apiClient.post("/auth/cambiar-password-temporal", { password_actual: actual, password: nueva, password_confirmation: nueva });
