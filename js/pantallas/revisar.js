// Bandeja "Por revisar": gastos que llegaron incompletos y gastos sin "¿qué fue?".
import { estado, categoria, pendientes } from '../datos.js';
import { fechaLocalISO, sumarMesesClave, etiquetaDia, etiquetaFechaHora } from '../formato.js';
import { filaGasto, botonPegar } from '../ui.js';

export { pendientes };

export function sinQueFue() {
  const desde = sumarMesesClave(fechaLocalISO().slice(0, 7), -1); // este mes y el anterior
  return estado.gastos
    .filter((g) => !g.porRevisar && !g.queFue && g.fecha.slice(0, 7) >= desde)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}

export function render(cont) {
  const porRevisar = pendientes();
  const sinTexto = sinQueFue();
  const lista = (gs) => `<div class="lista">${gs.map((g) => filaGasto(g, categoria(g.categoriaId), { sub: etiquetaDia(g.fecha) })).join('')}</div>`;
  const listaApplePay = `<div class="lista">${porRevisar.map((g) => filaGasto(g, categoria(g.categoriaId), {
    sub: [etiquetaFechaHora(g.fecha), g.tarjeta].filter(Boolean).join(' · '),
    nota: g.categoriaId ? 'falta confirmar' : 'falta categoría',
  })).join('')}</div>`;

  cont.innerHTML = `
    <section class="pagina">
      <h1>Por revisar</h1>
      ${porRevisar.length ? `<div class="grupo"><h3><span>📲 Llegaron por Apple Pay</span><span>${porRevisar.length}</span></h3>${listaApplePay}</div>` : ''}
      ${sinTexto.length ? `<div class="grupo"><h3><span>Sin “¿qué fue?”</span><span>${sinTexto.length}</span></h3>${lista(sinTexto)}</div>` : ''}
      ${!porRevisar.length && !sinTexto.length ? '<p class="vacio-msg">🎉 Todo al día.<br>No hay nada por revisar.</p>' : ''}
      <div class="pila">
        ${botonPegar()}
        <a class="boton ancho" href="#guia">📖 Cómo configurar Apple Pay</a>
      </div>
    </section>`;
}
