import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gustosPorEvaluar, balanceGustos, horasDeTrabajo, textoHoras, buscarGastos } from '../js/ideas.js';

const g = (fecha, monto, extra = {}) => ({ id: fecha + monto, fecha, monto, categoriaId: 'otros', comercio: '', queFue: '', tipo: null, valioLaPena: null, ...extra });

test('¿valió la pena?: pregunta los gustos desde el día siguiente', () => {
  const gastos = [
    g('2026-11-21T10:00', 5000, { tipo: 'gusto' }), // hoy: todavía no
    g('2026-11-20T21:00', 15990, { tipo: 'gusto' }), // ayer: sí
    g('2026-11-19T21:00', 9000, { tipo: 'gusto', valioLaPena: true }), // ya respondido
    g('2026-11-18T21:00', 7000, { tipo: 'necesario' }), // no es gusto
    g('2026-11-01T21:00', 3000, { tipo: 'gusto' }), // hace más de 14 días
    g('2026-11-15T21:00', 4000, { tipo: 'gusto', porRevisar: true }),
  ];
  assert.deepEqual(gustosPorEvaluar(gastos, '2026-11-21T12:00').map((x) => x.monto), [15990]);
});

test('balance de gustos del mes', () => {
  const gastos = [
    g('2026-11-02T10:00', 20000, { tipo: 'gusto', valioLaPena: false }),
    g('2026-11-03T10:00', 5000, { tipo: 'gusto', valioLaPena: false }),
    g('2026-11-04T10:00', 9000, { tipo: 'gusto', valioLaPena: true }),
    g('2026-11-05T10:00', 1000, { tipo: 'gusto' }),
    g('2026-10-05T10:00', 1000, { tipo: 'gusto', valioLaPena: false }),
  ];
  const b = balanceGustos(gastos, '2026-11');
  assert.equal(b.totalNo, 25000);
  assert.equal(b.no[0].monto, 20000);
  assert.equal(b.totalSi, 9000);
  assert.equal(b.sinResponder.length, 1);
});

test('precio en horas de trabajo', () => {
  // $900.000 al mes trabajando 180 horas = $5.000 la hora
  assert.equal(horasDeTrabajo(10000, 900000, 180), 2);
  assert.equal(horasDeTrabajo(10000, null, 180), null);
  assert.equal(textoHoras(2), '2 horas');
  assert.equal(textoHoras(1), '1 hora');
  assert.equal(textoHoras(2.26), '2,3 horas');
  assert.equal(textoHoras(0.4), '24 min');
  assert.equal(textoHoras(0.001), '1 min');
  assert.equal(textoHoras(37.6), '38 horas');
  assert.equal(textoHoras(null), '');
});

test('buscador: palabras en qué fue, comercio o categoría, sin importar tildes', () => {
  const gastos = [
    g('2026-10-14T10:00', 479990, { queFue: 'Notebook', comercio: 'PC Factory', categoriaId: 'educacion' }),
    g('2026-11-04T10:00', 69990, { queFue: 'Zapatillas', comercio: 'Paris' }),
    g('2026-09-01T10:00', 12990, { queFue: 'Polerón', comercio: 'Falabella' }),
    g('2026-11-10T10:00', 12990, { queFue: 'Juego', comercio: 'Steam' }),
  ];
  const nombre = (id) => ({ educacion: 'Educación' }[id] || '');
  assert.deepEqual(buscarGastos(gastos, 'zapat').map((x) => x.queFue), ['Zapatillas']);
  assert.deepEqual(buscarGastos(gastos, 'poleron').map((x) => x.queFue), ['Polerón']);
  assert.deepEqual(buscarGastos(gastos, 'pc factory').map((x) => x.queFue), ['Notebook']);
  assert.deepEqual(buscarGastos(gastos, 'educacion', nombre).map((x) => x.queFue), ['Notebook']);
  assert.deepEqual(buscarGastos(gastos, '12.990').map((x) => x.queFue), ['Juego', 'Polerón']); // más reciente primero
  assert.deepEqual(buscarGastos(gastos, 'z'), []);
});
