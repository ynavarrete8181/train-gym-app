/** Sin tildes ni mayúsculas, para comparar en los buscadores. */
export const normalizarTexto = (texto) => String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
