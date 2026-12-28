/* Único módulo autorizado para leer y escribir en localStorage. Maneja versionado y migraciones. */

const CLAVE_DATOS = "app_fisio_datos";
const CLAVE_COPIA_PREVIA = "app_fisio_copia_previa";

/**
 * Versión actual del esquema de datos persistidos.
 */
export const VERSION_ESQUEMA = 2;

/**
 * Devuelve la estructura vacía correspondiente a la versión actual del esquema.
 * @returns {{ schemaVersion: number, pacientes: Array<object>, valoraciones: Array<object> }}
 */
export function datosVacios() {
  return {
    schemaVersion: VERSION_ESQUEMA,
    pacientes: [],
    valoraciones: [],
  };
}

/**
 * Migra un objeto de datos desde una versión anterior (ej. v1) hasta VERSION_ESQUEMA.
 * @param {unknown} crudo
 * @returns {{ schemaVersion: number, pacientes: Array<object>, valoraciones: Array<object> }}
 */
export function migrar(crudo) {
  if (!crudo || typeof crudo !== "object") {
    return datosVacios();
  }

  const copia = { ...crudo };
  const version = Number(copia.schemaVersion) || 1;

  if (version < 2) {
    copia.pacientes = Array.isArray(copia.pacientes) ? copia.pacientes : [];
    copia.valoraciones = [];
    copia.schemaVersion = 2;
  }

  return {
    schemaVersion: VERSION_ESQUEMA,
    pacientes: Array.isArray(copia.pacientes) ? copia.pacientes : [],
    valoraciones: Array.isArray(copia.valoraciones) ? copia.valoraciones : [],
  };
}

/**
 * Carga y migra el estado completo desde localStorage.
 * @returns {{ schemaVersion: number, pacientes: Array<object>, valoraciones: Array<object> }}
 */
export function cargarDatos() {
  try {
    const texto = localStorage.getItem(CLAVE_DATOS);
    if (!texto) {
      return datosVacios();
    }
    const parsed = JSON.parse(texto);
    return migrar(parsed);
  } catch {
    return datosVacios();
  }
}

/**
 * Guarda el estado completo en localStorage.
 * @param {object} datos
 * @returns {boolean}
 */
export function guardarDatos(datos) {
  try {
    const normalizados = migrar(datos);
    localStorage.setItem(CLAVE_DATOS, JSON.stringify(normalizados));
    return true;
  } catch {
    return false;
  }
}

/**
 * Guarda una copia previa del estado actual antes de operaciones destructivas (ej. importación).
 * @param {object} datos
 * @returns {boolean}
 */
export function guardarCopiaPrevia(datos) {
  try {
    localStorage.setItem(CLAVE_COPIA_PREVIA, JSON.stringify(datos));
    return true;
  } catch {
    return false;
  }
}

/**
 * Lista los elementos de una colección existente.
 * @param {string} coleccion
 * @returns {Array<object>}
 */
export function listar(coleccion) {
  const datos = cargarDatos();
  return Array.isArray(datos[coleccion]) ? datos[coleccion] : [];
}

/**
 * Obtiene un elemento por ID dentro de una colección.
 * @param {string} coleccion
 * @param {string} id
 * @returns {object|null}
 */
export function obtener(coleccion, id) {
  const lista = listar(coleccion);
  return lista.find((item) => item && item.id === id) || null;
}

/**
 * Inserta o actualiza un elemento en una colección. Devuelve el item guardado o null si falla.
 * @param {string} coleccion
 * @param {object} item
 * @returns {object|null}
 */
export function guardar(coleccion, item) {
  if (!item || typeof item !== "object" || !item.id) {
    return null;
  }
  const datos = cargarDatos();
  if (!Array.isArray(datos[coleccion])) {
    return null;
  }
  const indice = datos[coleccion].findIndex((actual) => actual && actual.id === item.id);
  if (indice >= 0) {
    datos[coleccion][indice] = item;
  } else {
    datos[coleccion].push(item);
  }
  return guardarDatos(datos) ? item : null;
}

/**
 * Elimina un elemento por ID. Si se elimina un paciente, borra en cascada sus valoraciones.
 * La confirmación previa al usuario corresponde a la capa de UI antes de invocar esta función.
 * @param {string} coleccion
 * @param {string} id
 * @returns {boolean}
 */
export function eliminar(coleccion, id) {
  const datos = cargarDatos();
  if (!Array.isArray(datos[coleccion])) {
    return false;
  }
  const longitudInicial = datos[coleccion].length;
  datos[coleccion] = datos[coleccion].filter((item) => item && item.id !== id);
  if (datos[coleccion].length === longitudInicial) {
    return false;
  }
  if (coleccion === "pacientes") {
    datos.valoraciones = datos.valoraciones.filter(
      (valoracion) => valoracion && valoracion.pacienteId !== id
    );
  }
  return guardarDatos(datos);
}
