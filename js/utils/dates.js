/* Utilidades de fechas en hora local (nunca usa toISOString()). */

function formatearFechaLocal(fecha) {
  const anio = String(fecha.getFullYear());
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}

/**
 * Devuelve la fecha actual en hora local con formato YYYY-MM-DD.
 * @returns {string}
 */
export function fechaHoy() {
  return formatearFechaLocal(new Date());
}

/**
 * Devuelve la fecha de mañana en hora local con formato YYYY-MM-DD.
 * @returns {string}
 */
export function fechaManana() {
  const manana = new Date();
  manana.setDate(manana.getDate() + 1);
  return formatearFechaLocal(manana);
}

/**
 * Indica si una hora HH:MM corresponde a la jornada de la mañana (antes de las 12:00).
 * @param {string} horaHHMM
 * @returns {boolean}
 */
export function esHoraDeManana(horaHHMM) {
  if (!horaHHMM || typeof horaHHMM !== "string") {
    return true;
  }
  const [horasStr] = horaHHMM.trim().split(":");
  const horas = Number(horasStr);
  if (!Number.isFinite(horas)) {
    return true;
  }
  return horas < 12;
}

/**
 * Devuelve la jornada actual según la hora local del dispositivo ("manana" o "tarde").
 * @returns {"manana"|"tarde"}
 */
export function jornadaActual() {
  return new Date().getHours() < 12 ? "manana" : "tarde";
}

/**
 * Formatea una hora en formato HH:MM (24 h) a representación legible 12 h (es-CO).
 * @param {string} horaHHMM
 * @returns {string}
 */
export function formatearHora12h(horaHHMM) {
  if (!horaHHMM || typeof horaHHMM !== "string") {
    return "Sin hora";
  }
  const partes = horaHHMM.trim().split(":");
  const horas = Number(partes[0]);
  const minutos = Number(partes[1] ?? "0");
  if (!Number.isFinite(horas) || !Number.isFinite(minutos)) {
    return horaHHMM;
  }
  const sufijo = horas >= 12 ? "p. m." : "a. m.";
  const hora12 = horas % 12 === 0 ? 12 : horas % 12;
  const minStr = String(minutos).padStart(2, "0");
  return `${hora12}:${minStr} ${sufijo}`;
}

/**
 * Devuelve el mes actual en hora local con formato YYYY-MM.
 * @returns {string}
 */
export function mesActual() {
  return fechaHoy().slice(0, 7);
}

/**
 * Devuelve el número de día de la semana (0=domingo..6=sábado) en hora local para YYYY-MM-DD.
 * @param {string} fechaStr
 * @returns {number}
 */
export function diaDeSemana(fechaStr) {
  if (!fechaStr || typeof fechaStr !== "string") {
    return -1;
  }
  const partes = fechaStr.trim().split("-");
  if (partes.length !== 3) {
    return -1;
  }
  const anio = Number(partes[0]);
  const mes = Number(partes[1]);
  const dia = Number(partes[2]);
  if (!Number.isInteger(anio) || !Number.isInteger(mes) || !Number.isInteger(dia)) {
    return -1;
  }
  return new Date(anio, mes - 1, dia).getDay();
}

const NOMBRES_MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

/**
 * Convierte "YYYY-MM" en una etiqueta legible en español (ej. "Diciembre 2026").
 * @param {string} mesStr
 * @returns {string}
 */
export function etiquetaMes(mesStr) {
  if (!mesStr || typeof mesStr !== "string") {
    return "";
  }
  const partes = mesStr.trim().split("-");
  const anio = partes[0];
  const mesNum = Number(partes[1]);
  if (!anio || !Number.isInteger(mesNum) || mesNum < 1 || mesNum > 12) {
    return mesStr;
  }
  return `${NOMBRES_MESES[mesNum - 1]} ${anio}`;
}
