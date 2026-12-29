const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** Hoy en Ecuador (UTC-5, sin horario de verano), sin depender del reloj del teléfono. */
export const hoyEcuador = () => new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);

export const sumarDias = (fecha, dias) => {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
};

/** Lunes de esta semana si es hoy; si no, el siguiente: las semanas de la rutina van de lunes a domingo. */
export const proximoLunes = () => {
  const hoy = hoyEcuador();
  return sumarDias(hoy, (8 - new Date(`${hoy}T12:00:00Z`).getUTCDay()) % 7);
};

/** «15 dic 2026»; no usa Intl porque Android no siempre trae el español. */
export const fechaCorta = (valor) => {
  const [anio, mes, dia] = String(valor || "").slice(0, 10).split("-").map(Number);
  return dia ? `${dia} ${MESES[mes - 1]} ${anio}` : "";
};
