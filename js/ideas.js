// Ideas propias: "¿Valió la pena?", precio en horas de trabajo y buscador.
// Funciones puras para poder testearlas.
import { normalizar, parseMonto } from './formato.js';

// ---------- ¿Valió la pena? ----------
/**
 * Gustos que conviene preguntar: marcados como gusto, sin respuesta,
 * de ayer hacia atrás (máximo `dias` días). El más reciente primero.
 */
export function gustosPorEvaluar(gastos, hoy, dias = 14) {
  const hoyDia = hoy.slice(0, 10);
  const [y, m, d] = hoyDia.split('-').map(Number);
  const limite = new Date(y, m - 1, d - dias);
  const desde = `${limite.getFullYear()}-${String(limite.getMonth() + 1).padStart(2, '0')}-${String(limite.getDate()).padStart(2, '0')}`;
  return gastos
    .filter((g) => g.tipo === 'gusto' && (g.valioLaPena === null || g.valioLaPena === undefined) && !g.porRevisar)
    .filter((g) => g.fecha.slice(0, 10) < hoyDia && g.fecha.slice(0, 10) >= desde)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}

/** Gustos evaluados en el mes: los que no valieron la pena (👎) y los que sí (👍). */
export function balanceGustos(gastos, mes) {
  const delMes = gastos.filter((g) => g.tipo === 'gusto' && g.fecha.startsWith(mes));
  const no = delMes.filter((g) => g.valioLaPena === false).sort((a, b) => b.monto - a.monto);
  const si = delMes.filter((g) => g.valioLaPena === true);
  const sinResponder = delMes.filter((g) => g.valioLaPena !== true && g.valioLaPena !== false);
  const suma = (l) => l.reduce((s, g) => s + g.monto, 0);
  return { no, si, sinResponder, totalNo: suma(no), totalSi: suma(si) };
}

// ---------- Precio en horas de trabajo ----------
/** Cuántas horas de trabajo cuesta un monto. null si falta el sueldo o las horas. */
export function horasDeTrabajo(monto, sueldo, horasMes) {
  if (!sueldo || !horasMes || sueldo <= 0 || horasMes <= 0) return null;
  return monto / (sueldo / horasMes);
}

/** 0.4 → "24 min", 2.25 → "2,3 horas", 1 → "1 hora", 37.6 → "38 horas" */
export function textoHoras(horas) {
  if (horas === null || horas === undefined || !Number.isFinite(horas)) return '';
  if (horas < 1) return `${Math.max(1, Math.round(horas * 60))} min`;
  const redondeado = horas < 10 ? Math.round(horas * 10) / 10 : Math.round(horas);
  const txt = String(redondeado).replace('.', ',');
  return `${txt} ${redondeado === 1 ? 'hora' : 'horas'}`;
}

// ---------- Buscador ----------
/**
 * Busca en "¿qué fue?", comercio y categoría. Todas las palabras deben aparecer.
 * Si escribes un número (12990 o 12.990) también busca ese monto exacto.
 */
export function buscarGastos(gastos, texto, nombreCategoria = () => '') {
  const t = normalizar(texto);
  if (t.length < 2) return [];
  const palabras = t.split(' ').filter(Boolean);
  const comoMonto = /^\$?[\d.]+$/.test(texto.trim()) ? parseMonto(texto) : 0;
  return gastos
    .filter((g) => {
      if (comoMonto && g.monto === comoMonto) return true;
      const pajar = normalizar(`${g.queFue || ''} ${g.comercio || ''} ${nombreCategoria(g.categoriaId)}`);
      return palabras.every((p) => pajar.includes(p));
    })
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}
