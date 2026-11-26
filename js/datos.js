// Estado en memoria + guardado en IndexedDB. Las pantallas leen de `estado`
// y escriben con estas funciones, que mantienen ambos sincronizados.
import * as db from './db.js';
import { normalizar, fechaLocalISO } from './formato.js';
import { CATEGORIAS_BASE, COLORES_ANTIGUOS, PRESUPUESTOS_EJEMPLO } from './categorias.js';
import { generarEjemplo } from './ejemplo.js';
import { mejorRegla, medioDesdeTarjeta, esDuplicado } from './captura.js';

export const estado = {
  gastos: [],
  categorias: [],
  reglas: new Map(), // comercio normalizado → { categoriaId, ultimoQueFue, usos }
  config: {},
  recurrentes: new Map(), // comercio → { estado: 'suscripcion' | 'descartado' }
};

export function nuevoId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

export async function cargarTodo() {
  const [gastos, categorias, reglas, config] = await Promise.all([
    db.todos('gastos'), db.todos('categorias'), db.todos('reglas'), db.todos('config'),
  ]);
  estado.gastos = gastos;
  estado.categorias = categorias.sort((a, b) => a.orden - b.orden);
  estado.reglas = new Map(reglas.map((r) => [r.comercioNorm, r]));
  estado.config = Object.fromEntries(config.map((c) => [c.clave, c.valor]));
  await cargarRecurrentes();
  if (!estado.categorias.length) {
    estado.categorias = CATEGORIAS_BASE.map((c, i) => ({ ...c, orden: i, oculta: false }));
    await db.guardarVarios('categorias', estado.categorias);
  } else {
    // Actualiza colores de la primera versión (solo si no los cambiaste a mano).
    const cambiadas = [];
    for (const c of estado.categorias) {
      const nuevo = CATEGORIAS_BASE.find((b) => b.id === c.id)?.color;
      if (nuevo && COLORES_ANTIGUOS[c.id]?.toLowerCase() === c.color?.toLowerCase()) {
        c.color = nuevo;
        cambiadas.push(c);
      }
    }
    if (cambiadas.length) await db.guardarVarios('categorias', cambiadas);
  }
}

// ---------- Config ----------
export async function setConfig(clave, valor) {
  estado.config[clave] = valor;
  await db.guardar('config', { clave, valor });
}
export const opcCuotas = () => ({ primeraCuota: estado.config.primeraCuota || 'mismo' });

// ---------- Categorías ----------
export const categoria = (id) => estado.categorias.find((c) => c.id === id);
export const categoriasVisibles = () => estado.categorias.filter((c) => !c.oculta);

export async function guardarCategoria(c) {
  const i = estado.categorias.findIndex((x) => x.id === c.id);
  if (i >= 0) estado.categorias[i] = c;
  else estado.categorias.push({ ...c, orden: estado.categorias.length });
  await db.guardar('categorias', c.orden == null ? estado.categorias[estado.categorias.length - 1] : c);
}

export async function moverCategoria(id, delta) {
  const lista = estado.categorias;
  const i = lista.findIndex((c) => c.id === id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= lista.length) return;
  [lista[i], lista[j]] = [lista[j], lista[i]];
  lista.forEach((c, k) => { c.orden = k; });
  await db.guardarVarios('categorias', [lista[i], lista[j]]);
}

// ---------- Gastos ----------
function prepararGasto(g) {
  const ahora = fechaLocalISO();
  return {
    tipo: null, comercio: '', queFue: '', cuotas: 1, origen: 'manual',
    porRevisar: false, valioLaPena: null, esEjemplo: false,
    ...g,
    id: g.id || nuevoId(),
    monto: Math.round(g.monto),
    comercioNorm: normalizar(g.comercio),
    creado: g.creado || ahora,
    actualizado: ahora,
  };
}

function reglaDesde(g, previa) {
  return {
    comercioNorm: g.comercioNorm,
    comercio: g.comercio.trim(),
    categoriaId: g.categoriaId,
    ultimoQueFue: g.queFue || previa?.ultimoQueFue || '',
    usos: (previa?.usos || 0) + 1,
    actualizado: g.fecha,
    esEjemplo: !!g.esEjemplo && (!previa || !!previa.esEjemplo),
  };
}

export async function guardarGasto(datos) {
  const g = prepararGasto(datos);
  await db.guardar('gastos', g);
  const i = estado.gastos.findIndex((x) => x.id === g.id);
  if (i >= 0) estado.gastos[i] = g; else estado.gastos.push(g);
  // También aprende qué medio de pago es cada tarjeta de Wallet.
  if (g.tarjeta && !g.porRevisar) {
    const k = normalizar(g.tarjeta);
    const mapa = estado.config.tarjetas || {};
    if (mapa[k] !== g.medio) await setConfig('tarjetas', { ...mapa, [k]: g.medio });
  }
  // La app aprende: este comercio → esta categoría (solo cuando tú confirmas el gasto).
  if (g.comercioNorm && g.categoriaId && !g.porRevisar) {
    const r = reglaDesde(g, estado.reglas.get(g.comercioNorm));
    estado.reglas.set(r.comercioNorm, r);
    await db.guardar('reglas', r);
  }
  return g;
}

export async function borrarGasto(id) {
  const borrado = estado.gastos.find((g) => g.id === id);
  await db.borrar('gastos', id);
  estado.gastos = estado.gastos.filter((g) => g.id !== id);
  if (borrado?.comercioNorm) await recalcularRegla(borrado.comercioNorm);
}

/** Rehace la regla de un comercio con los gastos que quedan (por si borraste o deshiciste uno). */
export async function recalcularRegla(comercioNorm) {
  const previa = estado.reglas.get(comercioNorm);
  if (!previa) return;
  const confirmados = estado.gastos
    .filter((g) => g.comercioNorm === comercioNorm && g.categoriaId && !g.porRevisar)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
  if (!confirmados.length) {
    estado.reglas.delete(comercioNorm);
    await db.borrar('reglas', comercioNorm);
    return;
  }
  const ultimo = confirmados[0];
  const r = {
    ...previa,
    comercio: ultimo.comercio.trim(),
    categoriaId: ultimo.categoriaId,
    ultimoQueFue: confirmados.find((g) => g.queFue)?.queFue || '',
    usos: confirmados.length,
    actualizado: ultimo.fecha,
    esEjemplo: confirmados.every((g) => g.esEjemplo),
  };
  estado.reglas.set(comercioNorm, r);
  await db.guardar('reglas', r);
}

// ---------- Sugerencias ----------
export function buscarReglas(texto, n = 4) {
  const t = normalizar(texto);
  if (t.length < 2) return [];
  return [...estado.reglas.values()]
    .filter((r) => r.comercioNorm.includes(t))
    .sort((a, b) => (b.comercioNorm.startsWith(t) - a.comercioNorm.startsWith(t)) || b.usos - a.usos)
    .slice(0, n);
}
/** Regla para lo que escribiste: exacta o por comienzo ("Jumbo Las Condes" usa la de "Jumbo"). */
export const reglaExacta = (texto) => mejorRegla(estado.reglas.values(), texto);

/** "¿Qué fue?" usados antes que contienen el texto (el más reciente primero, sin repetir). */
export function buscarQueFue(texto, n = 4) {
  const t = normalizar(texto);
  if (t.length < 2) return [];
  const vistos = new Map();
  const ordenados = [...estado.gastos].sort((a, b) => b.fecha.localeCompare(a.fecha));
  for (const g of ordenados) {
    const k = normalizar(g.queFue);
    if (!k || vistos.has(k) || !k.includes(t)) continue;
    vistos.set(k, { queFue: g.queFue, categoriaId: g.categoriaId, comercio: g.comercio });
    if (vistos.size >= n) break;
  }
  return [...vistos.values()];
}

// ---------- Datos de ejemplo ----------
export const hayEjemplo = () => estado.gastos.some((g) => g.esEjemplo);

export async function cargarEjemplo() {
  const gastos = generarEjemplo(new Date()).map(prepararGasto).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const reglas = new Map();
  for (const g of gastos) {
    if (!g.comercioNorm || estado.reglas.has(g.comercioNorm)) continue;
    reglas.set(g.comercioNorm, reglaDesde(g, reglas.get(g.comercioNorm)));
  }
  await db.guardarVarios('gastos', gastos);
  await db.guardarVarios('reglas', [...reglas.values()]);
  estado.gastos.push(...gastos);
  reglas.forEach((r, k) => estado.reglas.set(k, r));
  // Algunos presupuestos de ejemplo (solo en categorías que no tengan uno tuyo).
  const conPresupuesto = [];
  for (const c of estado.categorias) {
    if (PRESUPUESTOS_EJEMPLO[c.id] && !c.presupuesto) {
      c.presupuesto = PRESUPUESTOS_EJEMPLO[c.id];
      c.presupuestoEjemplo = true;
      conPresupuesto.push(c);
    }
  }
  await db.guardarVarios('categorias', conPresupuesto);
}

export async function borrarEjemplo() {
  const ids = estado.gastos.filter((g) => g.esEjemplo).map((g) => g.id);
  const reglas = [...estado.reglas.values()].filter((r) => r.esEjemplo).map((r) => r.comercioNorm);
  await db.borrarVarios('gastos', ids);
  await db.borrarVarios('reglas', reglas);
  estado.gastos = estado.gastos.filter((g) => !g.esEjemplo);
  reglas.forEach((k) => estado.reglas.delete(k));
  // Presupuestos de ejemplo que no tocaste
  const limpias = estado.categorias.filter((c) => c.presupuestoEjemplo);
  limpias.forEach((c) => { delete c.presupuesto; delete c.presupuestoEjemplo; });
  await db.guardarVarios('categorias', limpias);
  // Suscripciones de comercios que ya no tienen gastos
  const quedan = new Set(estado.gastos.map((g) => g.comercioNorm));
  for (const k of [...estado.recurrentes.keys()]) if (!quedan.has(k)) await quitarRecurrente(k);
  return ids.length;
}

// ---------- Captura desde Apple Pay ----------
/**
 * Guarda de inmediato el gasto que llega por el link (queda "por revisar"),
 * así no se pierde aunque cierres la app sin terminar. Devuelve el gasto.
 */
export async function crearPendiente(captura) {
  const repetido = esDuplicado(estado.gastos, captura);
  if (repetido) return repetido;
  const regla = mejorRegla(estado.reglas.values(), captura.comercio);
  const porDefecto = estado.config.ultimoMedio || 'credito';
  return guardarGasto({
    fecha: fechaLocalISO(),
    monto: captura.monto,
    comercio: captura.comercio,
    tarjeta: captura.tarjeta,
    medio: medioDesdeTarjeta(captura.tarjeta, estado.config.tarjetas, porDefecto),
    categoriaId: regla?.categoriaId || null,
    queFue: '',
    sugerenciaQueFue: regla?.ultimoQueFue || '',
    origen: 'applepay',
    porRevisar: true,
    creadoMs: Date.now(),
  });
}

export const pendientes = () => estado.gastos.filter((g) => g.porRevisar).sort((a, b) => b.fecha.localeCompare(a.fecha));

// ---------- Suscripciones (recurrentes confirmados o descartados) ----------
export async function cargarRecurrentes() {
  estado.recurrentes = new Map((await db.todos('recurrentes')).map((r) => [r.comercioNorm, r]));
}
export const suscripciones = () => [...(estado.recurrentes?.values() || [])].filter((r) => r.estado === 'suscripcion');

export async function marcarRecurrente(r, nuevoEstado) {
  const reg = { comercioNorm: r.comercioNorm, comercio: r.comercio, monto: r.monto, categoriaId: r.categoriaId, estado: nuevoEstado, fecha: fechaLocalISO() };
  estado.recurrentes.set(reg.comercioNorm, reg);
  await db.guardar('recurrentes', reg);
}
export async function quitarRecurrente(comercioNorm) {
  estado.recurrentes.delete(comercioNorm);
  await db.borrar('recurrentes', comercioNorm);
}

/** Cambia campos de un gasto sin tocar las reglas aprendidas (ej: "¿valió la pena?"). */
export async function actualizarGasto(id, cambios) {
  const i = estado.gastos.findIndex((g) => g.id === id);
  if (i < 0) return null;
  const g = { ...estado.gastos[i], ...cambios, actualizado: fechaLocalISO() };
  estado.gastos[i] = g;
  await db.guardar('gastos', g);
  return g;
}

// ---------- Respaldo ----------
/** Escribe en la base el resultado de importar un respaldo (ver combinar() en respaldo.js). */
export async function restaurar(nuevo) {
  for (const almacen of ['gastos', 'categorias', 'reglas', 'recurrentes']) await db.vaciar(almacen);
  await db.guardarVarios('gastos', nuevo.gastos);
  await db.guardarVarios('categorias', nuevo.categorias.map((c, i) => ({ ...c, orden: c.orden ?? i })));
  await db.guardarVarios('reglas', nuevo.reglas);
  await db.guardarVarios('recurrentes', nuevo.recurrentes);
  for (const [clave, valor] of Object.entries(nuevo.config)) await db.guardar('config', { clave, valor });
  await cargarTodo();
}
