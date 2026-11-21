// Totales y comparaciones. Funciones "puras": reciben datos y devuelven números (fáciles de testear).
import { distribuir, usaCuotas } from './cuotas.js';
import { diasDelMes, mesAnterior, sumarMesesClave, normalizar } from './formato.js';

export const UMBRAL_HORMIGA = 5000;

/** Todo lo que cae en un mes (incluye cuotas de compras de meses anteriores). */
export function partesDelMes(gastos, mes, opciones = {}) {
  const partes = [];
  for (const g of gastos) {
    for (const p of distribuir(g, opciones)) if (p.mes === mes) partes.push({ ...p, gasto: g });
  }
  return partes;
}

export function totalMes(gastos, mes, opciones = {}) {
  return partesDelMes(gastos, mes, opciones).reduce((s, p) => s + p.monto, 0);
}

/** Total del mes contando solo hasta el día indicado (inclusive). */
export function totalHastaDia(gastos, mes, dia, opciones = {}) {
  return partesDelMes(gastos, mes, opciones)
    .filter((p) => Number(p.fecha.slice(8, 10)) <= dia)
    .reduce((s, p) => s + p.monto, 0);
}

/** { "2026-10": 523000, "2026-11": 410990, ... } */
export function totalesPorMes(gastos, opciones = {}) {
  const t = {};
  for (const g of gastos) for (const p of distribuir(g, opciones)) t[p.mes] = (t[p.mes] || 0) + p.monto;
  return t;
}

/** Compara este mes hasta hoy con el mes pasado hasta el mismo día. hoy = "AAAA-MM-DDTHH:mm". */
export function compararMesAnterior(gastos, hoy, opciones = {}) {
  const mes = hoy.slice(0, 7);
  const dia = Number(hoy.slice(8, 10));
  const anteriorMes = mesAnterior(mes);
  const actual = totalHastaDia(gastos, mes, dia, opciones);
  const anterior = totalHastaDia(gastos, anteriorMes, Math.min(dia, diasDelMes(anteriorMes)), opciones);
  const porcentaje = anterior > 0 ? Math.round(((actual - anterior) / anterior) * 100) : null;
  return { mes, anteriorMes, dia, actual, anterior, diferencia: actual - anterior, porcentaje };
}

/** [{ categoriaId, total, n }] ordenado de mayor a menor. hastaDia es opcional. */
export function porCategoria(gastos, mes, opciones = {}, hastaDia = 31) {
  const m = new Map();
  for (const p of partesDelMes(gastos, mes, opciones)) {
    if (Number(p.fecha.slice(8, 10)) > hastaDia) continue;
    const id = p.gasto.categoriaId || 'sin-categoria';
    const x = m.get(id) || { categoriaId: id, total: 0, n: 0 };
    x.total += p.monto;
    x.n += 1;
    m.set(id, x);
  }
  return [...m.values()].sort((a, b) => b.total - a.total);
}

/** Deja las n más grandes y junta el resto en un solo grupo { otras: true }. */
export function agruparTop(lista, n) {
  if (lista.length <= n + 1) return lista;
  const resto = lista.slice(n);
  return [...lista.slice(0, n), {
    categoriaId: 'otras', otras: true,
    total: resto.reduce((s, x) => s + x.total, 0),
    n: resto.reduce((s, x) => s + x.n, 0),
    incluye: resto.length,
  }];
}

/** Total de cada uno de los últimos n meses, terminando en mesFinal: [{ mes, total }]. */
export function serieMensual(gastos, mesFinal, n, opciones = {}) {
  const t = totalesPorMes(gastos, opciones);
  return Array.from({ length: n }, (_, i) => {
    const mes = sumarMesesClave(mesFinal, i - n + 1);
    return { mes, total: t[mes] || 0 };
  });
}

/** Comercios donde más gastaste en el mes: [{ comercio, total, n }]. */
export function topComercios(gastos, mes, opciones = {}, n = 5, hastaDia = 31) {
  const m = new Map();
  for (const p of partesDelMes(gastos, mes, opciones)) {
    if (Number(p.fecha.slice(8, 10)) > hastaDia) continue;
    const k = normalizar(p.gasto.comercio);
    if (!k) continue;
    const x = m.get(k) || { comercio: p.gasto.comercio.trim(), total: 0, n: 0, ultima: '' };
    x.total += p.monto;
    x.n += 1;
    if (p.gasto.fecha > x.ultima) { x.ultima = p.gasto.fecha; x.comercio = p.gasto.comercio.trim(); }
    m.set(k, x);
  }
  return [...m.values()].sort((a, b) => b.total - a.total).slice(0, n)
    .map(({ comercio, total, n: veces }) => ({ comercio, total, n: veces }));
}

/** Plata en gustos, necesarios y sin marcar durante el mes. */
export function gustosVsNecesarios(gastos, mes, opciones = {}, hastaDia = 31) {
  const r = { gusto: 0, necesario: 0, sinMarcar: 0 };
  for (const p of partesDelMes(gastos, mes, opciones)) {
    if (Number(p.fecha.slice(8, 10)) > hastaDia) continue;
    const t = p.gasto.tipo;
    r[t === 'gusto' || t === 'necesario' ? t : 'sinMarcar'] += p.monto;
  }
  return r;
}

/** Gastos hormiga: compras chicas (menos de $5.000) hechas en el mes, sin contar cuotas. */
export function gastosHormiga(gastos, mes, umbral = UMBRAL_HORMIGA, hastaDia = 31) {
  let total = 0;
  let n = 0;
  for (const g of gastos) {
    if (!g.fecha.startsWith(mes) || usaCuotas(g) || g.monto >= umbral) continue;
    if (Number(g.fecha.slice(8, 10)) > hastaDia) continue;
    total += g.monto;
    n += 1;
  }
  return { total, n };
}

/** El gasto individual más grande hecho en el mes. */
export function mayorGasto(gastos, mes) {
  return gastos.filter((g) => g.fecha.startsWith(mes)).sort((a, b) => b.monto - a.monto)[0] || null;
}
