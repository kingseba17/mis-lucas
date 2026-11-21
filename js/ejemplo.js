// Dos meses de gastos inventados (mes pasado completo + este mes hasta hoy).
// Siempre salen iguales: usa un generador "aleatorio" con semilla fija.
import { fechaLocalISO, sumarMesesClave, diasDelMes } from './formato.js';

function generador(semilla) {
  return () => {
    semilla = (semilla + 0x6d2b79f5) | 0;
    let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generarEjemplo(ahora = new Date()) {
  const r = generador(20261121);
  const elegir = (lista) => lista[Math.floor(r() * lista.length)];
  const entre = (a, b, paso = 10) => Math.round((a + r() * (b - a)) / paso) * paso;
  const precio = (a, b) => entre(a, b, 1000) - 10; // $12.990, $29.990…
  const hoy = fechaLocalISO(ahora);
  const actual = hoy.slice(0, 7);
  const lista = [];

  const pad = (n) => String(n).padStart(2, '0');
  function agregar(mes, dia, h, datos) {
    const fecha = `${mes}-${pad(dia)}T${pad(h)}:${pad(Math.floor(r() * 60))}`;
    if (fecha > hoy) return;
    lista.push({ medio: 'debito', cuotas: 1, tipo: 'necesario', comercio: '', queFue: '', origen: 'manual', esEjemplo: true, ...datos, fecha });
  }

  for (const mes of [sumarMesesClave(actual, -1), actual]) {
    const esAnterior = mes !== actual;
    const dias = diasDelMes(mes);
    const [y, m] = mes.split('-').map(Number);

    // ---------- Fijos del mes ----------
    agregar(mes, 3, 8, { monto: 21990, categoriaId: 'salud', comercio: 'Smart Fit', queFue: 'Plan gimnasio', medio: 'credito' });
    agregar(mes, 5, 6, { monto: 9490, categoriaId: 'suscripciones', comercio: 'Netflix', queFue: 'Netflix', medio: 'credito', tipo: 'gusto' });
    agregar(mes, 12, 6, { monto: 6990, categoriaId: 'suscripciones', comercio: 'Spotify', queFue: 'Spotify', medio: 'credito', tipo: 'gusto' });
    agregar(mes, 8, 19, { monto: entre(26000, 36000), categoriaId: 'hogar', comercio: 'Enel', queFue: 'Cuenta de la luz', medio: 'transferencia' });
    agregar(mes, 10, 19, { monto: entre(11000, 16000), categoriaId: 'hogar', comercio: 'Aguas Andinas', queFue: 'Cuenta del agua', medio: 'transferencia' });
    agregar(mes, 15, 9, { monto: 22990, categoriaId: 'hogar', comercio: 'Movistar', queFue: 'Internet hogar', medio: 'credito' });
    agregar(mes, 20, 9, { monto: 16990, categoriaId: 'hogar', comercio: 'Entel', queFue: 'Plan celular', medio: 'credito' });
    agregar(mes, 9, 18, { monto: 32990, categoriaId: 'mascota', comercio: 'Super Zoo', queFue: 'Alimento del perro' });
    agregar(mes, 14, 17, { monto: 12000, categoriaId: 'ropa', comercio: 'Peluquería', queFue: 'Corte de pelo', medio: 'efectivo' });
    agregar(mes, 16, 20, { monto: 13600, categoriaId: 'entretenimiento', comercio: 'Cinemark', queFue: 'Cine (2 entradas)', tipo: 'gusto' });

    // ---------- Compras puntuales ----------
    if (esAnterior) {
      agregar(mes, 14, 13, { monto: 479990, categoriaId: 'educacion', comercio: 'PC Factory', queFue: 'Notebook', medio: 'credito', cuotas: 6 });
      agregar(mes, 22, 18, { monto: 29990, categoriaId: 'ropa', comercio: 'Falabella', queFue: 'Polerón', medio: 'credito', cuotas: 3, tipo: 'gusto' });
      agregar(mes, 26, 12, { monto: 39990, categoriaId: 'regalos', comercio: 'Ripley', queFue: 'Regalo cumpleaños mamá', medio: 'credito' });
      agregar(mes, 11, 21, { monto: 18900, categoriaId: 'educacion', comercio: 'Buscalibre', queFue: 'Libro', medio: 'credito', tipo: 'gusto' });
      agregar(mes, 25, 23, { monto: 18500, categoriaId: 'entretenimiento', comercio: 'Bar', queFue: 'Cervezas con amigos', tipo: 'gusto' });
    } else {
      agregar(mes, 4, 19, { monto: 69990, categoriaId: 'ropa', comercio: 'Paris', queFue: 'Zapatillas', medio: 'credito', cuotas: 3, tipo: 'gusto' });
      agregar(mes, 7, 22, { monto: 9990, categoriaId: 'educacion', comercio: 'Udemy', queFue: 'Curso de Excel', medio: 'credito' });
      agregar(mes, 10, 23, { monto: 12500, categoriaId: 'entretenimiento', comercio: 'Steam', queFue: 'Juego', medio: 'credito', tipo: 'gusto' });
      agregar(mes, 15, 16, { monto: 21000, categoriaId: 'regalos', comercio: 'Pastelería', queFue: 'Torta cumpleaños', tipo: 'gusto' });
      agregar(mes, 13, 22, { monto: 24000, categoriaId: 'entretenimiento', comercio: 'Bar', queFue: 'Cervezas con amigos', tipo: 'gusto' });
    }

    // ---------- Día a día ----------
    for (let d = 1; d <= dias; d++) {
      const diaSemana = new Date(y, m - 1, d).getDay(); // 0 = domingo
      const habil = diaSemana >= 1 && diaSemana <= 5;

      if (diaSemana === 6) {
        agregar(mes, d, 11, { monto: entre(42000, 92000), categoriaId: 'alimentacion', comercio: elegir(['Jumbo', 'Líder', 'Jumbo']), queFue: 'Compra de la semana', medio: elegir(['debito', 'credito']) });
      }
      if (habil && r() < 0.35) {
        const [comercio, queFue] = elegir([['Unimarc', 'Pan y leche'], ['Santa Isabel', 'Cosas para la once'], ['Líder Express', 'Frutas y verduras'], ['Almacén', 'Pan']]);
        agregar(mes, d, 19, { monto: entre(1800, 9500), categoriaId: 'alimentacion', comercio, queFue });
      }
      if (habil && r() < 0.35) {
        agregar(mes, d, 9, { monto: entre(2900, 4900, 100), categoriaId: 'comida-fuera', comercio: elegir(['Starbucks', 'Juan Valdez', 'Café de la esquina']), queFue: 'Café', tipo: 'gusto' });
      }
      if (habil && r() < 0.3) {
        agregar(mes, d, 13, { monto: entre(4500, 7900, 100), categoriaId: 'comida-fuera', comercio: elegir(['Casino oficina', 'Doggis', 'Sushi al paso']), queFue: 'Almuerzo' });
      }
      if ((diaSemana === 5 || diaSemana === 6) && r() < 0.6) {
        const [comercio, queFue] = elegir([['Rappi', 'Sushi'], ['PedidosYa', 'Pizza'], ['Uber Eats', 'Hamburguesas'], ['Rappi', 'Comida china']]);
        agregar(mes, d, 21, { monto: precio(13000, 25000), categoriaId: 'comida-fuera', comercio, queFue, medio: 'credito', tipo: 'gusto' });
      }
      if (r() < 0.22) {
        agregar(mes, d, elegir([8, 18, 23]), { monto: entre(3200, 9800), categoriaId: 'transporte', comercio: elegir(['Uber', 'Uber', 'DiDi']), queFue: r() < 0.4 ? '' : 'Viaje', medio: 'credito', tipo: elegir(['gusto', 'necesario']) });
      }
      if (d % 10 === 2) {
        agregar(mes, d, 8, { monto: 10000, categoriaId: 'transporte', comercio: 'Metro de Santiago', queFue: 'Carga Bip!' });
      }
      if (d === 6 || d === 19) {
        agregar(mes, d, 18, { monto: entre(32000, 45000), categoriaId: 'transporte', comercio: elegir(['Copec', 'Shell']), queFue: 'Bencina', medio: 'credito' });
      }
      if (r() < 0.07) {
        const [comercio, queFue] = elegir([['Cruz Verde', 'Remedios'], ['Salcobrand', 'Vitaminas'], ['Farmacias Ahumada', 'Paracetamol']]);
        agregar(mes, d, 17, { monto: entre(3500, 24000), categoriaId: 'salud', comercio, queFue });
      }
      if (r() < 0.1) {
        agregar(mes, d, 16, { monto: entre(800, 2500, 100), categoriaId: 'comida-fuera', comercio: 'Kiosco', queFue: r() < 0.5 ? '' : 'Bebida', medio: 'efectivo', tipo: 'gusto' });
      }
    }
  }
  return lista;
}
