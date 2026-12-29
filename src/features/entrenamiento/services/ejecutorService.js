import apiClient from "../../../services/apiClient";

// Trabajo de quien ejecuta: las mismas rutas que «Mis deportistas» de la web.
// El servidor decide a quién llega cada entrenador; aquí nunca se filtra por asignación.

const BASE = "/base/gimnasio/mi-entrenamiento/deportistas";

export const obtenerMisDeportistas = () => apiClient.get(BASE).then(({ data }) => data.datos || []);
export const obtenerRutinaDeportista = (deportistaId, params) => apiClient.get(`${BASE}/${deportistaId}/rutina`, { params }).then(({ data }) => data.datos);
