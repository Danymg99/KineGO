/* Utilidades de formato para moneda COP (es-CO) y normalización de texto. */

const formateadorCOP = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

/**
 * Formatea un valor numérico en pesos colombianos (COP) sin decimales.
 * @param {number} valor
 * @returns {string}
 */
export function formatearCOP(valor) {
  const numero = Number(valor);
  if (!Number.isFinite(numero)) {
    return formateadorCOP.format(0);
  }
  return formateadorCOP.format(Math.round(numero));
}

/**
 * Normaliza texto para búsquedas y comparaciones (minúsculas, sin tildes ni espacios extremos).
 * @param {unknown} texto
 * @returns {string}
 */
export function normalizarTexto(texto) {
  if (texto === null || texto === undefined) {
    return "";
  }
  return String(texto)
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}
