/* Contrato de exportación, validación e importación de respaldos (esquemas v1 a v5). */

import { cargarDatos, guardarCopiaPrevia, guardarDatos, migrar, VERSION_ESQUEMA } from "./storage.js";

/**
 * Versión de esquema en la que apareció cada colección.
 */
export const COLECCIONES_DESDE_VERSION = {
  pacientes: 1,
  valoraciones: 2,
  citas: 3,
  pagosMensuales: 4,
  evoluciones: 5,
};

/**
 * Exporta una instantánea de los datos actuales lista para serializar en JSON.
 * @returns {object}
 */
export function exportarRespaldo() {
  return migrar(cargarDatos());
}

function esObjetoPlano(valor) {
  return Boolean(valor) && typeof valor === "object" && !Array.isArray(valor);
}

/**
 * Valida la estructura de un respaldo importado (admite v1 y v2).
 * @param {unknown} objeto
 * @returns {{ valido: boolean, version: number|null, errores: Array<string> }}
 */
export function validarRespaldo(objeto) {
  const errores = [];
  if (!esObjetoPlano(objeto)) {
    return { valido: false, version: null, errores: ["El respaldo debe ser un objeto JSON válido."] };
  }

  const versionCruda = objeto.schemaVersion;
  const versionValida = typeof versionCruda === "number" && Number.isInteger(versionCruda);

  if (!versionValida || versionCruda < 1 || versionCruda > VERSION_ESQUEMA) {
    errores.push(`schemaVersion no soportado: ${String(versionCruda)}.`);
  } else {
    const idsPacientes = new Set();

    for (const [coleccion, versionInicial] of Object.entries(COLECCIONES_DESDE_VERSION)) {
      if (versionCruda >= versionInicial) {
        if (!Array.isArray(objeto[coleccion])) {
          errores.push(`Falta la colección "${coleccion}" requerida desde v${versionInicial}.`);
          continue;
        }

        const idsColeccion = new Set();
        let hayInvalidos = false;
        let hayIdInvalido = false;
        let hayDuplicado = false;
        let hayDatosInvalidos = false;

        for (const item of objeto[coleccion]) {
          if (!esObjetoPlano(item)) {
            hayInvalidos = true;
            continue;
          }
          if (typeof item.id !== "string" || item.id.trim() === "") {
            hayIdInvalido = true;
            continue;
          }
          if (idsColeccion.has(item.id)) {
            hayDuplicado = true;
          } else {
            idsColeccion.add(item.id);
          }

          if (coleccion === "pacientes") {
            idsPacientes.add(item.id);
          } else if (coleccion === "valoraciones") {
            if (item.datos !== undefined && !esObjetoPlano(item.datos)) {
              hayDatosInvalidos = true;
            }
          }
        }

        if (hayInvalidos) {
          errores.push(`La colección "${coleccion}" contiene elementos inválidos.`);
        }
        if (hayIdInvalido) {
          errores.push(`La colección "${coleccion}" contiene registros sin id válido.`);
        }
        if (hayDuplicado) {
          errores.push(`La colección "${coleccion}" contiene IDs duplicados.`);
        }
        if (hayDatosInvalidos) {
          errores.push('La colección "valoraciones" contiene registros con "datos" inválido (debe ser un objeto).');
        }
      }
    }

    if (versionCruda >= COLECCIONES_DESDE_VERSION.valoraciones && Array.isArray(objeto.valoraciones)) {
      const hayHuerfanas = objeto.valoraciones.some(
        (val) => esObjetoPlano(val) && (typeof val.pacienteId !== "string" || !idsPacientes.has(val.pacienteId))
      );
      if (hayHuerfanas) {
        errores.push('La colección "valoraciones" contiene registros con pacienteId inexistente.');
      }
    }

    if (versionCruda >= COLECCIONES_DESDE_VERSION.citas && Array.isArray(objeto.citas)) {
      const hayCitasHuerfanas = objeto.citas.some(
        (cita) => esObjetoPlano(cita) && (typeof cita.pacienteId !== "string" || !idsPacientes.has(cita.pacienteId))
      );
      if (hayCitasHuerfanas) {
        errores.push('La colección "citas" contiene registros con pacienteId inexistente.');
      }
    }

    if (versionCruda >= COLECCIONES_DESDE_VERSION.pagosMensuales && Array.isArray(objeto.pagosMensuales)) {
      const hayPagosHuerfanos = objeto.pagosMensuales.some(
        (pago) => esObjetoPlano(pago) && (typeof pago.pacienteId !== "string" || !idsPacientes.has(pago.pacienteId))
      );
      if (hayPagosHuerfanos) {
        errores.push('La colección "pagosMensuales" contiene registros con pacienteId inexistente.');
      }
    }

    if (versionCruda >= COLECCIONES_DESDE_VERSION.evoluciones && Array.isArray(objeto.evoluciones)) {
      const hayEvoHuerfanas = objeto.evoluciones.some(
        (evo) => esObjetoPlano(evo) && (typeof evo.pacienteId !== "string" || !idsPacientes.has(evo.pacienteId))
      );
      if (hayEvoHuerfanas) {
        errores.push('La colección "evoluciones" contiene registros con pacienteId inexistente.');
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
 * @returns {{ ok: boolean, errores: Array<string>, versionOriginal: number|null, copiaPreviaGuardada: boolean }}
 */
export function importarRespaldo(objeto) {
  const resultado = validarRespaldo(objeto);
  if (!resultado.valido) {
    return {
      ok: false,
      errores: resultado.errores,
      versionOriginal: resultado.version,
      copiaPreviaGuardada: false,
    };
  }

  const datosActuales = cargarDatos();
  const copiaPreviaGuardada = guardarCopiaPrevia(datosActuales);
  const migrados = migrar(objeto);
  const guardado = guardarDatos(migrados);

  return {
    ok: guardado,
    errores: guardado ? [] : ["No se pudo guardar el respaldo en el almacenamiento local."],
    versionOriginal: resultado.version,
    copiaPreviaGuardada,
  };
}
