/* Utilidades de seguridad y manipulación del DOM (escape de texto para innerHTML). */

/**
 * Escapa caracteres especiales HTML antes de insertar texto de usuario en innerHTML.
 * @param {unknown} texto
 * @returns {string}
 */
export function escapar(texto) {
  if (texto === null || texto === undefined) {
    return "";
  }
  return String(texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
