import { aNumero } from "./rm";

// Mismo modelo de datos que «Armar rutina» de la web (features/entrenamiento/components/ArmarRutina.jsx).
export const DIAS = ["LUNES", "MARTES", "MIERCOLES", "JUEVES", "VIERNES", "SABADO", "DOMINGO"];
export const DIA_CORTO = { LUNES: "Lun", MARTES: "Mar", MIERCOLES: "Mié", JUEVES: "Jue", VIERNES: "Vie", SABADO: "Sáb", DOMINGO: "Dom" };
export const DIA_LARGO = { LUNES: "Lunes", MARTES: "Martes", MIERCOLES: "Miércoles", JUEVES: "Jueves", VIERNES: "Viernes", SABADO: "Sábado", DOMINGO: "Domingo" };
export const CARGAS = { LIBRE: "Libre", KG: "Kg", PORCENTAJE_RM: "% RM", RPE: "RPE" };
export const SEXOS = { FEMENINO: "Mujeres", MASCULINO: "Hombres" };
export const sexoDe = (genero) => SEXOS[genero] || "Mujeres y hombres";
export const SEMANAS_POR_MES = 4;
export const MAX_SEMANAS = 52;
export const MAX_SERIES = 20;
export const mesDe = (semana) => Math.ceil(semana / SEMANAS_POR_MES);

const UNIDADES = ["repeticiones", "tiempo_segundos", "distancia_metros"];
const unidadDe = (t) => UNIDADES.find((u) => t?.[u] != null && t[u] !== "") || "repeticiones";
export const transferenciaVacia = () => ({ ejercicio_id: "", modo_aplicacion: "DESPUES_DE_SERIE", unidad: "repeticiones", cantidad: "", observaciones: null });
const texto = (valor) => (valor == null ? "" : String(valor));
const cargaTexto = (valor) => (valor == null || valor === "" ? "" : String(Number(valor)));

let contador = 0;
const clave = () => { contador += 1; return `n${contador}`; };

export const filaVacia = () => ({ clave: clave(), id: null, ejercicio_id: "", bloque: "", series: "3", repeticiones: "", tipo_carga: "LIBRE", carga_objetivo: "", descanso_segundos: "60", notas: "", detalle: null, transferencias: [] });

export const aFila = (r) => ({
  clave: `r${r.id}`, id: r.id, ejercicio_id: r.ejercicio_id, bloque: r.bloque || "", series: texto(r.series), repeticiones: r.repeticiones || "",
  tipo_carga: r.tipo_carga || "LIBRE", carga_objetivo: cargaTexto(r.carga_objetivo), descanso_segundos: texto(r.descanso_segundos), notas: r.notas || "",
  // Solo viene cuando alguna serie es distinta (60 % × 7, 70 % × 5, 80 % × 3).
  detalle: r.series_detalle ? r.series_detalle.map((s) => ({ repeticiones: s.repeticiones || "", carga: cargaTexto(s.carga) })) : null,
  transferencias: (r.transferencias || []).map((t) => {
    const unidad = unidadDe(t);
    return { ejercicio_id: t.ejercicio_id, modo_aplicacion: t.modo_aplicacion, unidad, cantidad: cargaTextoLibre(t[unidad], unidad), observaciones: t.observaciones ?? null };
  }),
});
function cargaTextoLibre(valor, unidad) {
  if (valor == null) return "";
  return unidad === "repeticiones" ? String(valor) : String(Number(valor));
}

/** Pasa la fila a series sueltas; «12, 10, 8» con 3 series se reparte una repetición por serie. */
export const aDetalle = (f) => {
  const n = Math.min(MAX_SERIES, Math.max(1, Number(f.series) || 1));
  const partes = String(f.repeticiones || "").split(",").map((x) => x.trim());
  return Array.from({ length: n }, (_, i) => ({ repeticiones: partes.length === n ? partes[i] : f.repeticiones, carga: f.carga_objetivo }));
};
/** Al volver a «todas iguales» manda la primera serie. */
export const alternarDetalle = (f) => (f.detalle
  ? { ...f, detalle: null, series: String(f.detalle.length), repeticiones: f.detalle[0].repeticiones, carga_objetivo: f.detalle[0].carga }
  : { ...f, detalle: aDetalle(f) });

export const cambiarTipoCarga = (f, tipo) => ({
  ...f, tipo_carga: tipo,
  ...(tipo === "LIBRE" ? { carga_objetivo: "", detalle: f.detalle?.map((s) => ({ ...s, carga: "" })) || null } : {}),
});

/** Primer problema de un ejercicio antes de guardarlo; vacío si está completo. */
export function problemaFila(f) {
  if (!f.ejercicio_id) return "Elige el ejercicio.";
  const series = Number(f.series);
  if (!f.detalle && !(Number.isInteger(series) && series >= 1 && series <= MAX_SERIES)) return `Las series van de 1 a ${MAX_SERIES}.`;
  const cargas = (f.detalle ? f.detalle.map((s) => s.carga) : [f.carga_objetivo]).filter((c) => String(c).trim() !== "");
  const tope = f.tipo_carga === "PORCENTAJE_RM" ? 100 : f.tipo_carga === "RPE" ? 10 : 1000;
  if (f.tipo_carga !== "LIBRE" && cargas.some((c) => !(aNumero(c) >= 0 && aNumero(c) <= tope))) return `La carga debe ser un número de hasta ${tope}.`;
  if (String(f.descanso_segundos).trim() !== "" && !/^\d+$/.test(String(f.descanso_segundos).trim())) return "El descanso va en segundos enteros.";
  if (f.transferencias.some((t) => !t.ejercicio_id || !String(t.cantidad).trim())) return "Completa el ejercicio y la cantidad de cada transferencia, o quítala.";
  if (f.transferencias.some((t) => t.unidad !== "repeticiones" && !(aNumero(t.cantidad) > 0))) return "La cantidad de la transferencia debe ser un número.";
  if (new Set(f.transferencias.map((t) => Number(t.ejercicio_id))).size !== f.transferencias.length) return "No repitas el mismo ejercicio de transferencia.";
  return "";
}

const cargaNumero = (tipo, valor) => (tipo !== "LIBRE" && String(valor).trim() !== "" ? aNumero(valor) : null);

export const filasParaGuardar = (filas) => filas.map((f) => ({
  id: f.id, ejercicio_id: Number(f.ejercicio_id), bloque: f.bloque.trim() || null, series: f.detalle ? f.detalle.length : Number(f.series),
  repeticiones: String(f.repeticiones).trim() || null, tipo_carga: f.tipo_carga, carga_objetivo: cargaNumero(f.tipo_carga, f.carga_objetivo),
  descanso_segundos: String(f.descanso_segundos).trim() !== "" ? Number(f.descanso_segundos) : null, notas: f.notas.trim() || null,
  series_detalle: f.detalle ? f.detalle.map((s) => ({ repeticiones: String(s.repeticiones).trim() || null, carga: cargaNumero(f.tipo_carga, s.carga) })) : null,
  transferencias: f.transferencias.map((t) => ({
    ejercicio_id: Number(t.ejercicio_id), modo_aplicacion: t.modo_aplicacion, observaciones: t.observaciones,
    [t.unidad]: t.unidad === "repeticiones" ? String(t.cantidad).trim() : aNumero(t.cantidad),
  })),
}));

const cargaLegible = (tipo, valor) => {
  if (tipo === "LIBRE" || String(valor ?? "").trim() === "") return "";
  const n = String(valor).replace(".", ",");
  return tipo === "PORCENTAJE_RM" ? `${n} %` : tipo === "RPE" ? `RPE ${n}` : `${n} kg`;
};
/** «4 × 8 · 75 %» o «60 % × 7 · 70 % × 5 · 80 % × 3». */
export function resumenFila(f) {
  if (f.detalle) return f.detalle.map((s) => [cargaLegible(f.tipo_carga, s.carga), s.repeticiones].filter(Boolean).join(" × ") || "—").join(" · ");
  return [`${f.series || "—"} × ${f.repeticiones || "—"}`, cargaLegible(f.tipo_carga, f.carga_objetivo)].filter(Boolean).join(" · ");
}
export const resumenTransferencia = (t, nombre) => `${t.cantidad || "—"}${t.unidad === "tiempo_segundos" ? " s de" : t.unidad === "distancia_metros" ? " m de" : ""} ${nombre || "sin elegir"}`;
