/* Utilidades de validación compartidas para formularios de KineGo (Colombia / Barranquilla). */

import { fechaHoy } from "./dates.js";

export const MAX_TARIFA = 9999999;
export const HORA_MIN_LABORAL = "05:00";
export const HORA_MAX_LABORAL = "19:00";

/* Lista sugerida (autocompletado) de barrios de Barranquilla y municipios cercanos. */
export const BARRIOS_BARRANQUILLA = [
  "Alto Prado",
  "Altos del Limón",
  "Altos del Prado",
  "Andalucía",
  "Atlántico",
  "Barlovento",
  "Barrio Abajo",
  "Bellavista",
  "Boston",
  "Buenavista",
  "Campo Alegre",
  "Centro",
  "Ciudad Jardín",
  "Ciudadela 20 de Julio",
  "Colombia",
  "El Campito",
  "El Golf",
  "El Limón",
  "El Poblado",
  "El Porvenir",
  "El Prado",
  "El Recreo",
  "El Silencio",
  "El Tabor",
  "Galapa",
  "Granadillo",
  "La Campiña",
  "La Concepción",
  "La Cumbre",
  "La Floresta",
  "La Paz",
  "La Pradera",
  "La Unión",
  "La Victoria",
  "Las Delicias",
  "Las Mercedes",
  "Las Nieves",
  "Los Alpes",
  "Los Andes",
  "Los Jobos",
  "Los Nogales",
  "Malambo",
  "Miramar",
  "Modelo",
  "Montecristo",
  "Nuevo Horizonte",
  "Olaya",
  "Paraíso",
  "Puerto Colombia",
  "Riomar",
  "Sabanilla",
  "Salgar",
  "San Felipe",
  "San Francisco",
  "San Isidro",
  "San José",
  "San Roque",
  "San Salvador",
  "Santa Ana",
  "Simón Bolívar",
  "Soledad",
  "Villa Campestre",
  "Villa Carolina",
  "Villa Country",
  "Villa del Este",
  "Villa Santos",
];

const REGEX_TIENE_LETRA = /[a-zA-ZáéíóúüñÁÉÍÓÚÜÑ]/;
const REGEX_TIENE_ALFANUM = /[a-zA-Z0-9áéíóúüñÁÉÍÓÚÜÑ]/;
const REGEX_NOMBRE_VALIDO = /^[a-zA-Z0-9áéíóúüñÁÉÍÓÚÜÑ\s.'-]+$/;
const REGEX_DIRECCION_CO =
  /^(?:calle|cll?|carrera|cra?|kra?|diagonal|dg|transversal|tv|avenida|av|v[ií]a)\s+(\d+)[a-z]?(?:\s*(?:bis|sur|norte|este|oeste))?\s*#\s*(\d+)[a-z]?\s*-\s*(\d+)/i;
const REGEX_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;
const REGEX_HORA = /^([01]\d|2[0-3]):([0-5]\d)$/;

/* Prefijos reales de operadores celulares en Colombia (Claro, Tigo, Movistar, WOM, Virgin, ETB, etc.). */
const PREFIJOS_CO = new Set([
  "300", "301", "302", "303", "304", "305",
  "310", "311", "312", "313", "314", "315", "316", "317", "318", "319",
  "320", "321", "322", "323", "324",
  "350", "351",
]);

/* Lista exacta de horarios laborales cada 30 minutos (5:00 a. m. a 7:00 p. m.). */
export const HORAS_LABORALES = (() => {
  const lista = [];
  for (let h = 5; h <= 19; h += 1) {
    const hh = String(h).padStart(2, "0");
    const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
    const sufijo = h < 12 ? "a. m." : "p. m.";
    lista.push({ valor: `${hh}:00`, etiqueta: `${h12}:00 ${sufijo}` });
    if (h < 19) {
      lista.push({ valor: `${hh}:30`, etiqueta: `${h12}:30 ${sufijo}` });
    }
  }
  return lista;
})();

function contarLetras(texto) {
  const coincidencias = String(texto || "").match(/[a-zA-ZáéíóúüñÁÉÍÓÚÜÑ]/g);
  return coincidencias ? coincidencias.length : 0;
}

export function tieneTextoReal(texto) {
  return REGEX_TIENE_ALFANUM.test(String(texto || "").trim());
}

export function tieneLetra(texto) {
  return REGEX_TIENE_LETRA.test(String(texto || "").trim());
}

/**
 * Valida el nombre del paciente (obligatorio, >= 2 letras, <= 80 caracteres).
 */
export function validarNombre(valor) {
  const limpio = String(valor || "").trim();
  if (!limpio) {
    return { valido: false, error: "El nombre del paciente es obligatorio." };
  }
  if (contarLetras(limpio) < 2) {
    return { valido: false, error: "El nombre debe tener al menos 2 letras reales." };
  }
  if (limpio.length > 80) {
    return { valido: false, error: "El nombre no puede superar 80 caracteres." };
  }
  if (!REGEX_NOMBRE_VALIDO.test(limpio)) {
    return { valido: false, error: "El nombre contiene caracteres no válidos." };
  }
  return { valido: true, valor: limpio };
}

/**
 * Valida un celular colombiano (opcional; 10 dígitos empezando por 3, +57 opcional).
 */
export function validarTelefonoCO(valor) {
  const limpio = String(valor || "").trim();
  if (!limpio) {
    return { valido: true, valor: "" };
  }
  if (/[a-zA-ZáéíóúüñÁÉÍÓÚÜÑ]/.test(limpio)) {
    return {
      valido: false,
      error: "El teléfono no puede tener letras. Usa un celular colombiano (ej. 3001234567).",
    };
  }
  if (!/^[\d+\s()-]+$/.test(limpio)) {
    return { valido: false, error: "El teléfono contiene caracteres no válidos." };
  }
  let digitos = limpio.replace(/\D/g, "");
  if (digitos.length === 12 && digitos.startsWith("57")) {
    digitos = digitos.slice(2);
  }
  const prefijo = digitos.slice(0, 3);
  if (!/^3\d{9}$/.test(digitos) || !PREFIJOS_CO.has(prefijo)) {
    return {
      valido: false,
      error:
        "Prefijo no válido en Colombia. Usa un celular real (300–305, 310–319, 320–324 o 350–351).",
    };
  }
  if (/(\d)\1{6,}$/.test(digitos) || digitos === "3123456789" || digitos === "3012345678") {
    return {
      valido: false,
      error: "Ese número parece repetido o de prueba. Ingresa un celular real.",
    };
  }
  return { valido: true, valor: limpio };
}

/**
 * Valida zona o barrio (opcional; texto real con al menos 2 letras, <= 60 caracteres).
 */
export function validarBarrio(valor) {
  const limpio = String(valor || "").trim();
  if (!limpio) {
    return { valido: true, valor: "" };
  }
  if (limpio.length > 60) {
    return { valido: false, error: "El barrio no puede superar 60 caracteres." };
  }
  if (contarLetras(limpio) < 2) {
    return {
      valido: false,
      error: "Ingresa un barrio o municipio válido (ej. El Prado o Puerto Colombia).",
    };
  }
  return { valido: true, valor: limpio };
}

/**
 * Valida dirección colombiana tipo Calle 50 #22-52 o Carrera 22 #50-20 (opcional).
 */
export function validarDireccionCO(valor) {
  const limpio = String(valor || "").trim();
  if (!limpio) {
    return { valido: true, valor: "" };
  }
  if (limpio.length > 120) {
    return { valido: false, error: "La dirección no puede superar 120 caracteres." };
  }
  const matchDir = limpio.match(REGEX_DIRECCION_CO);
  if (!matchDir) {
    return {
      valido: false,
      error: "Usa formato de dirección válido (ej. Calle 50 #22-52 o Carrera 22 #50-20).",
    };
  }
  const via = Number(matchDir[1]);
  const cruce = Number(matchDir[2]);
  const placa = Number(matchDir[3]);
  if (via < 1 || via > 200 || cruce < 1 || cruce > 200 || placa < 1 || placa > 999) {
    return {
      valido: false,
      error:
        "Números de dirección fuera de rango real (vía y cruce 1–200, placa 1–999). Ej. Calle 50 #22-52.",
    };
  }
  return { valido: true, valor: limpio };
}

/**
 * Valida tarifa o valor en COP: entero entre 0 (gratis permitido) y 9.999.999.
 */
export function validarTarifa(valorTexto, etiqueta = "La tarifa") {
  const texto = String(valorTexto ?? "").trim();
  if (texto === "") {
    return { valido: true, valor: 0 };
  }
  const numero = Number(texto);
  if (!Number.isFinite(numero) || numero < 0) {
    return { valido: false, error: `${etiqueta} debe ser un número mayor o igual a 0.` };
  }
  if (!Number.isInteger(numero)) {
    return { valido: false, error: `${etiqueta} debe ser un número entero sin decimales.` };
  }
  if (numero > MAX_TARIFA) {
    return { valido: false, error: `${etiqueta} no puede superar $ 9.999.999.` };
  }
  return { valido: true, valor: numero };
}

/**
 * Valida texto libre opcional: si se escribe, debe contener letras o números reales.
 */
export function validarTextoOpcional(valor, { etiqueta = "Este campo", max = 500 } = {}) {
  const limpio = String(valor || "").trim();
  if (!limpio) {
    return { valido: true, valor: "" };
  }
  if (limpio.length > max) {
    return { valido: false, error: `${etiqueta} no puede superar ${max} caracteres.` };
  }
  if (!tieneTextoReal(limpio)) {
    return { valido: false, error: `${etiqueta} debe contener texto real (no solo signos o puntos).` };
  }
  return { valido: true, valor: limpio };
}

/**
 * Valida texto libre obligatorio: requerido y con letras o números reales.
 */
export function validarTextoObligatorio(valor, { etiqueta = "Este campo", max = 500 } = {}) {
  const limpio = String(valor || "").trim();
  if (!limpio) {
    return { valido: false, error: `${etiqueta} es obligatorio.` };
  }
  return validarTextoOpcional(limpio, { etiqueta, max });
}

/**
 * Valida una fecha YYYY-MM-DD real y >= fechaMinima (por defecto hoy).
 */
export function validarFecha(fechaStr, { fechaMinima = fechaHoy(), etiqueta = "La fecha" } = {}) {
  const limpio = String(fechaStr || "").trim();
  const match = limpio.match(REGEX_FECHA);
  if (!match) {
    return { valido: false, error: `${etiqueta} debe tener un formato válido (AAAA-MM-DD).` };
  }
  const anio = Number(match[1]);
  const mes = Number(match[2]);
  const dia = Number(match[3]);
  const fechaObj = new Date(anio, mes - 1, dia);
  if (
    fechaObj.getFullYear() !== anio ||
    fechaObj.getMonth() !== mes - 1 ||
    fechaObj.getDate() !== dia
  ) {
    return { valido: false, error: `${etiqueta} no es una fecha real del calendario.` };
  }
  if (fechaMinima && limpio < fechaMinima) {
    return {
      valido: false,
      error: `${etiqueta} no puede ser anterior al ${fechaMinima}.`,
    };
  }
  return { valido: true, valor: limpio };
}

/**
 * Valida una hora HH:MM dentro del horario laboral (05:00 a 19:00).
 */
export function validarHoraLaboral(horaStr, { requerida = false } = {}) {
  const limpio = String(horaStr || "").trim();
  if (!limpio) {
    if (requerida) {
      return {
        valido: false,
        error: "Debes elegir una hora entre las 5:00 a. m. y las 7:00 p. m.",
      };
    }
    return { valido: true, valor: "" };
  }
  if (!REGEX_HORA.test(limpio)) {
    return { valido: false, error: "La hora no tiene un formato válido." };
  }
  if (limpio < HORA_MIN_LABORAL || limpio > HORA_MAX_LABORAL) {
    return {
      valido: false,
      error: "El horario laboral permitido es de 5:00 a. m. a 7:00 p. m.",
    };
  }
  const minutos = limpio.slice(3, 5);
  if (minutos !== "00" && minutos !== "30") {
    return {
      valido: false,
      error: "Solo se permiten horas en punto o y media (ej. 5:00, 5:30, 6:00, 6:30).",
    };
  }
  return { valido: true, valor: limpio };
}
