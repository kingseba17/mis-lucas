// "¿Valió la pena?": los gustos del mes que respondiste con 👍 o 👎.
import { estado, categoria, actualizarGasto } from '../datos.js';
import { clp, fechaLocalISO, nombreMes, sumarMesesClave, etiquetaDia } from '../formato.js';
import { balanceGustos } from '../ideas.js';
import { esc, filaGasto, horasTxt } from '../ui.js';

export function render(cont, { query }) {
  const actual = fechaLocalISO().slice(0, 7);
  const mes = /^\d{4}-\d{2}$/.test(query.get('mes') || '') ? query.get('mes') : actual;

  function pintar() {
    const b = balanceGustos(estado.gastos, mes);
    const lista = (gs) => `<div class="lista">${gs.map((g) => filaGasto(g, categoria(g.categoriaId), { sub: etiquetaDia(g.fecha) })).join('')}</div>`;
    const horas = horasTxt(b.totalNo);

    cont.innerHTML = `
      <section class="pagina">
        <header class="cab-mes">
          <a class="flecha" href="#valio?mes=${sumarMesesClave(mes, -1)}" aria-label="Mes anterior">‹</a>
          <div class="centro"><h1 style="text-transform:none">¿Valió la pena?</h1><p class="total">${esc(nombreMes(mes))}</p></div>
          ${mes < actual ? `<a class="flecha" href="#valio?mes=${sumarMesesClave(mes, 1)}" aria-label="Mes siguiente">›</a>` : '<span style="width:44px"></span>'}
        </header>

        <div class="datos-grid">
          <div class="dato"><p class="etq">👎 No valieron</p><p class="val">${clp(b.totalNo)}</p><p class="det">${b.no.length} ${b.no.length === 1 ? 'gusto' : 'gustos'}${horas ? ` · ${horas} de trabajo` : ''}</p></div>
          <div class="dato"><p class="etq">👍 Sí valieron</p><p class="val">${clp(b.totalSi)}</p><p class="det">${b.si.length} ${b.si.length === 1 ? 'gusto' : 'gustos'}</p></div>
        </div>

        ${b.no.length ? `<div class="grupo"><h3><span>👎 No valieron la pena</span><span class="num">${clp(b.totalNo)}</span></h3>${lista(b.no)}</div>` : ''}
        ${b.si.length ? `<div class="grupo"><h3><span>👍 Sí valieron</span><span class="num">${clp(b.totalSi)}</span></h3>${lista(b.si)}</div>` : ''}

        ${b.sinResponder.length ? `<div class="grupo"><h3><span>Sin responder</span><span>${b.sinResponder.length}</span></h3>
          <div class="lista">${b.sinResponder.map((g) => `
            <div class="fila">
              <span class="ico" style="--c:${esc(categoria(g.categoriaId)?.color || '#aaa')}">${esc(categoria(g.categoriaId)?.icono || '❔')}</span>
              <span class="fila-txt"><span class="fila-tit">${esc(g.queFue || g.comercio || 'Gusto')}</span><span class="fila-sub">${esc(etiquetaDia(g.fecha))} · ${clp(g.monto)}</span></span>
              <span class="fila-der" style="display:flex;gap:6px"><button type="button" class="chip" data-id="${esc(g.id)}" data-v="true" aria-label="Sí valió la pena">👍</button><button type="button" class="chip" data-id="${esc(g.id)}" data-v="false" aria-label="No valió la pena">👎</button></span>
            </div>`).join('')}</div></div>` : ''}

        ${!b.no.length && !b.si.length && !b.sinResponder.length ? '<p class="vacio-msg">No hay gustos este mes.<br>Marca tus gastos como ✨ Gusto al agregarlos.</p>' : ''}
      </section>`;
  }

  cont.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-v]');
    if (!b) return;
    await actualizarGasto(b.dataset.id, { valioLaPena: b.dataset.v === 'true' });
    pintar();
  });
  pintar();
}
