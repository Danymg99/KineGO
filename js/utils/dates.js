/* Utilidades de fechas en hora local (nunca usa toISOString()). */

/**
 * Devuelve la fecha actual en hora local con formato YYYY-MM-DD.
 * @returns {string}
 */
export function fechaHoy() {
  const ahora = new Date();
  const anio = String(ahora.getFullYear());
  const mes = String(ahora.getMonth() + 1).padStart(2, "0");
  const dia = String(ahora.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}
