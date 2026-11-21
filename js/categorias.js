// Categorías con las que parte la app. Se pueden editar en Ajustes.
// Colores de tono medio: en los íconos se usan suaves (mezclados con el fondo)
// y en los gráficos se ven completos, para distinguirlos bien.
export const CATEGORIAS_BASE = [
  { id: 'alimentacion', nombre: 'Alimentación (súper)', icono: '🛒', color: '#4E9F5A' },
  { id: 'comida-fuera', nombre: 'Comida fuera y delivery', icono: '🍔', color: '#E8833A' },
  { id: 'transporte', nombre: 'Transporte', icono: '🚌', color: '#3F8FD2' },
  { id: 'salud', nombre: 'Salud', icono: '💊', color: '#E0605E' },
  { id: 'hogar', nombre: 'Hogar y servicios', icono: '🏠', color: '#B98A3E' },
  { id: 'entretenimiento', nombre: 'Entretenimiento', icono: '🎬', color: '#8A6FD6' },
  { id: 'ropa', nombre: 'Ropa y cuidado personal', icono: '👕', color: '#DB6FA0' },
  { id: 'educacion', nombre: 'Educación', icono: '📚', color: '#2AA198' },
  { id: 'suscripciones', nombre: 'Suscripciones', icono: '📺', color: '#5C6BC0' },
  { id: 'mascota', nombre: 'Mascota', icono: '🐾', color: '#9AAA2E' },
  { id: 'regalos', nombre: 'Regalos y celebraciones', icono: '🎁', color: '#D9A520' },
  { id: 'otros', nombre: 'Otros', icono: '📦', color: '#9A918A' },
];

// Colores de la primera versión, para actualizarlos si nadie los cambió a mano.
export const COLORES_ANTIGUOS = {
  alimentacion: '#8FBF8F', 'comida-fuera': '#F2A65A', transporte: '#7FB3D5', salud: '#E88D8D',
  hogar: '#C9A77C', entretenimiento: '#B39DDB', ropa: '#F4A7C0', educacion: '#6FB7B0',
  suscripciones: '#9FA8DA', mascota: '#D4B483', regalos: '#E6A57E', otros: '#B0A8A0',
};

// Gris para agrupar lo que no cabe en un gráfico ("Otras").
export const COLOR_OTRAS = '#9A918A';

// Para el método 50/30/20: si un gasto no está marcado, se usa el tipo de su categoría.
export const TIPO_SUGERIDO = {
  alimentacion: 'necesario', 'comida-fuera': 'gusto', transporte: 'necesario', salud: 'necesario',
  hogar: 'necesario', entretenimiento: 'gusto', ropa: 'gusto', educacion: 'necesario',
  suscripciones: 'gusto', mascota: 'necesario', regalos: 'gusto', otros: 'necesario',
};

// Presupuestos que se cargan junto con los datos de ejemplo.
export const PRESUPUESTOS_EJEMPLO = { alimentacion: 320000, 'comida-fuera': 120000, entretenimiento: 60000, transporte: 150000 };
