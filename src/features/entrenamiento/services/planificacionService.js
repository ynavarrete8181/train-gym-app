import apiClient from "../../../services/apiClient";

// Planificación desde la app: las mismas rutas y permisos que la web
// (features/entrenamiento/services/entrenamientoServicio.js); el servidor aplica todas las reglas.
export const PERMISOS_ENTRENAMIENTO = {
  planificacion: "ENTRENAMIENTO-PLANIFICACION",
  rutinas: "ENTRENAMIENTO-RUTINAS",
  ejercicios: "ENTRENAMIENTO-EJERCICIOS",
};

const BASE = "/base/entrenamiento";
const cuerpo = (peticion) => peticion.then(({ data }) => data);

// Deportistas
export const obtenerDeportistas = () => cuerpo(apiClient.get(`${BASE}/planificacion/deportistas`));
export const asignarEntrenador = (deportistaId, entrenadorId) => cuerpo(apiClient.put(`${BASE}/planificacion/deportistas/${deportistaId}/entrenador`, { entrenador_id: entrenadorId || null }));
export const crearPretemporada = (deportistaId, datos) => cuerpo(apiClient.post(`${BASE}/planificacion/deportistas/${deportistaId}/pretemporada`, datos));

// Planes y armado de la rutina
export const obtenerPlanes = (params) => cuerpo(apiClient.get(`${BASE}/planes`, { params }));
export const guardarPlan = (id, datos) => cuerpo(id ? apiClient.put(`${BASE}/planes/${id}`, datos) : apiClient.post(`${BASE}/planes`, datos));
export const obtenerRutinaPlan = (planId) => cuerpo(apiClient.get(`${BASE}/planes/${planId}/rutina`));
export const guardarDiaRutina = (planId, datos) => cuerpo(apiClient.put(`${BASE}/planes/${planId}/rutina/dia`, datos));
export const copiarRutina = (planId, datos) => cuerpo(apiClient.post(`${BASE}/planes/${planId}/rutina/copiar`, datos));
export const duplicarPlan = (planId, datos) => cuerpo(apiClient.post(`${BASE}/planes/${planId}/duplicar`, datos));

// Rutinas modelo y pizarra
export const obtenerModelos = (params = {}) => cuerpo(apiClient.get(`${BASE}/rutinas-modelo`, { params: { page: 1, per_page: 100, ...params } }));
export const guardarModelo = (id, datos) => cuerpo(id ? apiClient.put(`${BASE}/rutinas-modelo/${id}`, datos) : apiClient.post(`${BASE}/rutinas-modelo`, datos));
export const asignarModelo = (id, datos) => cuerpo(apiClient.post(`${BASE}/rutinas-modelo/${id}/asignar`, datos));
export const obtenerPizarraPublicada = (sedeId) => cuerpo(apiClient.get(`${BASE}/pizarra-publicada`, { params: { sede_id: sedeId } }));
export const publicarPizarra = (sedeId, planIds) => cuerpo(apiClient.put(`${BASE}/pizarra-publicada`, { sede_id: sedeId, plan_ids: planIds }));

// Ejercicios
export const obtenerEjercicios = (params = {}) => cuerpo(apiClient.get(`${BASE}/ejercicios`, { params: { page: 1, per_page: 500, ...params } }));
export const guardarEjercicio = (id, datos) => cuerpo(id ? apiClient.put(`${BASE}/ejercicios/${id}`, datos) : apiClient.post(`${BASE}/ejercicios`, datos));

// RM
export const obtenerEvolucionRm = (deportistaId) => cuerpo(apiClient.get(`${BASE}/deportistas/${deportistaId}/rm`));
export const guardarMarcasRm = (deportistaId, datos) => cuerpo(apiClient.post(`${BASE}/deportistas/${deportistaId}/rm`, datos));
export const obtenerRegistrosRm = (params) => cuerpo(apiClient.get(`${BASE}/registros-rm`, { params }));
export const actualizarRegistroRm = (id, datos) => cuerpo(apiClient.put(`${BASE}/registros-rm/${id}`, datos));
