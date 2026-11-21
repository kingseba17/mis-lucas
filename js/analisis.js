// Análisis "pro": presupuestos, gastos recurrentes, resumen del mes y método 50/30/20.
// Funciones puras (sin pantalla ni base de datos) para poder testearlas.
import { usaCuotas, distribuir } from './cuotas.js';
import { totalMes, porCategoria, partesDelMes } from './calculos.js';
import { sumarMesesClave, mesAnterior, normalizar } from './formato.js';

// ---------- Presupuestos ----------
export const UMBRAL_ALERTA = 0.8;

/** nivel: 'ok' (<80%), 'alerta' (80% a 99%) o 'excedido' (100% o más). */
export function nivelPresupuesto(gastado, limite) {
  if (!limite || limite <= 0) return null;
  const proporcion = gastado / limite;
  return {
    gastado,
    limite,
    porcentaje: Math.round(proporcion * 100),
    queda: limite - gastado,
    nivel: proporcion >= 1 ? 'excedido' : proporcion >= UMBRAL_ALERTA ? 'alerta' : 'ok',
  };
}

/** Presupuesto de cada categoría que tenga uno: [{ categoria, gastado, limite, porcentaje, nivel }] */
export function presupuestosDelMes(gastos, categorias, mes, opciones = {}, hastaDia = 31) {
  const gastado = new Map(porCategoria(gastos, mes, opciones, hastaDia).map((x) => [x.categoriaId, x.total]));
  return categorias
    .filter((c) => c.presupuesto > 0)
    .map((c) => ({ categoria: c, ...nivelPresupuesto(gastado.get(c.id) || 0, c.presupuesto) }))
    .sort((a, b) => b.gastado / b.limite - a.gastado / a.limite);
}

// ---------- Recurrentes ----------
/**
 * Busca comercios que se repiten una vez al mes con un monto parecido
 * (Netflix, el gimnasio, el plan del celular…). Revisa los últimos `meses` meses.
 * Un comercio donde compras varias veces al mes (el súper) no cuenta.
 */
export function detectarRecurrentes(gastos, mesActual, { meses = 4, tolerancia = 0.2, diasMargen = 5 } = {}) {
  const desde = sumarMesesClave(mesActual, -(meses - 1));
  const grupos = new Map();
  for (const g of gastos) {
    const mes = g.fecha.slice(0, 7);
    const k = g.comercioNorm || normalizar(g.comercio);
    if (!k || mes < desde || mes > mesActual || usaCuotas(g) || g.porRevisar) continue;
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(g);
  }
  const resultado = [];
  for (const [comercioNorm, lista] of grupos) {
    const porMes = new Map();
    for (const g of lista) porMes.set(g.fecha.slice(0, 7), (porMes.get(g.fecha.slice(0, 7)) || 0) + 1);
    if (porMes.size < 2 || [...porMes.values()].some((n) => n > 1)) continue;
    const montos = lista.map((g) => g.monto).sort((a, b) => a - b);
    const mediana = montos[Math.floor(montos.length / 2)];
    if (!montos.every((m) => Math.abs(m - mediana) <= mediana * tolerancia)) continue;
    // Una suscripción se cobra más o menos el mismo día cada mes.
    const dias = lista.map((g) => Number(g.fecha.slice(8, 10)));
    if (Math.max(...dias) - Math.min(...dias) > diasMargen * 2) continue;
    const ultimo = [...lista].sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
    resultado.push({
      comercioNorm,
      comercio: ultimo.comercio,
      monto: ultimo.monto,
      categoriaId: ultimo.categoriaId,
      meses: porMes.size,
      dia: Number(ultimo.fecha.slice(8, 10)),
    });
  }
  const esSuscripcion = (r) => (r.categoriaId === 'suscripciones' ? 1 : 0);
  return resultado.sort((a, b) => esSuscripcion(b) - esSuscripcion(a) || b.monto - a.monto);
}

/** Total mensual de las suscripciones confirmadas, usando el último monto cobrado. */
export function totalSuscripciones(suscripciones, gastos) {
  const ultimo = new Map();
  for (const g of gastos) {
    const k = g.comercioNorm || normalizar(g.comercio);
    if (!k || g.porRevisar) continue;
    const prev = ultimo.get(k);
    if (!prev || g.fecha > prev.fecha) ultimo.set(k, g);
  }
  const lista = suscripciones.map((s) => ({ ...s, monto: ultimo.get(s.comercioNorm)?.monto ?? s.monto }));
  return { lista: lista.sort((a, b) => b.monto - a.monto), total: lista.reduce((s, x) => s + x.monto, 0) };
}

// ---------- Resumen del mes ----------
export function resumenMes(gastos, mes, opciones = {}) {
  const total = totalMes(gastos, mes, opciones);
  const anterior = totalMes(gastos, mesAnterior(mes), opciones);
  const cats = porCategoria(gastos, mes, opciones);
  const compras = gastos.filter((g) => g.fecha.startsWith(mes) && !g.porRevisar);
  const mayor = [...compras].sort((a, b) => b.monto - a.monto)[0] || null;
  let gustos = 0;
  for (const p of partesDelMes(gastos, mes, opciones)) if (p.gasto.tipo === 'gusto') gustos += p.monto;
  return {
    mes,
    total,
    anterior,
    diferencia: total - anterior,
    porcentaje: anterior > 0 ? Math.round(((total - anterior) / anterior) * 100) : null,
    topCategoria: cats[0] || null,
    mayorGasto: mayor,
    nCompras: compras.length,
    gustos,
  };
}

/** El resumen del mes pasado se ofrece los primeros 7 días, hasta que lo cierres. */
export function tocaResumen(hoy, vistoMes) {
  const dia = Number(hoy.slice(8, 10));
  const mes = mesAnterior(hoy.slice(0, 7));
  return dia <= 7 && vistoMes !== mes ? mes : null;
}

/** La revisión semanal se ofrece el domingo (una vez). */
export function tocaRevisionSemanal(hoy, ultimaRevision) {
  const [y, m, d] = hoy.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d).getDay() === 0 && ultimaRevision !== hoy.slice(0, 10);
}

// ---------- 50/30/20 ----------
/**
 * Necesidades (meta 50%), gustos (30%) y lo que queda para ahorro (20%).
 * Los gastos sin marcar usan el tipo sugerido de su categoría.
 */
export function metodo503020(gastos, mes, sueldo, tipoSugerido = {}, opciones = {}, hastaDia = 31) {
  let necesidades = 0;
  let gustos = 0;
  let sinMarcar = 0;
  for (const p of partesDelMes(gastos, mes, opciones)) {
    if (Number(p.fecha.slice(8, 10)) > hastaDia) continue;
    let tipo = p.gasto.tipo;
    if (tipo !== 'gusto' && tipo !== 'necesario') {
      sinMarcar += p.monto;
      tipo = tipoSugerido[p.gasto.categoriaId] || 'necesario';
    }
    if (tipo === 'gusto') gustos += p.monto; else necesidades += p.monto;
  }
  const ahorro = sueldo - necesidades - gustos;
  return {
    sueldo,
    necesidades: { monto: necesidades, meta: Math.round(sueldo * 0.5), porcentaje: Math.round((necesidades / sueldo) * 100) },
    gustos: { monto: gustos, meta: Math.round(sueldo * 0.3), porcentaje: Math.round((gustos / sueldo) * 100) },
    ahorro: { monto: ahorro, meta: Math.round(sueldo * 0.2), porcentaje: Math.round((ahorro / sueldo) * 100) },
    sinMarcar,
  };
}

/** Compras en cuotas que todavía tienen cuotas pendientes después de `mes`. */
export function cuotasActivas(gastos, mes, opciones = {}) {
  return gastos
    .filter(usaCuotas)
    .map((g) => {
      const partes = distribuir(g, opciones);
      const actual = partes.find((p) => p.mes === mes);
      const ultima = partes[partes.length - 1];
      const restantes = partes.filter((p) => p.mes > mes);
      return { gasto: g, actual, ultima, restantes: restantes.length, montoRestante: restantes.reduce((s, p) => s + p.monto, 0) };
    })
    .filter((x) => x.restantes > 0 || x.actual)
    .sort((a, b) => b.montoRestante - a.montoRestante);
}
