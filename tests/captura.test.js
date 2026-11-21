import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leerCaptura, capturaDesdeTexto, limpiarComercio, mejorRegla, medioDesdeTarjeta, esDuplicado } from '../js/captura.js';

const p = (s) => new URLSearchParams(s);

test('lee el link de Apple Pay', () => {
  assert.deepEqual(leerCaptura(p('monto=12990&comercio=JUMBO&tarjeta=Debito')), { monto: 12990, comercio: 'Jumbo', tarjeta: 'Debito' });
  assert.equal(leerCaptura(p('monto=%2412.990&comercio=x')).monto, 12990); // "$12.990" codificado
  assert.equal(leerCaptura(p('monto=12%2C990.00')).monto, 12990); // "12,990.00" (iPhone en inglés)
  assert.equal(leerCaptura(p('comercio=JUMBO')), null); // sin monto no hay gasto
});

test('encuentra el gasto en un texto copiado', () => {
  assert.equal(capturaDesdeTexto('https://ana.github.io/mis-lucas/#nuevo?monto=4500&comercio=STARBUCKS').monto, 4500);
  assert.equal(capturaDesdeTexto('monto=3000&comercio=Kiosco').comercio, 'Kiosco');
  assert.equal(capturaDesdeTexto('hola, esto no es un gasto'), null);
});

test('ordena los nombres de comercio en mayúsculas', () => {
  assert.equal(limpiarComercio('JUMBO   LAS CONDES'), 'Jumbo Las Condes');
  assert.equal(limpiarComercio('CRUZ VERDE'), 'Cruz Verde');
  assert.equal(limpiarComercio('Starbucks'), 'Starbucks');
  assert.equal(limpiarComercio('KFC'), 'KFC');
});

test('regla comercio → categoría: exacta, por comienzo y elige la más específica', () => {
  const reglas = [
    { comercioNorm: 'jumbo', categoriaId: 'alimentacion', usos: 9 },
    { comercioNorm: 'uber', categoriaId: 'transporte', usos: 5 },
    { comercioNorm: 'uber eats', categoriaId: 'comida-fuera', usos: 3 },
  ];
  assert.equal(mejorRegla(reglas, 'JUMBO').categoriaId, 'alimentacion');
  assert.equal(mejorRegla(reglas, 'Jumbo Las Condes').categoriaId, 'alimentacion');
  assert.equal(mejorRegla(reglas, 'UBER EATS SANTIAGO').categoriaId, 'comida-fuera');
  assert.equal(mejorRegla(reglas, 'UBER *TRIP').categoriaId, 'transporte');
  assert.equal(mejorRegla(reglas, 'Jumbotron'), null);
  assert.equal(mejorRegla(reglas, ''), null);
});

test('medio de pago según el nombre de la tarjeta', () => {
  assert.equal(medioDesdeTarjeta('Debito'), 'debito');
  assert.equal(medioDesdeTarjeta('Visa Débito Banco Estado'), 'debito');
  assert.equal(medioDesdeTarjeta('CuentaRUT'), 'debito');
  assert.equal(medioDesdeTarjeta('Mastercard Crédito'), 'credito');
  assert.equal(medioDesdeTarjeta('Mi tarjeta'), 'credito');
  assert.equal(medioDesdeTarjeta('Mi tarjeta', { 'mi tarjeta': 'debito' }), 'debito'); // aprendido
});

test('no duplica si el mismo link se abre dos veces', () => {
  const ahora = Date.parse('2026-11-21T12:00:00');
  const gastos = [{ origen: 'applepay', monto: 12990, comercio: 'Jumbo', creadoMs: ahora - 60 * 1000 }];
  assert.ok(esDuplicado(gastos, { monto: 12990, comercio: 'JUMBO' }, ahora));
  assert.equal(esDuplicado(gastos, { monto: 12990, comercio: 'JUMBO' }, ahora + 20 * 60 * 1000), null);
  assert.equal(esDuplicado(gastos, { monto: 5000, comercio: 'JUMBO' }, ahora), null);
});
