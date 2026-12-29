// Mismos textos que la web (features/entrenamiento/utils/transferencias.js).
export const MODOS_TRANSFERENCIA = { DESPUES_DE_SERIE: "Después de cada serie", AL_TERMINAR: "Al terminar el ejercicio" };

/** «6 Saltos al cajón», «20 s de Plancha» o «10 m de Sprint». */
export function textoTransferencia(t) {
  const medida = t.series?.[0] || {};
  if (medida.repeticiones) return `${medida.repeticiones} ${t.nombre}`;
  if (medida.tiempo_segundos) return `${Number(medida.tiempo_segundos)} s de ${t.nombre}`;
  if (medida.distancia_metros) return `${Number(medida.distancia_metros)} m de ${t.nombre}`;
  return t.nombre;
}

export const UNIDADES_TRANSFERENCIA = { repeticiones: "Repeticiones", tiempo_segundos: "Segundos", distancia_metros: "Metros" };
