// Captura desde Apple Pay (Atajos de iPhone).
// El link usa el fragmento (#), que el navegador NUNCA envía al servidor:
//   https://<usuario>.github.io/mis-lucas/#nuevo?monto=12990&comercio=JUMBO&tarjeta=Debito
import { parseMonto, normalizar } from './formato.js';

/** Lee monto, comercio y tarjeta de los parámetros del link. Devuelve null si no hay monto. */
export function leerCaptura(params) {
  const monto = parseMonto(params.get('monto') || params.get('importe') || '');
  if (!monto) return null;
  return {
    monto,
    comercio: limpiarComercio(params.get('comercio') || params.get('comerciante') || ''),
    tarjeta: (params.get('tarjeta') || '').trim().slice(0, 60),
  };
}

/** Busca un link de captura dentro de cualquier texto (por ejemplo, lo que hay en el portapapeles). */
export function capturaDesdeTexto(texto) {
  const t = String(texto || '').trim();
  const m = t.match(/nuevo\?([^\s#]+)/) || t.match(/[?#&]?(monto=[^\s#]+)/);
  if (!m) return null;
  return leerCaptura(new URLSearchParams(m[1]));
}

/** "JUMBO   LAS CONDES" → "Jumbo Las Condes". Si ya viene con mayúsculas y minúsculas, lo respeta. */
export function limpiarComercio(txt) {
  const t = String(txt || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (t.length > 3 && t === t.toUpperCase() && /[A-ZÁÉÍÓÚÑ]/.test(t)) {
    return t.toLowerCase().replace(/(^|[\s\-/.])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
  }
  return t;
}

/**
 * Busca la regla aprendida para un comercio.
 * 1) igual exacto; 2) la regla más larga que sea el comienzo del nombre
 *    ("jumbo" sirve para "jumbo las condes"); 3) el nombre es el comienzo de una regla.
 */
export function mejorRegla(reglas, comercio) {
  const t = normalizar(comercio);
  if (!t) return null;
  const lista = [...reglas];
  const exacta = lista.find((r) => r.comercioNorm === t);
  if (exacta) return exacta;
  const prefijos = lista
    .filter((r) => r.comercioNorm.length >= 3 && (t.startsWith(r.comercioNorm + ' ') || t.startsWith(r.comercioNorm + '*')))
    .sort((a, b) => b.comercioNorm.length - a.comercioNorm.length || b.usos - a.usos);
  if (prefijos[0]) return prefijos[0];
  const contiene = lista.filter((r) => t.length >= 4 && r.comercioNorm.startsWith(t + ' ')).sort((a, b) => b.usos - a.usos);
  return contiene[0] || null;
}

/**
 * Adivina el medio de pago a partir del nombre de la tarjeta en Wallet.
 * mapa: lo que la app aprendió ({ "visa banco x": "credito" }).
 */
export function medioDesdeTarjeta(tarjeta, mapa = {}, porDefecto = 'credito') {
  const t = normalizar(tarjeta);
  if (!t) return porDefecto;
  if (mapa[t]) return mapa[t];
  if (/\bdeb|debito|cuenta ?rut|cuenta vista|prepago/.test(t)) return 'debito';
  if (/\bcred|credito/.test(t)) return 'credito';
  return porDefecto;
}

/** ¿Este pendiente ya existe? (mismo monto y comercio, creado hace menos de 10 minutos) */
export function esDuplicado(gastos, captura, ahoraMs = Date.now()) {
  const c = normalizar(captura.comercio);
  return gastos.find((g) => g.origen === 'applepay' && g.monto === captura.monto
    && normalizar(g.comercio) === c && Math.abs(ahoraMs - new Date(g.creadoMs || 0).getTime()) < 10 * 60 * 1000) || null;
}
