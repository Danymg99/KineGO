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
  return migrar(cargarDatos());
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

  const versionCruda = objeto.schemaVersion;
  const versionValida = typeof versionCruda === "number" && Number.isInteger(versionCruda);

  if (!versionValida || versionCruda < 1 || versionCruda > VERSION_ESQUEMA) {
    errores.push(`schemaVersion no soportado: ${String(versionCruda)}.`);
  } else {
    for (const [coleccion, versionInicial] of Object.entries(COLECCIONES_DESDE_VERSION)) {
      if (versionCruda >= versionInicial) {
        if (!Array.isArray(objeto[coleccion])) {
          errores.push(`Falta la colección "${coleccion}" requerida desde v${versionInicial}.`);
        } else {
          const hayInvalidos = objeto[coleccion].some(
            (item) => !item || typeof item !== "object" || Array.isArray(item)
          );
          if (hayInvalidos) {
            errores.push(`La colección "${coleccion}" contiene elementos inválidos.`);
          }
        }
      }
    }
  }

  return {
    valido: errores.length === 0,
    version: versionValida ? versionCruda : null,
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
