// Guía paso a paso para crear la automatización de Apple Pay en Atajos.
import { esc, toast } from '../ui.js';

function direccionBase() {
  const enGithub = location.hostname.endsWith('github.io');
  return enGithub ? location.origin + location.pathname : 'https://TU-USUARIO.github.io/mis-lucas/';
}

export function render(cont) {
  const base = direccionBase();
  const v = (t) => `<span class="var">${esc(t)}</span>`;
  const a = (t) => `<span class="accion">${esc(t)}</span>`;

  cont.innerHTML = `
    <section class="pagina guia">
      <a href="#ajustes" class="texto-2">‹ Ajustes</a>
      <h1>Apple Pay → Mis Lucas</h1>
      <p>Al pagar con Apple Pay, el iPhone abre Mis Lucas con el <b>monto</b>, el <b>comercio</b> y la <b>tarjeta</b> listos. Tú solo eliges la categoría y tocas Guardar.</p>
      <p class="nota">🔒 Los datos van después del <code>#</code> del link: el navegador no los envía a ningún servidor, ni a GitHub. Quedan solo en tu iPhone.</p>

      <div class="tarjeta pila">
        <h2>Tu link</h2>
        <p>Este es el comienzo del link que usarás en el paso 10:</p>
        <span class="codigo" id="base">${esc(base)}#nuevo?monto=</span>
        <button type="button" class="boton ancho" id="copiarBase">Copiar</button>
        ${base.includes('TU-USUARIO') ? '<p class="nota">Cuando publiquemos la app en GitHub Pages (Etapa 6), abre esta guía desde el iPhone y aquí aparecerá tu link real.</p>' : ''}
      </div>

      <div class="tarjeta pila">
        <h2>1. Crear la automatización</h2>
        <ol>
          <li>Abre la app <b>Atajos</b> y toca la pestaña <b>Automatización</b> (abajo).</li>
          <li>Toca <b>+</b> (o <b>Nueva automatización</b>) y elige <b>Transacción</b> (el ícono de Wallet).</li>
          <li>En <b>Tarjeta</b>, toca <b>Elegir</b> y marca tus tarjetas. Deja categorías y comerciantes en “Cualquiera” y el disparador en <b>Al tocar</b>.</li>
          <li>Marca <b>Ejecutar inmediatamente</b> (no “tras confirmar”). Toca <b>Siguiente</b>.</li>
          <li>Toca <b>Nuevo atajo en blanco</b>.</li>
        </ol>
      </div>

      <div class="tarjeta pila">
        <h2>2. Dejar el monto como número</h2>
        <p class="nota">Wallet entrega el monto con símbolo, por ejemplo “$12.990”. Hay que dejarlo como 12990.</p>
        <ol start="6">
          <li>Agrega la acción ${a('Reemplazar texto')}. En el texto, elige la variable ${v('Entrada del atajo')}, tócala y elige la propiedad ${v('Importe')} (puede llamarse “Monto”).<br>
            Buscar: <code>[,.]\\d{1,2}$</code> · Reemplazar con: (vacío) · activa <b>Expresión regular</b>.<br>
            <span class="nota">Esto quita centavos si vienen (“12.990,00” → “12.990”).</span></li>
          <li>Agrega otra ${a('Reemplazar texto')} sobre el resultado anterior (${v('Texto reemplazado')}).<br>
            Buscar: <code>[^0-9]</code> · Reemplazar con: (vacío) · <b>Expresión regular</b> activada.<br>
            <span class="nota">Esto quita “$”, puntos y espacios: queda 12990.</span></li>
        </ol>
      </div>

      <div class="tarjeta pila">
        <h2>3. Comercio y tarjeta</h2>
        <ol start="8">
          <li>Agrega ${a('Codificar URL')} con ${v('Entrada del atajo')} → propiedad ${v('Comerciante')}.</li>
          <li>Agrega otra ${a('Codificar URL')} con ${v('Entrada del atajo')} → propiedad ${v('Tarjeta o pase')}.</li>
        </ol>
        <p class="nota">“Codificar URL” cambia espacios y tildes por códigos que un link sí acepta.</p>
      </div>

      <div class="tarjeta pila">
        <h2>4. Armar el link</h2>
        <ol start="10">
          <li>Agrega la acción ${a('Texto')} y escribe (las variables se insertan desde la barra sobre el teclado):
            <span class="codigo">${esc(base)}#nuevo?monto=${v('Texto reemplazado')}&amp;comercio=${v('URL codificada')}&amp;tarjeta=${v('URL codificada')}</span>
            <span class="nota">Hay dos “URL codificada”: para elegir la correcta, mantén presionado donde va la variable → <b>Seleccionar variable</b> → toca el resultado del paso 8 (comercio) y después el del paso 9 (tarjeta).</span></li>
        </ol>
      </div>

      <div class="tarjeta pila">
        <h2>5. El último paso: elige A o B</h2>
        <p><b>A) Abrir directo (lo más rápido).</b></p>
        <ol start="11">
          <li>Agrega ${a('Abrir URL')} con la variable ${v('Texto')}. Toca <b>Listo</b>.</li>
        </ol>
        <p class="nota">Ojo: “Abrir URL” abre <b>Safari</b>. El iPhone guarda los datos de Safari separados de los de la app instalada en la pantalla de inicio. Si al probar el gasto no aparece en tu app instalada, usa Mis Lucas siempre desde Safari (tenla en una pestaña o como favorito) <b>o</b> usa el camino B.</p>
        <p><b>B) Copiar y pegar (si usas la app instalada).</b></p>
        <ol start="11">
          <li>En vez de “Abrir URL”, agrega ${a('Copiar al portapapeles')} con la variable ${v('Texto')}.</li>
          <li>Agrega ${a('Mostrar notificación')} con el texto “💸 Gasto copiado: abre Mis Lucas y toca Pegar”.</li>
          <li>Después de pagar, abre Mis Lucas y toca <b>📋 Pegar</b> (arriba en Agregar, o en Revisar). Cuando el iPhone muestre el globo <b>Pegar</b>, tócalo.</li>
        </ol>
      </div>

      <div class="tarjeta pila">
        <h2>6. Probar</h2>
        <p>Paga algo chico con Apple Pay. Deberías ver el formulario con el monto y el comercio. Elige la categoría y toca <b>Guardar</b>.</p>
        <p>Si no terminas, el gasto queda guardado en <b>Revisar</b> para completarlo después.</p>
        <p>La app aprende: la próxima vez que pagues en el mismo comercio, la categoría ya viene elegida.</p>
        <a class="boton ancho" href="#nuevo?monto=12990&comercio=JUMBO%20LAS%20CONDES&tarjeta=Debito">🧪 Simular un pago de prueba</a>
      </div>

      <div class="tarjeta pila">
        <h2>Si algo falla</h2>
        <ol>
          <li><b>No pasa nada al pagar:</b> abre Ajustes del iPhone → <b>Datos móviles</b> → baja hasta <b>Wallet</b> y actívalo (también <b>Atajos</b>). Wallet necesita internet para avisar el pago. Revisa también que la automatización esté activada y en “Ejecutar inmediatamente”.</li>
          <li><b>Solo funciona con Apple Pay</b> (iPhone o Apple Watch), no con la tarjeta física. A veces tarda unos segundos.</li>
          <li><b>El iPhone pregunta si permitir abrir el link:</b> toca <b>Permitir siempre</b>.</li>
          <li><b>El monto sale raro</b> (por ejemplo 1299000): revisa que en los pasos 6 y 7 esté activada “Expresión regular”.</li>
          <li><b>El comercio llega vacío:</b> algunos bancos no lo envían. El gasto se guarda igual y eliges la categoría a mano.</li>
          <li><b>Se abre Safari y el gasto no está en tu app:</b> es la separación de datos del iPhone. Mira el paso 5.</li>
          <li><b>La tarjeta queda como crédito y era débito:</b> cámbiala una vez al guardar. La app aprende qué es cada tarjeta.</li>
        </ol>
      </div>
    </section>`;

  cont.querySelector('#copiarBase').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(`${base}#nuevo?monto=`);
      toast('Copiado');
    } catch {
      toast('No pude copiar; mantén presionado el texto para copiarlo');
    }
  });
}
