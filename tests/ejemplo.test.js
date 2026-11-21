import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generarEjemplo } from '../js/ejemplo.js';
import { CATEGORIAS_BASE } from '../js/categorias.js';

test('datos de ejemplo: 2 meses, nada en el futuro, categorías válidas', () => {
  const ahora = new Date(2026, 10, 21, 12, 0); // 21 nov 2026
  const gastos = generarEjemplo(ahora);
  const meses = new Set(gastos.map((g) => g.fecha.slice(0, 7)));
  assert.deepEqual([...meses].sort(), ['2026-10', '2026-11']);
  assert.ok(gastos.every((g) => g.fecha <= '2026-11-21T12:00'));
  const ids = new Set(CATEGORIAS_BASE.map((c) => c.id));
  assert.ok(gastos.every((g) => ids.has(g.categoriaId) && Number.isInteger(g.monto) && g.monto > 0 && g.esEjemplo));
  assert.ok(gastos.length > 80);
});
