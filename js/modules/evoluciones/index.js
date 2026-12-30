/* Módulo de Evoluciones de sesión: historial en ficha de paciente y formulario CRUD. */

import { crearEvolucion, etiquetaDeServicio } from "../../store/models.js";
import { eliminar, guardar, listar, obtener } from "../../store/storage.js";
import { fechaHoy } from "../../utils/dates.js";
import { escapar } from "../../utils/dom.js";
import {
  validarFecha,
  validarTextoObligatorio,
  validarTextoOpcional,
} from "../../utils/validate.js";

let iniciado = false;

function claseBadgeServicioEvolucion(codigo) {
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

function ordenarEvoluciones(lista) {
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

function mostrarErrorEvolucion(form, mensaje) {
  const errorEl = form.querySelector("#form-evolucion-error");
  if (!errorEl) {
    return;
  }
  errorEl.textContent = mensaje;
  errorEl.hidden = !mensaje;
}

/**
 * Devuelve el fragmento HTML del bloque de evoluciones dentro de la ficha de un paciente.
 * @param {object|null} paciente
 * @returns {string}
 */
export function htmlBloqueEvoluciones(paciente) {
  if (!paciente || !paciente.id) {
    return "";
  }

  const idPacienteEnc = escapar(encodeURIComponent(paciente.id));
  const hrefNueva = `#pacientes/${idPacienteEnc}/evolucion/nueva`;

  const evoluciones = ordenarEvoluciones(
    listar("evoluciones").filter((e) => e && e.pacienteId === paciente.id)
  );

  const listaHtml =
    evoluciones.length === 0
      ? `<p class="empty-state">Aún no hay evoluciones registradas.</p>`
      : evoluciones
          .map((evo) => {
            const hrefEditar = `#pacientes/${idPacienteEnc}/evolucion/${escapar(encodeURIComponent(evo.id))}`;
            const badgeClase = claseBadgeServicioEvolucion(evo.servicio);
            const badgeTexto = escapar(etiquetaDeServicio(evo.servicio));
            const fechaEsc = escapar(evo.fecha || "Sin fecha");
            const tieneEva =
              evo.dolorEva !== undefined && evo.dolorEva !== null && String(evo.dolorEva).trim() !== "";
            const evaBadge = tieneEva
              ? `<span class="badge badge--sin-definir">EVA ${escapar(evo.dolorEva)}/10</span>`
              : "";
            const resumenEsc = escapar(evo.resumen || "");
            const planHtml = evo.planProxima
              ? `<p class="valoracion-item__resumen"><strong>Plan próxima:</strong> ${escapar(evo.planProxima)}</p>`
              : "";

            return `
              <article class="valoracion-item">
                <div class="valoracion-item__header">
                  <strong>${fechaEsc}</strong>
                  <div class="chips">
                    ${evaBadge}
                    <span class="${badgeClase}">${badgeTexto}</span>
                  </div>
                </div>
                <p class="valoracion-item__resumen">${resumenEsc}</p>
                ${planHtml}
                <div class="valoracion-item__acciones">
                  <a class="btn btn-secondary btn-sm" href="${hrefEditar}">Editar</a>
                  <button
                    type="button"
                    class="btn btn-danger btn-sm"
                    data-accion="eliminar-evolucion"
                    data-evolucion-id="${escapar(evo.id)}"
                    data-paciente-id="${escapar(paciente.id)}"
                  >Eliminar</button>
                </div>
              </article>
            `;
          })
          .join("");

  return `
    <section class="card form-stack" aria-label="Evoluciones de sesión">
      <div class="view-header">
        <h3>Evoluciones</h3>
      </div>
      <a class="btn btn-primary btn-block" href="${hrefNueva}">+ Registrar evolución</a>
      <div class="valoracion-lista">
        ${listaHtml}
      </div>
    </section>
  `;
}

function htmlFormularioEvolucion({ paciente, evolucion = null }) {
  const esEdicion = Boolean(evolucion);
  const idPacienteEnc = escapar(encodeURIComponent(paciente.id));
  const hrefCancelar = `#pacientes/${idPacienteEnc}`;
  const servicio = esEdicion ? evolucion.servicio || paciente.servicio || "" : paciente.servicio || "";
  const fecha = esEdicion ? evolucion.fecha || fechaHoy() : fechaHoy();
  const dolorEva =
    esEdicion && evolucion.dolorEva !== undefined && evolucion.dolorEva !== null
      ? String(evolucion.dolorEva)
      : "";
  const resumen = esEdicion ? evolucion.resumen || "" : "";
  const planProxima = esEdicion ? evolucion.planProxima || "" : "";

  const botonEliminarHtml = esEdicion
    ? `<div class="zona-peligro"><button type="button" class="btn btn-danger btn-block" data-accion="eliminar-evolucion" data-evolucion-id="${escapar(evolucion.id)}" data-paciente-id="${escapar(paciente.id)}">Eliminar evolución</button></div>`
    : "";

  return `
    <form
      class="card form-stack"
      data-form="evolucion"
      data-paciente-id="${escapar(paciente.id)}"
      data-evolucion-id="${esEdicion ? escapar(evolucion.id) : ""}"
      data-servicio="${escapar(servicio)}"
      novalidate
    >
      <div class="form-group">
        <span class="form-label">Servicio</span>
        <div>
          <span class="${claseBadgeServicioEvolucion(servicio)}">${escapar(etiquetaDeServicio(servicio))}</span>
        </div>
      </div>

      <div class="form-group">
        <label class="form-label" for="evo-fecha">Fecha <span aria-hidden="true">*</span></label>
        <input class="form-input" type="date" id="evo-fecha" name="fecha" value="${escapar(fecha)}"${evolucion ? "" : ` min="${escapar(fechaHoy())}"`} required>
      </div>

      <div class="form-group">
        <label class="form-label" for="evo-eva">Dolor (EVA 0 a 10, opcional)</label>
        <input
          class="form-input"
          type="number"
          id="evo-eva"
          name="dolorEva"
          min="0"
          max="10"
          step="1"
          inputmode="numeric"
          value="${escapar(dolorEva)}"
          placeholder="0 a 10"
        >
      </div>

      <div class="form-group">
        <label class="form-label" for="evo-resumen">Resumen de la sesión <span aria-hidden="true">*</span></label>
        <textarea
          class="form-textarea"
          id="evo-resumen"
          name="resumen"
          rows="4"
          placeholder="Qué se trabajó, respuesta del paciente, tolerancia..."
          required
        >${escapar(resumen)}</textarea>
      </div>

      <div class="form-group">
        <label class="form-label" for="evo-plan">Plan para próxima sesión (opcional)</label>
        <textarea
          class="form-textarea"
          id="evo-plan"
          name="planProxima"
          rows="3"
          placeholder="Progresión, ejercicios o ajustes..."
        >${escapar(planProxima)}</textarea>
      </div>

      <p class="form-error" id="form-evolucion-error" role="alert" hidden></p>

      <div class="acciones-fila">
        <button type="submit" class="btn btn-primary btn-block">Guardar evolución</button>
        <a class="btn btn-secondary btn-block" href="${hrefCancelar}">Cancelar</a>
      </div>
      ${botonEliminarHtml}
    </form>
  `;
}

/**
 * Renderiza la ruta delegada #pacientes/ID/evolucion/...
 * @param {object|null} paciente
 * @param {Array<string>} [params=[]]
 */
export function renderRutaEvolucion(paciente, params = []) {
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
          <h2 class="view-title">Paciente no encontrado</h2>
          <p class="view-subtitle">No se encontró el paciente solicitado.</p>
          <a class="btn btn-secondary" href="#pacientes">Volver a pacientes</a>
        </div>
      </section>
    `;
    return;
  }

  const idPacienteEnc = escapar(encodeURIComponent(paciente.id));
  const hrefPaciente = `#pacientes/${idPacienteEnc}`;
  const nombrePaciente = escapar(paciente.nombre || "paciente");
  const subruta = Array.isArray(params) && params.length > 0 ? params[0] : "nueva";

  if (subruta === "nueva") {
    if (tituloEl) {
      tituloEl.textContent = "Nueva evolución";
    }
    contenedor.innerHTML = `
      <section class="view">
        <div class="view-header">
          <h2 class="view-title">Nueva evolución</h2>
          <p class="view-subtitle">${nombrePaciente}</p>
        </div>
        ${htmlFormularioEvolucion({ paciente })}
      </section>
    `;
    return;
  }

  const evolucion = obtener("evoluciones", subruta);
  if (!evolucion || evolucion.pacienteId !== paciente.id) {
    if (tituloEl) {
      tituloEl.textContent = "Evolución no encontrada";
    }
    contenedor.innerHTML = `
      <section class="view">
        <div class="card empty-state">
          <h2 class="view-title">Evolución no encontrada</h2>
          <p class="view-subtitle">La evolución solicitada no existe o no pertenece a este paciente.</p>
          <a class="btn btn-secondary" href="${hrefPaciente}">Volver al paciente</a>
        </div>
      </section>
    `;
    return;
  }

  if (tituloEl) {
    tituloEl.textContent = "Editar evolución";
  }
  contenedor.innerHTML = `
    <section class="view">
      <div class="view-header">
        <h2 class="view-title">Editar evolución</h2>
        <p class="view-subtitle">${nombrePaciente}</p>
      </div>
      ${htmlFormularioEvolucion({ paciente, evolucion })}
    </section>
  `;
}

function manejarSubmitEvolucion(event) {
  const form =
    event.target instanceof Element
      ? event.target.closest('form[data-form="evolucion"]')
      : null;
  if (!form) {
    return;
  }

  event.preventDefault();

  const pacienteId = form.getAttribute("data-paciente-id") || "";
  const evolucionId = form.getAttribute("data-evolucion-id") || "";
  const servicioForm = form.getAttribute("data-servicio") || "";

  const datosForm = new FormData(form);
  const fecha = String(datosForm.get("fecha") || "").trim();
  const evaCrudo = String(datosForm.get("dolorEva") || "").trim();
  const resumen = String(datosForm.get("resumen") || "").trim();
  const planProxima = String(datosForm.get("planProxima") || "").trim();

  const vFecha = validarFecha(fecha, {
    fechaMinima: evolucionId ? null : fechaHoy(),
    etiqueta: "La fecha de la evolución",
  });
  if (!vFecha.valido) {
    mostrarErrorEvolucion(form, vFecha.error);
    const campo = form.querySelector("#evo-fecha");
    if (campo) {
      campo.focus();
    }
    return;
  }

  let dolorEva = "";
  if (evaCrudo !== "") {
    const evaNum = Number(evaCrudo.replace(",", "."));
    if (!Number.isFinite(evaNum) || evaNum < 0 || evaNum > 10) {
      mostrarErrorEvolucion(form, "El dolor (EVA) debe estar entre 0 y 10.");
      const campo = form.querySelector("#evo-eva");
      if (campo) {
        campo.focus();
      }
      return;
    }
    dolorEva = evaNum;
  }

  const vResumen = validarTextoObligatorio(resumen, {
    etiqueta: "El resumen de la sesión",
    max: 1000,
  });
  if (!vResumen.valido) {
    mostrarErrorEvolucion(form, vResumen.error);
    const campo = form.querySelector("#evo-resumen");
    if (campo) {
      campo.focus();
    }
    return;
  }

  const vPlan = validarTextoOpcional(planProxima, {
    etiqueta: "El plan para próxima sesión",
    max: 600,
  });
  if (!vPlan.valido) {
    mostrarErrorEvolucion(form, vPlan.error);
    const campo = form.querySelector("#evo-plan");
    if (campo) {
      campo.focus();
    }
    return;
  }

  let entrada;
  if (evolucionId) {
    const existente = obtener("evoluciones", evolucionId);
    if (!existente) {
      mostrarErrorEvolucion(form, "La evolución ya no existe o fue eliminada.");
      return;
    }
    if (!obtener("pacientes", existente.pacienteId)) {
      mostrarErrorEvolucion(form, "El paciente asociado ya no existe.");
      return;
    }
    entrada = {
      id: existente.id,
      pacienteId: existente.pacienteId,
      citaId: existente.citaId || "",
      servicio: existente.servicio || "",
      creadoEn: existente.creadoEn,
      fecha,
      dolorEva,
      resumen,
      planProxima,
    };
  } else {
    if (!obtener("pacientes", pacienteId)) {
      mostrarErrorEvolucion(form, "El paciente seleccionado no existe.");
      return;
    }
    entrada = {
      pacienteId,
      servicio: servicioForm,
      fecha,
      dolorEva,
      resumen,
      planProxima,
    };
  }

  const evolucion = crearEvolucion(entrada);
  const guardada = guardar("evoluciones", evolucion);
  if (!guardada) {
    mostrarErrorEvolucion(form, "No se pudo guardar la evolución. Verifica el espacio disponible.");
    return;
  }

  window.location.hash = `#pacientes/${encodeURIComponent(evolucion.pacienteId)}`;
}

function manejarClickEliminar(event) {
  const boton =
    event.target instanceof Element
      ? event.target.closest('[data-accion="eliminar-evolucion"]')
      : null;
  if (!boton) {
    return;
  }

  const evolucionId = boton.getAttribute("data-evolucion-id") || "";
  const pacienteId = boton.getAttribute("data-paciente-id") || "";
  if (!evolucionId) {
    return;
  }

  const confirmado = window.confirm("¿Eliminar esta evolución? Esta acción no se puede deshacer.");
  if (!confirmado) {
    return;
  }

  const eliminada = eliminar("evoluciones", evolucionId);
  if (!eliminada) {
    window.alert("No se pudo eliminar la evolución. Es posible que ya haya sido eliminada.");
    return;
  }

  const destino = pacienteId ? `#pacientes/${encodeURIComponent(pacienteId)}` : "#pacientes";
  if (window.location.hash === destino) {
    window.dispatchEvent(new Event("hashchange"));
  } else {
    window.location.hash = destino;
  }
}

/**
 * Inicializa listeners delegados del módulo de evoluciones en document.
 */
export function iniciarModuloEvoluciones() {
  if (iniciado) {
    return;
  }
  iniciado = true;
  document.addEventListener("submit", manejarSubmitEvolucion);
  document.addEventListener("click", manejarClickEliminar);
}
