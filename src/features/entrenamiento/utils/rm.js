// Mismas reglas y textos que la web (features/entrenamiento/utils/rm.js).
export const TIPOS_RM = { INICIAL: "A ojo (punto de partida)", DIRECTO: "Directo (1 repetición)", ESTIMADO: "Estimado (2 a 10 repeticiones)" };
export const TIPOS_RM_CORTOS = { INICIAL: "A ojo", DIRECTO: "Directo", ESTIMADO: "Estimado", DEPORTISTA: "Puesto por el deportista" };

/** Al corregir el RM que puso el deportista pasa a ser del entrenador: «a ojo» mientras no lo mida. */
export const tipoRmEditable = (tipo) => (tipo in TIPOS_RM ? tipo : "INICIAL");

/** Acepta coma decimal: en el teclado del teléfono es lo normal. */
export const aNumero = (valor) => Number(String(valor ?? "").trim().replace(",", "."));

/** Misma fórmula que el backend (Epley), que es quien calcula al guardar. */
export function calcularRm({ tipo, peso, repeticiones }) {
  const kg = aNumero(peso);
  if (!kg) return null;
  if (tipo !== "ESTIMADO") return kg;
  const reps = Number(repeticiones);
  return reps >= 1 && reps <= 10 ? kg * (1 + reps / 30) : null;
}

export const kilos = (valor) => `${String(Math.round(Number(valor) * 10) / 10).replace(".", ",")} kg`;
