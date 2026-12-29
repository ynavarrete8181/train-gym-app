const PUESTO_POR_EL_DEPORTISTA = ["rm_deportista", "rm_temporal_app"];
const numero = (valor) => String(Math.round(Number(valor) * 100) / 100).replace(".", ",");

/** Serie por % del RM que todavía no se puede pasar a kilos porque falta el RM. */
export const faltaRm = (serie) => String(serie?.tipo_carga || "").toUpperCase() === "PORCENTAJE_RM"
  && Boolean(serie?.prescripcion_carga) && !serie.prescripcion_carga.carga_redondeada;

export const usaRmPropio = (serie) => PUESTO_POR_EL_DEPORTISTA.includes(serie?.prescripcion_carga?.rm_origen);

export const LB_POR_KG = 2.2046226218;
const sumaDiscos = (discos) => (discos || []).flatMap((d) => Array(d.cantidad).fill(numero(d.peso))).join(" + ");

/** Discos de cada lado, en kg y en libras (en el gimnasio hay de los dos). */
export const discosPorLado = (prescripcion) => ({ kg: sumaDiscos(prescripcion?.discos_por_lado), lb: sumaDiscos(prescripcion?.discos_por_lado_lb) });

/** «Barra de 20 kg + 15 + 2,5 kg por lado (o 35 + 5 lb)»; vacío si el ejercicio no lleva barra. */
export function textoBarra(serie) {
  const { barra_kg: barra, carga_redondeada: carga } = serie?.prescripcion_carga || {};
  if (!barra || !carga) return "";
  if (Number(carga) < Number(barra)) return "";
  const { kg, lb } = discosPorLado(serie.prescripcion_carga);
  if (!kg) return `Solo la barra de ${numero(barra)} kg`;
  return `Barra de ${numero(barra)} kg + ${kg} kg por lado${lb ? ` (o ${lb} lb)` : ""}`;
}

/** Qué levantar en una serie (mismo texto que la web); sin RM registrado solo se conoce el porcentaje. */
export function textoCarga(serie) {
  const kg = serie.target_load != null ? `${numero(serie.target_load)} kg / ${Math.round(serie.target_load * LB_POR_KG)} lb` : null;
  if (serie.porcentaje_rm != null) return kg ? `${kg} (${numero(serie.porcentaje_rm)} % del RM)` : `${numero(serie.porcentaje_rm)} % del RM`;
  if (serie.tipo_carga === "RPE") return serie.rpe != null ? `RPE ${numero(serie.rpe)}` : "RPE";
  return kg || "Libre";
}
