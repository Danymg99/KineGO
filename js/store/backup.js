/* Contrato de exportación, validación e importación de respaldos (esquemas v1 y v2). */

import { cargarDatos, guardarCopiaPrevia, guardarDatos, migrar, VERSION_ESQUEMA } from "./storage.js";

/**
 * Versión de esquema en la que apareció cada colección.
 */
export const COLECCIONES_DESDE_VERSION = {
  pacientes: 1,
  valoraciones: 2,
};

/**
 * Exporta una instantánea de los datos actuales lista para serializar en JSON.
 * @returns {object}
 */
export function exportarRespaldo() {
  return cargarDatos();
}

/**
 * Valida la estructura de un respaldo importado (admite v1 y v2).
 * @param {unknown} objeto
 * @returns {{ valido: boolean, version: number|null, errores: Array<string> }}
 */
export function validarRespaldo(objeto) {
  const errores = [];
  if (!objeto || typeof objeto !== "object" || Array.isArray(objeto)) {
    return { valido: false, version: null, errores: ["El respaldo debe ser un objeto JSON válido."] };
  }

  const version = Number(objeto.schemaVersion);
  if (!Number.isInteger(version) || version < 1 || version > VERSION_ESQUEMA) {
    errores.push(`schemaVersion no soportado: ${String(objeto.schemaVersion)}.`);
  } else {
    for (const [coleccion, versionInicial] of Object.entries(COLECCIONES_DESDE_VERSION)) {
      if (version >= versionInicial && !Array.isArray(objeto[coleccion])) {
        errores.push(`Falta la colección "${coleccion}" requerida desde v${versionInicial}.`);
      }
    }
  }

  return {
    valido: errores.length === 0,
    version: Number.isInteger(version) ? version : null,
    errores,
  };
}

/**
 * Valida, migra y guarda un respaldo, conservando una copia previa de los datos actuales.
 * @param {unknown} objeto
 * @returns {{ ok: boolean, errores: Array<string>, versionOriginal: number|null }}
 */
export function importarRespaldo(objeto) {
  const resultado = validarRespaldo(objeto);
  if (!resultado.valido) {
    return { ok: false, errores: resultado.errores, versionOriginal: resultado.version };
  }

  const datosActuales = cargarDatos();
  guardarCopiaPrevia(datosActuales);
  const migrados = migrar(objeto);
  const guardado = guardarDatos(migrados);

  return {
    ok: guardado,
    errores: guardado ? [] : ["No se pudo guardar el respaldo en el almacenamiento local."],
    versionOriginal: resultado.version,
  };
}
