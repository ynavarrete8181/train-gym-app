const PUESTO_POR_EL_DEPORTISTA = ["rm_deportista", "rm_temporal_app"];
const numero = (valor) => String(Math.round(Number(valor) * 100) / 100).replace(".", ",");

/** Serie por % del RM que todavía no se puede pasar a kilos porque falta el RM. */
export const faltaRm = (serie) => String(serie?.tipo_carga || "").toUpperCase() === "PORCENTAJE_RM"
  && Boolean(serie?.prescripcion_carga) && !serie.prescripcion_carga.carga_redondeada;

export const usaRmPropio = (serie) => PUESTO_POR_EL_DEPORTISTA.includes(serie?.prescripcion_carga?.rm_origen);

/** «Barra de 20 kg + 15 + 2,5 por lado»; vacío si el ejercicio no lleva barra. */
export function textoBarra(serie) {
  const { barra_kg: barra, discos_por_lado: discos, carga_redondeada: carga } = serie?.prescripcion_carga || {};
  if (!barra || !carga) return "";
  if (Number(carga) < Number(barra)) return "";
  if (!discos?.length) return `Solo la barra de ${numero(barra)} kg`;
  return `Barra de ${numero(barra)} kg + ${discos.flatMap((d) => Array(d.cantidad).fill(numero(d.peso))).join(" + ")} kg por lado`;
}
