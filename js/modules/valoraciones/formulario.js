/* Generación declarativa y validación del formulario de valoraciones según CAMPOS_VALORACION. */

import { fechaHoy } from "../../utils/dates.js";
import { escapar } from "../../utils/dom.js";
import {
  MAX_TARIFA,
  validarFecha,
  validarTarifa,
  validarTextoObligatorio,
  validarTextoOpcional,
} from "../../utils/validate.js";
import { CAMPOS_VALORACION, etiquetaDeServicio } from "../../store/models.js";

/**
 * Comprueba si un código de servicio existe en CAMPOS_VALORACION.
 * @param {string} codigo
 * @returns {boolean}
 */
export function servicioValido(codigo) {
  return Boolean(codigo && Object.prototype.hasOwnProperty.call(CAMPOS_VALORACION, codigo));
}

/**
 * Devuelve las clases CSS del badge correspondiente a un servicio.
 * @param {string} codigo
 * @returns {string}
 */
export function claseBadgeServicio(codigo) {
  if (codigo === "rehabilitacion") {
    return "badge badge--rehabilitacion";
  }
  if (codigo === "acondicionamiento") {
    return "badge badge--acondicionamiento";
  }
  if (codigo === "masajes") {
    return "badge badge--masajes";
  }
  return "badge badge--sin-definir";
}

/**
 * Renderiza un campo individual a partir de su definición en CAMPOS_VALORACION.
 * @param {object} campo
 * @param {unknown} valor
 * @returns {string}
 */
function renderCampo(campo, valor) {
  const idInput = `val-campo-${campo.id}`;
  const nombreInput = `campo_${campo.id}`;
  const idEsc = escapar(idInput);
  const nombreEsc = escapar(nombreInput);
  const etiquetaEsc = escapar(campo.etiqueta);
  const requeridoAttr = campo.requerido ? " required" : "";
  const asterisco = campo.requerido ? ' <span aria-hidden="true">*</span>' : "";
  const valorEsc = escapar(valor);

  let controlHtml = "";

  if (campo.tipo === "textarea") {
    controlHtml = `<textarea class="form-textarea" id="${idEsc}" name="${nombreEsc}" rows="3"${requeridoAttr}>${valorEsc}</textarea>`;
  } else if (campo.tipo === "numero") {
    const minAttr = campo.min !== undefined ? ` min="${escapar(campo.min)}"` : "";
    const maxAttr = campo.max !== undefined ? ` max="${escapar(campo.max)}"` : "";
    const stepAttr = campo.step !== undefined ? ` step="${escapar(campo.step)}"` : "";
    const esDecimal = campo.step !== undefined && Number(campo.step) % 1 !== 0;
    const inputMode = esDecimal ? "decimal" : "numeric";
    controlHtml = `<input class="form-input" type="number" id="${idEsc}" name="${nombreEsc}" value="${valorEsc}" inputmode="${inputMode}"${minAttr}${maxAttr}${stepAttr}${requeridoAttr}>`;
  } else if (campo.tipo === "select") {
    const opciones = Array.isArray(campo.opciones) ? campo.opciones : [];
    const actual = valor === null || valor === undefined ? "" : String(valor);
    const opcionesHtml = opciones
      .map((opcion) => {
        const opcionStr = String(opcion);
        const selected = actual === opcionStr ? " selected" : "";
        return `<option value="${escapar(opcionStr)}"${selected}>${escapar(opcionStr)}</option>`;
      })
      .join("");
    controlHtml = `
      <select class="form-select" id="${idEsc}" name="${nombreEsc}"${requeridoAttr}>
        <option value="">Selecciona una opción</option>
        ${opcionesHtml}
      </select>
    `;
  } else {
    controlHtml = `<input class="form-input" type="text" id="${idEsc}" name="${nombreEsc}" value="${valorEsc}"${requeridoAttr}>`;
  }

  return `
    <div class="form-group">
      <label class="form-label" for="${idEsc}">${etiquetaEsc}${asterisco}</label>
      ${controlHtml}
      <span class="form-error" data-error-campo="${escapar(campo.id)}" role="alert" hidden></span>
    </div>
  `;
}

/**
 * Construye el HTML completo del formulario de creación o edición de valoración.
 * @param {{
 *   paciente: object,
 *   servicio: string,
 *   fecha: string,
 *   datos: object,
 *   valoracionId?: string,
 *   creadoEn?: string,
 *   esEdicion?: boolean
 * }} opciones
 * @returns {string}
 */
export function renderFormularioValoracion({
  paciente,
  servicio,
  fecha,
  datos = {},
  valoracionId = "",
  creadoEn = "",
  esEdicion = false,
}) {
  const campos = CAMPOS_VALORACION[servicio] || [];
  const camposHtml = campos
    .map((campo) => {
      const valor =
        datos && Object.prototype.hasOwnProperty.call(datos, campo.id) ? datos[campo.id] : "";
      return renderCampo(campo, valor);
    })
    .join("");

  const idPacienteEnc = encodeURIComponent(paciente.id);
  const hrefCancelar = `#pacientes/${escapar(idPacienteEnc)}`;
  const etiquetaServicio = escapar(etiquetaDeServicio(servicio));
  const claseBadge = claseBadgeServicio(servicio);
  const botonEliminarHtml = esEdicion
    ? `<div class="zona-peligro"><button type="button" class="btn btn-danger btn-block" data-accion="eliminar-valoracion" data-valoracion-id="${escapar(valoracionId)}" data-paciente-id="${escapar(paciente.id)}">Eliminar valoración</button></div>`
    : "";

  return `
    <form class="card form-stack" id="form-valoracion" data-form="valoracion" novalidate>
      <input type="hidden" name="pacienteId" value="${escapar(paciente.id)}">
      <input type="hidden" name="valoracionId" value="${escapar(valoracionId)}">
      <input type="hidden" name="servicio" value="${escapar(servicio)}">
      <input type="hidden" name="creadoEn" value="${escapar(creadoEn)}">

      <div class="form-group">
        <span class="form-label">Servicio</span>
        <div>
          <span class="${claseBadge}">${etiquetaServicio}</span>
        </div>
      </div>

      <div class="form-group">
        <label class="form-label" for="val-fecha">Fecha <span aria-hidden="true">*</span></label>
        <input class="form-input" type="date" id="val-fecha" name="fecha" value="${escapar(fecha)}"${valoracionId ? "" : ` min="${escapar(fechaHoy())}"`} required>
        <span class="form-error" data-error-campo="fecha" role="alert" hidden></span>
      </div>

      ${camposHtml}

      <div class="form-error" id="form-valoracion-error" role="alert" hidden></div>

      <div class="acciones-fila">
        <button type="submit" class="btn btn-primary btn-block">Guardar valoración</button>
        <a class="btn btn-secondary btn-block" href="${hrefCancelar}">Cancelar</a>
      </div>
      ${botonEliminarHtml}
    </form>
  `;
}

/**
 * Extrae y valida los campos enviados en el formulario de valoración.
 * @param {HTMLFormElement} form
 * @returns {{
 *   valido: boolean,
 *   pacienteId: string,
 *   valoracionId: string,
 *   servicio: string,
 *   creadoEn: string,
 *   fecha: string,
 *   datos: object,
 *   errores: Record<string, string>,
 *   primerCampoInvalido: string
 * }}
 */
export function extraerYValidarValoracion(form) {
  const leer = (nombre) => {
    const elemento = form.elements.namedItem(nombre);
    return elemento && "value" in elemento ? String(elemento.value) : "";
  };

  const pacienteId = leer("pacienteId").trim();
  const valoracionId = leer("valoracionId").trim();
  const servicio = leer("servicio").trim();
  const creadoEn = leer("creadoEn").trim();
  const fecha = leer("fecha").trim();

  const errores = {};
  const datos = {};
  let primerCampoInvalido = "";

  const registrarError = (campoId, mensaje, nombreControl) => {
    errores[campoId] = mensaje;
    if (!primerCampoInvalido) {
      primerCampoInvalido = nombreControl;
    }
  };

  const vFecha = validarFecha(fecha, {
    fechaMinima: valoracionId ? null : fechaHoy(),
    etiqueta: "La fecha de la valoración",
  });
  if (!vFecha.valido) {
    registrarError("fecha", vFecha.error, "fecha");
  }

  if (!servicioValido(servicio)) {
    return {
      valido: false,
      pacienteId,
      valoracionId,
      servicio,
      creadoEn,
      fecha,
      datos,
      errores: { _general: "El servicio de la valoración no es válido." },
      primerCampoInvalido: "",
    };
  }

  const campos = CAMPOS_VALORACION[servicio];
  for (const campo of campos) {
    const nombreControl = `campo_${campo.id}`;
    const crudo = leer(nombreControl).trim();

    if (campo.tipo === "numero") {
      if (campo.id === "valor") {
        const vValor = validarTarifa(crudo, campo.etiqueta);
        if (!vValor.valido) {
          registrarError(campo.id, vValor.error, nombreControl);
        } else {
          datos[campo.id] = crudo === "" ? "" : vValor.valor;
        }
      } else if (crudo === "") {
        if (campo.requerido) {
          registrarError(campo.id, "Este campo es obligatorio.", nombreControl);
        }
        datos[campo.id] = "";
      } else {
        const numero = Number(crudo.replace(",", "."));
        const maxPermitido = campo.max !== undefined ? campo.max : MAX_TARIFA;
        if (!Number.isFinite(numero)) {
          registrarError(campo.id, "Ingresa un número válido.", nombreControl);
        } else if (campo.min !== undefined && numero < campo.min) {
          registrarError(campo.id, `Debe ser mayor o igual a ${campo.min}.`, nombreControl);
        } else if (numero > maxPermitido) {
          registrarError(campo.id, `Debe ser menor o igual a ${maxPermitido}.`, nombreControl);
        } else {
          datos[campo.id] = numero;
        }
      }
    } else if (campo.tipo === "select") {
      if (campo.requerido && !crudo) {
        registrarError(campo.id, "Este campo es obligatorio.", nombreControl);
      }
      datos[campo.id] = crudo;
    } else {
      const check = campo.requerido
        ? validarTextoObligatorio(crudo, { etiqueta: campo.etiqueta, max: 1000 })
        : validarTextoOpcional(crudo, { etiqueta: campo.etiqueta, max: 1000 });
      if (!check.valido) {
        registrarError(campo.id, check.error, nombreControl);
      }
      datos[campo.id] = check.valido ? check.valor : crudo;
    }
  }

  return {
    valido: Object.keys(errores).length === 0,
    pacienteId,
    valoracionId,
    servicio,
    creadoEn,
    fecha,
    datos,
    errores,
    primerCampoInvalido,
  };
}
