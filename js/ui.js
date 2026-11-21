// Piezas de interfaz compartidas.
import { clp, hora, MEDIOS } from './formato.js';
import { hayEjemplo, estado } from './datos.js';
import { horasDeTrabajo, textoHoras } from './ideas.js';

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

let temporizador;
export function toast(mensaje, { accion, alAccion } = {}) {
  const el = document.getElementById('toast');
  el.innerHTML = `<span>${esc(mensaje)}</span>${accion ? `<button type="button">${esc(accion)}</button>` : ''}`;
  el.classList.add('visible');
  if (accion) el.querySelector('button').onclick = () => { el.classList.remove('visible'); alAccion(); };
  clearTimeout(temporizador);
  temporizador = setTimeout(() => el.classList.remove('visible'), accion ? 5000 : 2500);
}

export function sacudir(el) {
  el.classList.remove('sacudir');
  void el.offsetWidth; // reinicia la animación
  el.classList.add('sacudir');
  navigator.vibrate?.(30);
}

/** Fila de un gasto. opciones: { monto, nota } para mostrar, por ejemplo, una cuota. */
export function filaGasto(g, cat, opciones = {}) {
  const titulo = g.queFue || g.comercio || cat?.nombre || 'Gasto';
  const sub = [g.queFue && g.comercio ? g.comercio : null, MEDIOS[g.medio], opciones.sub ?? hora(g.fecha)].filter(Boolean).join(' · ');
  const tags = [
    g.porRevisar ? '<span class="tag">por revisar</span>' : '',
    g.tipo === 'gusto' ? `<span class="tag">gusto${g.valioLaPena === true ? ' 👍' : g.valioLaPena === false ? ' 👎' : ''}</span>` : '',
  ].join('');
  const horas = horasTxt(opciones.monto ?? g.monto);
  const textoNota = [opciones.nota, horas && `⏱ ${horas}`].filter(Boolean).join(' · ');
  const nota = textoNota ? `<span class="fila-nota">${esc(textoNota)}</span>` : '';
  return `<a class="fila" href="#editar/${encodeURIComponent(g.id)}">
    <span class="ico" style="--c:${esc(cat?.color || '#aaa')}">${esc(cat?.icono || '❔')}</span>
    <span class="fila-txt"><span class="fila-tit">${esc(titulo)}${tags}</span><span class="fila-sub">${esc(sub)}</span></span>
    <span class="fila-der"><span class="fila-monto">${clp(opciones.monto ?? g.monto)}</span>${nota}</span>
  </a>`;
}

export function avisoEjemplo() {
  if (!hayEjemplo()) return '';
  return `<div class="aviso"><span>🧪</span><p>Estás viendo <b>datos de ejemplo</b>.</p><button type="button" data-accion="borrar-ejemplo">Borrarlos</button></div>`;
}

/** Botón del plan B: el Atajo copia el link y aquí se pega. */
export function botonPegar(clase = 'boton ancho') {
  return `<button type="button" class="${clase}" data-accion="pegar">📋 Pegar gasto de Apple Pay</button>`;
}

/** "2,3 horas" de trabajo para un monto, si configuraste sueldo y horas (si no, ''). */
export function horasTxt(monto) {
  const c = estado.config;
  if (c.mostrarHoras === false) return '';
  return textoHoras(horasDeTrabajo(monto, c.sueldo, c.horasMes || HORAS_MES_DEFECTO));
}
export const HORAS_MES_DEFECTO = 180;
