// Mismos requisitos que la web (train-gym-web/src/utils/claveSegura.js) y el backend.
export const requisitosClave = [
  { id: "longitud", texto: "8 caracteres", cumple: (valor) => valor.length >= 8 },
  { id: "mayuscula", texto: "Una mayúscula", cumple: (valor) => /[A-ZÁÉÍÓÚÑ]/.test(valor) },
  { id: "minuscula", texto: "Una minúscula", cumple: (valor) => /[a-záéíóúñ]/.test(valor) },
  { id: "numero", texto: "Un número", cumple: (valor) => /\d/.test(valor) },
  { id: "simbolo", texto: "Un símbolo (* ! #)", cumple: (valor) => /[^A-Za-zÁÉÍÓÚÑáéíóúñ0-9\s]/.test(valor) },
];

export const claveEsSegura = (valor = "") => requisitosClave.every((requisito) => requisito.cumple(valor));
