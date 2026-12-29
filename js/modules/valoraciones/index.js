/* Módulo de Valoraciones (Fase 2): resumen en ficha, formulario dinámico por servicio y CRUD con confirmación. */

import { escapar } from "../../utils/dom.js";
import { fechaHoy } from "../../utils/dates.js";
import {
  CAMPOS_VALORACION,
  crearValoracion,
  etiquetaDeServicio,
} from "../../store/models.js";
import { listar, obtener, guardar, eliminar } from "../../store/storage.js";
import {
  servicioValido,
  claseBadgeServicio,
  renderFormularioValoracion,
  extraerYValidarValoracion,
} from "./formulario.js";

let iniciado = false;

/**
 * Ordena valoraciones por fecha descendente (más reciente primero).
 * Usa creadoEn e id como desempate determinístico.
 * @param {Array<object>} lista
 * @returns {Array<object>}
 */
function ordenarValoraciones(lista) {
  return [...lista].sort((a, b) => {
    const compFecha = String(b.fecha || "").localeCompare(String(a.fecha || ""));
    if (compFecha !== 0) {
      return compFecha;
    }
    const compCreado = String(b.creadoEn || "").localeCompare(String(a.creadoEn || ""));
    if (compCreado !== 0) {
      return compCreado;
    }
    return String(b.id || "").localeCompare(String(a.id || ""));
  });
}

/**
 * Obtiene un breve resumen escapado del primer campo con contenido de una valoración.
 * @param {object} valoracion
 * @returns {string}
 */
function resumenValoracion(valoracion) {
  const datos =
    valoracion &&
    valoracion.datos &&
    typeof valoracion.datos === "object" &&
    !Array.isArray(valoracion.datos)
      ? valoracion.datos
      : {};
  const servicio = valoracion && typeof valoracion.servicio === "string" ? valoracion.servicio : "";
  const campos = servicioValido(servicio) ? CAMPOS_VALORACION[servicio] : [];

  let texto = "";
  for (const campo of campos) {
    const valor = datos[campo.id];
    if (valor !== undefined && valor !== null && String(valor).trim() !== "") {
      texto = String(valor).trim();
      break;
    }
  }

  if (!texto) {
    for (const valor of Object.values(datos)) {
      if (valor !== undefined && valor !== null && String(valor).trim() !== "") {
        texto = String(valor).trim();
        break;
      }
    }
  }

  if (!texto) {
    return "Sin detalles registrados";
  }

  const maxLargo = 90;
  const recortado = texto.length > maxLargo ? `${texto.slice(0, maxLargo).trim()}…` : texto;
  return escapar(recortado);
}

/**
 * Limpia y muestra los errores de validación dentro del formulario de valoración.
 * @param {HTMLFormElement} form
 * @param {Record<string, string>} errores
 */
function mostrarErroresFormulario(form, errores) {
  const slots = form.querySelectorAll("[data-error-campo]");
  slots.forEach((slot) => {
    const campoId = slot.getAttribute("data-error-campo");
    const mensaje = campoId ? errores[campoId] : "";
    if (mensaje) {
      slot.textContent = mensaje;
      slot.hidden = false;
    } else {
      slot.textContent = "";
      slot.hidden = true;
    }
  });

  const errorGeneral = form.querySelector("#form-valoracion-error");
  if (errorGeneral) {
    if (errores._general) {
      errorGeneral.textContent = errores._general;
      errorGeneral.hidden = false;
    } else if (Object.keys(errores).length > 0) {
      errorGeneral.textContent = "Revisa los campos marcados antes de guardar.";
      errorGeneral.hidden = false;
    } else {
      errorGeneral.textContent = "";
      errorGeneral.hidden = true;
    }
  }
}

/**
 * Devuelve el fragmento HTML del bloque de valoraciones dentro de la ficha de un paciente.
 * @param {object|null} paciente
 * @returns {string}
 */
export function htmlBloqueValoraciones(paciente) {
  if (!paciente || !paciente.id) {
    return "";
  }

  const idPacienteEnc = encodeURIComponent(paciente.id);
  const hrefNueva = `#pacientes/${escapar(idPacienteEnc)}/valoracion/nueva`;
  const hrefEditarPaciente = `#pacientes/${escapar(idPacienteEnc)}/editar`;

  const valoraciones = ordenarValoraciones(
    listar("valoraciones").filter((v) => v && v.pacienteId === paciente.id)
  );

  const tieneServicio = servicioValido(paciente.servicio);
  const tieneValoracionActual =
    tieneServicio && valoraciones.some((v) => v.servicio === paciente.servicio);

  let accionSuperiorHtml = "";
  if (!tieneServicio) {
    accionSuperiorHtml = `
      <div class="aviso-valoracion">
        <p>Asigna un servicio al paciente para hacer su valoración inicial.</p>
        <a class="btn btn-primary btn-block" href="${hrefEditarPaciente}">Asignar servicio</a>
      </div>
    `;
  } else if (!tieneValoracionActual) {
    accionSuperiorHtml = `
      <div class="aviso-valoracion">
        <p>Este paciente aún no tiene valoración de <strong>${escapar(etiquetaDeServicio(paciente.servicio))}</strong>.</p>
        <a class="btn btn-primary btn-block" href="${hrefNueva}">Hacer valoración inicial</a>
      </div>
    `;
  } else {
    accionSuperiorHtml = `
      <a class="btn btn-primary btn-block" href="${hrefNueva}">Nueva valoración</a>
    `;
  }

  const historialHtml =
    valoraciones.length === 0
      ? `<p class="empty-state">Aún no hay valoraciones registradas.</p>`
      : valoraciones
          .map((valoracion) => {
            const hrefEditar = `#pacientes/${escapar(idPacienteEnc)}/valoracion/${escapar(encodeURIComponent(valoracion.id))}`;
            const badgeClase = claseBadgeServicio(valoracion.servicio);
            const badgeTexto = escapar(etiquetaDeServicio(valoracion.servicio));
            const fechaEsc = escapar(valoracion.fecha || "Sin fecha");
            const resumen = resumenValoracion(valoracion);
            return `
              <article class="valoracion-item">
                <div class="valoracion-item__header">
                  <strong>${fechaEsc}</strong>
                  <span class="${badgeClase}">${badgeTexto}</span>
                </div>
                <p class="valoracion-item__resumen">${resumen}</p>
                <div class="valoracion-item__acciones">
                  <a class="btn btn-secondary btn-sm" href="${hrefEditar}">Editar</a>
                  <button
                    type="button"
                    class="btn btn-danger btn-sm"
                    data-accion="eliminar-valoracion"
                    data-valoracion-id="${escapar(valoracion.id)}"
                    data-paciente-id="${escapar(paciente.id)}"
                  >Eliminar</button>
                </div>
              </article>
            `;
          })
          .join("");

  return `
    <section class="card form-stack" aria-label="Valoraciones del paciente">
      <div class="view-header">
        <h3>Valoraciones</h3>
      </div>
      ${accionSuperiorHtml}
      <div class="valoracion-lista">
        ${historialHtml}
      </div>
    </section>
  `;
}

/**
 * Renderiza la ruta delegada #pacientes/ID/valoracion/...
 * @param {object|null} paciente
 * @param {Array<string>} [params=[]]
 */
export function renderRutaValoracion(paciente, params = []) {
  const contenedor = document.getElementById("app");
  if (!contenedor) {
    return;
  }

  const tituloEl = document.getElementById("app-titulo");

  if (!paciente) {
    if (tituloEl) {
      tituloEl.textContent = "Paciente no encontrado";
    }
    contenedor.innerHTML = `
      <section class="view">
        <div class="card empty-state">
          <h2>Paciente no encontrado</h2>
          <p>No se encontró el paciente solicitado.</p>
          <a class="btn btn-secondary" href="#pacientes">Volver a pacientes</a>
        </div>
      </section>
    `;
    return;
  }

  const idPacienteEnc = encodeURIComponent(paciente.id);
  const hrefPaciente = `#pacientes/${escapar(idPacienteEnc)}`;
  const hrefEditarPaciente = `#pacientes/${escapar(idPacienteEnc)}/editar`;
  const nombrePaciente = escapar(paciente.nombre || "paciente");
  const subruta = Array.isArray(params) && params.length > 0 ? params[0] : "nueva";

  if (subruta === "nueva") {
    if (tituloEl) {
      tituloEl.textContent = "Nueva valoración";
    }

    if (!servicioValido(paciente.servicio)) {
      contenedor.innerHTML = `
        <section class="view">
          <div class="view-header">
            <h2>Valoración de ${nombrePaciente}</h2>
          </div>
          <div class="card aviso-valoracion">
            <p>Asigna un servicio al paciente antes de registrar una valoración.</p>
            <div class="acciones-fila">
              <a class="btn btn-primary btn-block" href="${hrefEditarPaciente}">Asignar servicio</a>
              <a class="btn btn-secondary btn-block" href="${hrefPaciente}">Volver al paciente</a>
            </div>
          </div>
        </section>
      `;
      return;
    }

    contenedor.innerHTML = `
      <section class="view">
        <div class="view-header">
          <h2>Nueva valoración</h2>
          <p>${nombrePaciente}</p>
        </div>
        ${renderFormularioValoracion({
          paciente,
          servicio: paciente.servicio,
          fecha: fechaHoy(),
          datos: {},
          esEdicion: false,
        })}
      </section>
    `;
    return;
  }

  const valoracion = obtener("valoraciones", subruta);
  if (!valoracion || valoracion.pacienteId !== paciente.id) {
    if (tituloEl) {
      tituloEl.textContent = "Valoración no encontrada";
    }
    contenedor.innerHTML = `
      <section class="view">
        <div class="card empty-state">
          <h2>Valoración no encontrada</h2>
          <p>La valoración solicitada no existe o no pertenece a este paciente.</p>
          <a class="btn btn-secondary" href="${hrefPaciente}">Volver al paciente</a>
        </div>
      </section>
    `;
    return;
  }

  if (tituloEl) {
    tituloEl.textContent = "Editar valoración";
  }

  if (!servicioValido(valoracion.servicio)) {
    contenedor.innerHTML = `
      <section class="view">
        <div class="view-header">
          <h2>Editar valoración</h2>
          <p>${nombrePaciente}</p>
        </div>
        <div class="card empty-state">
          <p>El servicio registrado en esta valoración no tiene un formulario disponible.</p>
          <div class="acciones-fila">
            <a class="btn btn-secondary btn-block" href="${hrefPaciente}">Volver al paciente</a>
            <button
              type="button"
              class="btn btn-danger btn-block"
              data-accion="eliminar-valoracion"
              data-valoracion-id="${escapar(valoracion.id)}"
              data-paciente-id="${escapar(paciente.id)}"
            >Eliminar valoración</button>
          </div>
        </div>
      </section>
    `;
    return;
  }

  contenedor.innerHTML = `
    <section class="view">
      <div class="view-header">
        <h2>Editar valoración</h2>
        <p>${nombrePaciente}</p>
      </div>
      ${renderFormularioValoracion({
        paciente,
        servicio: valoracion.servicio,
        fecha: valoracion.fecha || fechaHoy(),
        datos: valoracion.datos || {},
        valoracionId: valoracion.id,
        creadoEn: valoracion.creadoEn || "",
        esEdicion: true,
      })}
    </section>
  `;
}

/**
 * Maneja el envío del formulario de creación o edición de valoraciones.
 * @param {SubmitEvent} event
 */
function manejarSubmitValoracion(event) {
  const form = event.target instanceof Element
    ? event.target.closest('form[data-form="valoracion"]')
    : null;
  if (!form) {
    return;
  }

  event.preventDefault();
  const resultado = extraerYValidarValoracion(form);

  if (!resultado.valido) {
    mostrarErroresFormulario(form, resultado.errores);
    if (resultado.primerCampoInvalido) {
      const control = form.elements.namedItem(resultado.primerCampoInvalido);
      if (control && typeof control.focus === "function") {
        control.focus();
      }
    }
    return;
  }

  mostrarErroresFormulario(form, {});

  let entrada;
  if (resultado.valoracionId) {
    const existente = obtener("valoraciones", resultado.valoracionId);
    if (!existente) {
      mostrarErroresFormulario(form, {
        _general: "La valoración ya no existe o fue eliminada.",
      });
      return;
    }
    if (!obtener("pacientes", existente.pacienteId)) {
      mostrarErroresFormulario(form, {
        _general: "El paciente asociado ya no existe.",
      });
      return;
    }
    entrada = {
      id: existente.id,
      pacienteId: existente.pacienteId,
      servicio: existente.servicio,
      creadoEn: existente.creadoEn,
      fecha: resultado.fecha,
      datos: resultado.datos,
    };
  } else {
    if (!obtener("pacientes", resultado.pacienteId)) {
      mostrarErroresFormulario(form, {
        _general: "El paciente seleccionado no existe.",
      });
      return;
    }
    entrada = {
      pacienteId: resultado.pacienteId,
      servicio: resultado.servicio,
      fecha: resultado.fecha,
      datos: resultado.datos,
    };
  }

  const valoracion = crearValoracion(entrada);
  const guardada = guardar("valoraciones", valoracion);
  if (!guardada) {
    mostrarErroresFormulario(form, {
      _general: "No se pudo guardar la valoración. Verifica el espacio disponible.",
    });
    return;
  }

  window.location.hash = `#pacientes/${encodeURIComponent(valoracion.pacienteId)}`;
}

/**
 * Maneja el clic en los botones de eliminar valoración con confirmación previa.
 * @param {MouseEvent} event
 */
function manejarClickEliminar(event) {
  const boton = event.target instanceof Element
    ? event.target.closest('[data-accion="eliminar-valoracion"]')
    : null;
  if (!boton) {
    return;
  }

  const valoracionId = boton.getAttribute("data-valoracion-id") || "";
  const pacienteId = boton.getAttribute("data-paciente-id") || "";
  if (!valoracionId) {
    return;
  }

  const confirmado = window.confirm("¿Eliminar esta valoración? Esta acción no se puede deshacer.");
  if (!confirmado) {
    return;
  }

  const eliminada = eliminar("valoraciones", valoracionId);
  if (!eliminada) {
    window.alert("No se pudo eliminar la valoración. Es posible que ya haya sido eliminada.");
    return;
  }

  const destino = pacienteId
    ? `#pacientes/${encodeURIComponent(pacienteId)}`
    : "#pacientes";

  if (window.location.hash === destino) {
    window.dispatchEvent(new Event("hashchange"));
  } else {
    window.location.hash = destino;
  }
}

/**
 * Inicializa listeners delegados del módulo de valoraciones en document.
 */
export function iniciarModuloValoraciones() {
  if (iniciado) {
    return;
  }
  iniciado = true;
  document.addEventListener("submit", manejarSubmitValoracion);
  document.addEventListener("click", manejarClickEliminar);
}
