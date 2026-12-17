export const dinero = (valor) => `$${Number(valor || 0).toFixed(2)}`;

// Acepta coma o punto como separador decimal (teclado del celular).
export const aNumero = (texto) => {
  const limpio = String(texto ?? "").replace(",", ".").trim();
  if (limpio === "") return NaN;
  return Number(limpio);
};
