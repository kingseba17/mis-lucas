// Gráficos en SVG hecho a mano: livianos, sin librerías y funcionan sin internet.
// Reglas: barras delgadas con punta redondeada, 2px de separación, texto siempre
// en colores de texto (nunca en el color de la serie) y leyenda con montos.
import { clp, nombreMes } from './formato.js';
import { esc } from './ui.js';

const pct = (v, total) => (total > 0 ? Math.round((v / total) * 100) : 0);

/** Monto corto para ejes y etiquetas: $1,2M · $850 mil · $9.990 */
export function clpCorto(n) {
  if (n >= 1e6) return '$' + (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace('.', ',') + 'M';
  if (n >= 1e4) return '$' + Math.round(n / 1000) + ' mil';
  return clp(n);
}

const mesCorto = (mes) => nombreMes(mes, false).slice(0, 3);

// ---------- Donut ----------
/**
 * items: [{ etiqueta, valor, color, href, icono }]
 * Devuelve el SVG + la leyenda (que también funciona como tabla).
 */
export function dona(items, { centro = '', subcentro = '' } = {}) {
  const total = items.reduce((s, x) => s + x.valor, 0);
  const r = 70;
  const grosor = 22;
  const C = 2 * Math.PI * r;
  const separacion = items.length > 1 ? 3 : 0; // espacio entre segmentos (en el largo del arco)
  let acumulado = 0;
  const arcos = items.map((x) => {
    const largo = (x.valor / total) * C;
    const visible = Math.max(largo - separacion, 1.5);
    const arco = `<a href="${esc(x.href || '#')}" data-tip="${esc(`${x.etiqueta}: ${clp(x.valor)} (${pct(x.valor, total)}%)`)}">
      <circle cx="90" cy="90" r="${r}" fill="none" stroke="${esc(x.color)}" stroke-width="${grosor}"
        stroke-dasharray="${visible.toFixed(2)} ${(C - visible).toFixed(2)}" stroke-dashoffset="${(-acumulado).toFixed(2)}"
        transform="rotate(-90 90 90)"/>
    </a>`;
    acumulado += largo;
    return arco;
  }).join('');

  const leyenda = items.map((x) => `
    <a class="ley-fila" href="${esc(x.href || '#')}">
      <span class="ley-punto" style="background:${esc(x.color)}"></span>
      <span class="ley-nombre">${x.icono ? esc(x.icono) + ' ' : ''}${esc(x.etiqueta)}</span>
      <span class="ley-pct">${pct(x.valor, total)}%</span>
      <b class="num">${clp(x.valor)}</b>
    </a>`).join('');

  return `<div class="dona">
    <svg viewBox="0 0 180 180" role="img" aria-label="Gasto por categoría">
      ${total ? arcos : `<circle cx="90" cy="90" r="${r}" fill="none" stroke="var(--superficie-2)" stroke-width="${grosor}"/>`}
      <text x="90" y="88" text-anchor="middle" class="dona-centro">${esc(centro)}</text>
      <text x="90" y="108" text-anchor="middle" class="dona-sub">${esc(subcentro)}</text>
    </svg>
    <div class="leyenda">${leyenda}</div>
  </div>`;
}

// ---------- Columnas ----------
/**
 * serie: [{ mes, total }]. destacar: mes que va en color de acento.
 * etiquetar: meses que muestran su monto sobre la columna (pocos, a propósito).
 */
export function columnas(serie, { destacar, etiquetar = [], href = (m) => `#movimientos?mes=${m}`, titulo = 'Gasto por mes' } = {}) {
  const W = 340;
  const H = 170;
  const arriba = 24;
  const abajo = 22;
  const alto = H - arriba - abajo;
  const max = Math.max(...serie.map((x) => x.total), 1);
  const slot = W / serie.length;
  const ancho = Math.min(24, slot * 0.62);
  const base = H - abajo;

  const cols = serie.map((x, i) => {
    const cx = slot * i + slot / 2;
    const h = x.total > 0 ? Math.max((x.total / max) * alto, 3) : 0;
    const y = base - h;
    const rad = Math.min(4, h);
    const x0 = cx - ancho / 2;
    const forma = h > 0
      ? `<path d="M${x0},${base} V${y + rad} Q${x0},${y} ${x0 + rad},${y} H${x0 + ancho - rad} Q${x0 + ancho},${y} ${x0 + ancho},${y + rad} V${base} Z"
          class="${x.mes === destacar ? 'col-acento' : 'col-suave'}"/>`
      : '';
    const etiqueta = etiquetar.includes(x.mes) && x.total > 0
      ? `<text x="${cx}" y="${y - 6}" text-anchor="middle" class="col-valor">${esc(clpCorto(x.total))}</text>` : '';
    return `<a href="${esc(href(x.mes))}" data-tip="${esc(`${nombreMes(x.mes)}: ${clp(x.total)}`)}">
      <rect x="${slot * i}" y="0" width="${slot}" height="${H}" fill="transparent"/>
      ${forma}${etiqueta}
      <text x="${cx}" y="${H - 6}" text-anchor="middle" class="col-mes${x.mes === destacar ? ' fuerte' : ''}">${esc(mesCorto(x.mes))}</text>
    </a>`;
  }).join('');

  const tabla = `<details class="tabla-datos"><summary>Ver como tabla</summary>
    <table><tbody>${serie.map((x) => `<tr><td>${esc(nombreMes(x.mes))}</td><td class="num">${clp(x.total)}</td></tr>`).join('')}</tbody></table>
  </details>`;

  return `<svg class="columnas" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(titulo)}">
    <line x1="0" x2="${W}" y1="${base + 0.5}" y2="${base + 0.5}" class="eje"/>
    ${cols}
  </svg>${tabla}`;
}

// ---------- Barra dividida (un total en partes) ----------
/** partes: [{ etiqueta, valor, color }] */
export function barraPartes(partes) {
  const total = partes.reduce((s, x) => s + x.valor, 0);
  const visibles = partes.filter((x) => x.valor > 0);
  return `<div class="partes" role="img" aria-label="${esc(partes.map((x) => `${x.etiqueta} ${pct(x.valor, total)}%`).join(', '))}">
      ${visibles.map((x) => `<span style="flex:${x.valor};background:${esc(x.color)}" data-tip="${esc(`${x.etiqueta}: ${clp(x.valor)} (${pct(x.valor, total)}%)`)}"></span>`).join('')}
    </div>
    <div class="partes-ley">${partes.map((x) => `
      <span><i style="background:${esc(x.color)}"></i>${esc(x.etiqueta)} <b class="num">${pct(x.valor, total)}%</b> <span class="texto-2 num">${clp(x.valor)}</span></span>`).join('')}
    </div>`;
}

// ---------- Ranking con barras horizontales ----------
/** filas: [{ etiqueta, detalle, valor }] */
export function ranking(filas) {
  const max = Math.max(...filas.map((x) => x.valor), 1);
  return `<ol class="ranking">${filas.map((x, i) => `
    <li>
      <span class="rk-pos">${i + 1}</span>
      <span class="rk-info">
        <span class="rk-linea"><span class="rk-nombre">${esc(x.etiqueta)}</span><b class="num">${clp(x.valor)}</b></span>
        <span class="rk-pista"><span style="width:${Math.max(2, (x.valor / max) * 100)}%"></span></span>
        ${x.detalle ? `<span class="rk-det">${esc(x.detalle)}</span>` : ''}
      </span>
    </li>`).join('')}</ol>`;
}

// ---------- Tooltip (en el computador, al pasar el mouse) ----------
let tip;
export function activarTooltips() {
  if (tip) return;
  tip = document.createElement('div');
  tip.className = 'tip';
  tip.setAttribute('role', 'tooltip');
  document.body.appendChild(tip);
  const ocultar = () => { tip.classList.remove('visible'); };
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const el = e.target.closest?.('[data-tip]');
    if (!el) { ocultar(); return; }
    tip.textContent = el.dataset.tip;
    tip.classList.add('visible');
    const r = tip.getBoundingClientRect();
    const x = Math.min(Math.max(8, e.clientX - r.width / 2), window.innerWidth - r.width - 8);
    const y = e.clientY - r.height - 14 < 8 ? e.clientY + 18 : e.clientY - r.height - 14;
    tip.style.transform = `translate(${x}px, ${y}px)`;
  });
  document.addEventListener('pointerleave', ocultar);
  window.addEventListener('scroll', ocultar, { passive: true });
  window.addEventListener('hashchange', ocultar);
}
