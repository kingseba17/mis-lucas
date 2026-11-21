// Cuotas: una compra se guarda UNA vez; cómo se reparte por mes se calcula al vuelo.
// Si la divides y sobra algo, el resto va en la primera cuota: $100.000 en 3 = 33.334 + 33.333 + 33.333.
import { sumarMeses, sumarMesesClave } from './formato.js';

export const MAX_CUOTAS = 48;

export function normalizarCuotas(n) {
  return Math.min(MAX_CUOTAS, Math.max(1, Math.floor(Number(n)) || 1));
}

/** Reparte un monto entero en n cuotas enteras que suman exactamente el monto. */
export function repartir(monto, n) {
  const total = Math.round(monto);
  const cuotas = normalizarCuotas(n);
  const base = Math.floor(total / cuotas);
  const resto = total - base * cuotas;
  return Array.from({ length: cuotas }, (_, i) => (i === 0 ? base + resto : base));
}

export const usaCuotas = (g) => g.medio === 'credito' && normalizarCuotas(g.cuotas) > 1;

/**
 * Cómo cae un gasto en el calendario.
 * opciones.primeraCuota: 'mismo' (mes de la compra, por defecto) o 'siguiente'.
 * Devuelve [{ fecha, mes, monto, numero, total }].
 */
export function distribuir(g, opciones = {}) {
  if (!usaCuotas(g)) {
    return [{ fecha: g.fecha, mes: g.fecha.slice(0, 7), monto: Math.round(g.monto), numero: 1, total: 1 }];
  }
  const desfase = opciones.primeraCuota === 'siguiente' ? 1 : 0;
  const n = normalizarCuotas(g.cuotas);
  return repartir(g.monto, n).map((monto, i) => {
    const fecha = sumarMeses(g.fecha, i + desfase);
    return { fecha, mes: fecha.slice(0, 7), monto, numero: i + 1, total: n };
  });
}

/** Total en cuotas que cae en cada uno de los próximos n meses, partiendo en desdeMes. */
export function cuotasPorMes(gastos, desdeMes, nMeses, opciones = {}) {
  const meses = Array.from({ length: nMeses }, (_, i) => sumarMesesClave(desdeMes, i));
  const totales = Object.fromEntries(meses.map((m) => [m, 0]));
  for (const g of gastos) {
    if (!usaCuotas(g)) continue;
    for (const c of distribuir(g, opciones)) if (c.mes in totales) totales[c.mes] += c.monto;
  }
  return meses.map((mes) => ({ mes, monto: totales[mes] }));
}
