// Formatos para Chile: pesos sin decimales ($12.990) y fechas en español.
// Las fechas se guardan como texto local "AAAA-MM-DDTHH:mm" (sin zona horaria),
// así un gasto del 31 a las 23:50 nunca "salta" al mes siguiente.

export const MEDIOS = { debito: 'Débito', credito: 'Crédito', efectivo: 'Efectivo', transferencia: 'Transferencia' };
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

const pad = (n) => String(n).padStart(2, '0');
export const capitalizar = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/** 12990 → "$12.990" */
export function clp(n) {
  const v = Math.round(Number(n) || 0);
  const s = Math.abs(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (v < 0 ? '-$' : '$') + s;
}

/** Convierte "$12.990", "CLP 12.990", "12.990,00" o "12990" en 12990. */
export function parseMonto(txt) {
  if (typeof txt === 'number') return Math.abs(Math.round(txt));
  let s = String(txt ?? '').replace(/[^\d.,]/g, '');
  s = s.replace(/[.,]\d{1,2}$/, ''); // quita centavos si vienen (",00" o ".5")
  const n = Number(s.replace(/[.,]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

/** Quita tildes, mayúsculas y espacios extra: "JUMBO  Las Condes" → "jumbo las condes" */
export function normalizar(t) {
  return String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

// ---------- Fechas ----------
export function fechaLocalISO(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export function aFecha(iso) {
  const [f, t = '00:00'] = iso.split('T');
  const [y, m, d] = f.split('-').map(Number);
  const [hh, mm] = t.split(':').map(Number);
  return new Date(y, m - 1, d, hh || 0, mm || 0);
}
export const mesDe = (iso) => iso.slice(0, 7);
export const hora = (iso) => iso.slice(11, 16);

export function diasDelMes(mes) {
  const [y, m] = mes.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}
/** "2026-11" + 2 → "2027-01" */
export function sumarMesesClave(mes, k) {
  const [y, m] = mes.split('-').map(Number);
  const t = y * 12 + (m - 1) + k;
  return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}`;
}
export const mesAnterior = (mes) => sumarMesesClave(mes, -1);
/** Suma meses a una fecha; si el día no existe (31 de febrero) usa el último día del mes. */
export function sumarMeses(iso, k) {
  const mes = sumarMesesClave(iso.slice(0, 7), k);
  const dia = Math.min(Number(iso.slice(8, 10)), diasDelMes(mes));
  return `${mes}-${pad(dia)}${iso.slice(10)}`;
}

export function nombreMes(mes, conAnio = true) {
  const [y, m] = mes.split('-').map(Number);
  return MESES[m - 1] + (conAnio ? ' ' + y : '');
}

export function etiquetaDia(iso, hoyIso = fechaLocalISO()) {
  const dia = iso.slice(0, 10);
  if (dia === hoyIso.slice(0, 10)) return 'Hoy';
  const h = aFecha(hoyIso);
  const ayer = fechaLocalISO(new Date(h.getFullYear(), h.getMonth(), h.getDate() - 1)).slice(0, 10);
  if (dia === ayer) return 'Ayer';
  const d = aFecha(iso);
  return `${capitalizar(DIAS[d.getDay()])} ${d.getDate()} de ${MESES[d.getMonth()]}`;
}
export function etiquetaFechaHora(iso) {
  return `${etiquetaDia(iso)}, ${hora(iso)}`;
}
