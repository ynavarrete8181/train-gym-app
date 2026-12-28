// Copia de las ayudas de Ventas web (VentasPage / CobroTutorDialog). Si cambian allá, cambiar aquí.

const fechaCorta = (valor) => (valor ? String(valor).slice(0, 10).split("-").reverse().join("/") : "");

export const saldoDe = (cuenta) => Math.max(0, Number(cuenta?.saldo_pendiente ?? cuenta?.total ?? 0));

/** Concepto de una cuenta: plan y período, o el concepto de la venta. */
export const conceptoCuenta = (cuenta) => {
  const periodo = cuenta.periodo_fecha_inicio ? ` · ${fechaCorta(cuenta.periodo_fecha_inicio)} al ${fechaCorta(cuenta.periodo_fecha_fin)}` : "";
  return cuenta.plan_nombre ? `${cuenta.plan_nombre}${periodo}` : (cuenta.concepto || "Venta");
};

/** Renovación que se paga antes de empezar: su cuenta se crea al confirmar el cobro. */
export const textoAdelanto = (cuenta) => (cuenta?.por_adelantado ? `Por adelantado · empieza el ${fechaCorta(cuenta.periodo_fecha_inicio)}` : "");

/** Congelación dentro del mes cobrado: el monto no cambia, pero el mes termina después. */
export const textoCongelacion = (cuenta) => {
  let c = cuenta?.congelacion;
  if (typeof c === "string") { try { c = JSON.parse(c); } catch { c = null; } }
  if (!c?.inicio) return "";
  const estado = c.estado === "FINALIZADA" ? "estuvo congelada" : c.estado === "PROGRAMADA" ? "se congelará" : "congelada";
  return `❄ ${estado} ${fechaCorta(c.inicio)}–${fechaCorta(c.fin)}${c.vence ? ` · vence ${fechaCorta(c.vence)}` : ""}`;
};

/**
 * Las cuentas de clientes con un tutor responsable de pago se muestran juntas, a
 * nombre del tutor, para cobrarlas en una sola operación. Las demás van solas.
 */
export const agruparPorResponsable = (cuentas) => {
  const items = [];
  const grupos = new Map();
  cuentas.forEach((cuenta) => {
    if (!cuenta.responsable_persona_id) {
      items.push({ tipo: "cuenta", clave: `c-${cuenta.id}`, venta: cuenta });
      return;
    }
    let grupo = grupos.get(cuenta.responsable_persona_id);
    if (!grupo) {
      grupo = {
        tipo: "grupo", clave: `g-${cuenta.responsable_persona_id}`, cuentas: [],
        responsable_persona_id: cuenta.responsable_persona_id,
        responsable_nombre: cuenta.responsable_nombre,
        responsable_identificacion: cuenta.responsable_identificacion,
      };
      grupos.set(cuenta.responsable_persona_id, grupo);
      items.push(grupo);
    }
    grupo.cuentas.push(cuenta);
  });
  // La cuenta propia del tutor va primero; luego las de sus representados.
  grupos.forEach((grupo) => grupo.cuentas.sort((a, b) => Number(b.responsable_es_titular) - Number(a.responsable_es_titular)));
  return items;
};
