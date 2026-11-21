// Exportar a CSV (Excel) y respaldo completo en .json. Funciones puras.
import { MEDIOS } from './formato.js';
import { usaCuotas, repartir } from './cuotas.js';

export const VERSION_RESPALDO = 1;

// ---------- CSV ----------
// Excel en Chile usa ";" para separar columnas y necesita la marca BOM para leer bien las tildes.
const SEP = ';';
const celda = (v) => {
  const t = String(v ?? '');
  return /[";\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

export function aCSV(gastos, categorias) {
  const nombreCat = new Map(categorias.map((c) => [c.id, c.nombre]));
  const encabezado = ['Fecha', 'Hora', 'Monto', 'Categoría', 'Comercio', 'Qué fue', 'Medio de pago', 'Cuotas', 'Monto cuota', 'Tipo', 'Valió la pena', 'Origen'];
  const filas = [...gastos]
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map((g) => [
      g.fecha.slice(0, 10),
      g.fecha.slice(11, 16),
      g.monto,
      nombreCat.get(g.categoriaId) || '',
      g.comercio || '',
      g.queFue || '',
      MEDIOS[g.medio] || g.medio || '',
      usaCuotas(g) ? g.cuotas : 1,
      usaCuotas(g) ? repartir(g.monto, g.cuotas)[1] : g.monto,
      g.tipo === 'gusto' ? 'Gusto' : g.tipo === 'necesario' ? 'Necesario' : '',
      g.valioLaPena === true ? 'Sí' : g.valioLaPena === false ? 'No' : '',
      g.origen === 'applepay' ? 'Apple Pay' : 'Manual',
    ]);
  return '﻿' + [encabezado, ...filas].map((f) => f.map(celda).join(SEP)).join('\r\n') + '\r\n';
}

// ---------- Respaldo .json ----------
// La config que depende del dispositivo (avisos ya vistos) no se respalda.
const CONFIG_LOCAL = new Set(['ejemploOfrecido', 'resumenVisto', 'revisionSemanal', 'ultimoRespaldo']);

export function crearRespaldo({ gastos, categorias, reglas, recurrentes, config }, ahora = new Date()) {
  return {
    app: 'mis-lucas',
    version: VERSION_RESPALDO,
    creado: ahora.toISOString(),
    gastos,
    categorias,
    reglas: [...reglas.values()],
    recurrentes: [...recurrentes.values()],
    config: Object.fromEntries(Object.entries(config).filter(([k]) => !CONFIG_LOCAL.has(k))),
  };
}

/** Revisa que el archivo sea un respaldo válido y arma un resumen para confirmar. */
export function validarRespaldo(datos) {
  if (!datos || typeof datos !== 'object' || datos.app !== 'mis-lucas') {
    return { ok: false, error: 'Este archivo no es un respaldo de Mis Lucas.' };
  }
  if (datos.version > VERSION_RESPALDO) {
    return { ok: false, error: 'El respaldo es de una versión más nueva de la app. Actualiza la app primero.' };
  }
  const gastos = Array.isArray(datos.gastos) ? datos.gastos : null;
  const categorias = Array.isArray(datos.categorias) ? datos.categorias : null;
  if (!gastos || !categorias) return { ok: false, error: 'Al respaldo le faltan gastos o categorías.' };
  const malos = gastos.filter((g) => !g || typeof g.id !== 'string' || typeof g.fecha !== 'string' || !Number.isFinite(g.monto));
  if (malos.length) return { ok: false, error: `Hay ${malos.length} gastos dañados en el archivo.` };
  const fechas = gastos.map((g) => g.fecha).sort();
  return {
    ok: true,
    resumen: {
      creado: datos.creado || null,
      gastos: gastos.length,
      ejemplo: gastos.filter((g) => g.esEjemplo).length,
      categorias: categorias.length,
      reglas: Array.isArray(datos.reglas) ? datos.reglas.length : 0,
      suscripciones: Array.isArray(datos.recurrentes) ? datos.recurrentes.filter((r) => r.estado === 'suscripcion').length : 0,
      desde: fechas[0] || null,
      hasta: fechas[fechas.length - 1] || null,
      total: gastos.reduce((s, g) => s + g.monto, 0),
    },
  };
}

/**
 * Combina un respaldo con lo que ya hay. modo 'reemplazar' deja exactamente el respaldo;
 * 'combinar' agrega lo que falte (por id) y no toca lo que ya existe.
 */
export function combinar(actual, respaldo, modo) {
  if (modo === 'reemplazar') {
    return {
      gastos: respaldo.gastos,
      categorias: respaldo.categorias,
      reglas: respaldo.reglas || [],
      recurrentes: respaldo.recurrentes || [],
      config: { ...actual.config, ...(respaldo.config || {}) },
    };
  }
  const agregar = (lista, extra, clave) => {
    const ids = new Set(lista.map((x) => x[clave]));
    return [...lista, ...(extra || []).filter((x) => !ids.has(x[clave]))];
  };
  return {
    gastos: agregar(actual.gastos, respaldo.gastos, 'id'),
    categorias: agregar(actual.categorias, respaldo.categorias, 'id'),
    reglas: agregar(actual.reglas, respaldo.reglas, 'comercioNorm'),
    recurrentes: agregar(actual.recurrentes, respaldo.recurrentes, 'comercioNorm'),
    config: { ...(respaldo.config || {}), ...actual.config },
  };
}

/** Días desde el último respaldo (o desde tu primer gasto real si nunca respaldaste). null = nada que respaldar. */
export function diasSinRespaldo(gastos, ultimoRespaldo, ahora = new Date()) {
  const reales = gastos.filter((g) => !g.esEjemplo);
  if (!reales.length) return null;
  const desde = ultimoRespaldo ? new Date(ultimoRespaldo) : new Date(reales.map((g) => g.creado || g.fecha).sort()[0]);
  return Math.floor((ahora - desde) / 86400000);
}

export const nombreArchivo = (tipo, ahora = new Date()) => {
  const p = (n) => String(n).padStart(2, '0');
  const f = `${ahora.getFullYear()}-${p(ahora.getMonth() + 1)}-${p(ahora.getDate())}`;
  return tipo === 'csv' ? `mis-lucas-gastos-${f}.csv` : `mis-lucas-respaldo-${f}.json`;
};
