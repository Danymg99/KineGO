/* Plantillas HTML y utilidades de presentación para el módulo de Pacientes. */

import {
  DIAS_SEMANA,
  ESTADOS_PACIENTE,
  MODALIDADES_COBRO,
  SERVICIOS,
  etiquetaDeServicio,
} from "../../store/models.js";
import { formatearHora12h } from "../../utils/dates.js";
import { escapar } from "../../utils/dom.js";
import { formatearCOP, normalizarTexto } from "../../utils/format.js";
import {
  BARRIOS_BARRANQUILLA,
  HORAS_LABORALES,
  MAX_TARIFA,
} from "../../utils/validate.js";
import { htmlBloqueEvoluciones } from "../evoluciones/index.js";
import { htmlBloqueValoraciones } from "../valoraciones/index.js";

/**
 * Obtiene la etiqueta legible de un estado de paciente.
 * @param {string} codigo
 * @returns {string}
 */
export function etiquetaDeEstado(codigo) {
  const encontrado = ESTADOS_PACIENTE.find((estado) => estado.codigo === codigo);
  return encontrado ? encontrado.etiqueta : "Activo";
}

/**
 * Devuelve la clase CSS modificadora para el badge de servicio.
 * @param {string} codigo
 * @returns {string}
 */
export function claseBadgeServicio(codigo) {
  if (codigo === "rehabilitacion") {
    return "badge--rehabilitacion";
  }
  if (codigo === "acondicionamiento") {
    return "badge--acondicionamiento";
  }
  if (codigo === "masajes") {
    return "badge--masajes";
  }
  return "badge--sin-definir";
}

/**
 * Devuelve la clase CSS modificadora para el badge de estado.
 * @param {string} codigo
 * @returns {string}
 */
export function claseBadgeEstado(codigo) {
  if (codigo === "pausa") {
    return "badge--pausa";
  }
  if (codigo === "alta") {
    return "badge--alta";
  }
  return "badge--activo";
}

/**
 * Limpia un número telefónico para usarlo en enlaces tel: (solo dígitos y +).
 * @param {string} telefono
 * @returns {string}
 */
export function limpiarTelefonoHref(telefono) {
  if (!telefono) {
    return "";
  }
  const limpio = String(telefono).replace(/[^+\d]/g, "");
  return /\d/.test(limpio) ? limpio : "";
}

/**
 * Filtra y ordena alfabéticamente la lista de pacientes según búsqueda y estado.
 * @param {Array<object>} pacientes
 * @param {{ busqueda: string, estado: string }} filtros
 * @returns {Array<object>}
 */
export function filtrarPacientes(pacientes, filtros) {
  const termino = normalizarTexto(filtros.busqueda);
  const estado = filtros.estado || "activo";

  return pacientes
    .filter((paciente) => {
      if (estado !== "todos" && (paciente.estado || "activo") !== estado) {
        return false;
      }
      if (!termino) {
        return true;
      }
      const nombre = normalizarTexto(paciente.nombre);
      const zona = normalizarTexto(paciente.zona);
      const diagnostico = normalizarTexto(paciente.diagnostico);
      return nombre.includes(termino) || zona.includes(termino) || diagnostico.includes(termino);
    })
    .sort((a, b) => String(a.nombre || "").localeCompare(String(b.nombre || ""), "es"));
}

/**
 * Construye el HTML de las tarjetas de pacientes o del estado vacío.
 * @param {Array<object>} pacientesFiltrados
 * @param {{ busqueda: string, estado: string }} filtros
 * @returns {string}
 */
export function htmlTarjetasPacientes(pacientesFiltrados, filtros) {
  if (pacientesFiltrados.length === 0) {
    const hayFiltro = Boolean(normalizarTexto(filtros.busqueda)) || filtros.estado !== "todos";
    const mensaje = hayFiltro
      ? "No se encontraron pacientes que coincidan con los filtros actuales."
      : "Aún no tienes pacientes registrados. Crea el primero para comenzar.";
    return `
      <div class="card empty-state">
        <p>${escapar(mensaje)}</p>
        <a class="btn btn-primary" href="#pacientes/nuevo">+ Nuevo paciente</a>
      </div>
    `;
  }

  return pacientesFiltrados
    .map((paciente) => {
      const id = escapar(encodeURIComponent(String(paciente.id || "")));
      const nombre = escapar(paciente.nombre || "Sin nombre");
      const estadoCodigo = paciente.estado || "activo";
      const estadoEtiqueta = escapar(etiquetaDeEstado(estadoCodigo));
      const servicioCodigo = paciente.servicio || "";
      const servicioEtiqueta = escapar(etiquetaDeServicio(servicioCodigo));
      const zona = paciente.zona ? escapar(paciente.zona) : "Sin zona";
      const tarifa = escapar(formatearCOP(paciente.tarifa));

      return `
        <a class="card paciente-card" href="#pacientes/${id}">
          <div class="acciones-fila">
            <strong>${nombre}</strong>
            <span class="badge ${claseBadgeEstado(estadoCodigo)}">${estadoEtiqueta}</span>
          </div>
          <div class="acciones-fila">
            <span class="badge ${claseBadgeServicio(servicioCodigo)}">${servicioEtiqueta}</span>
            <span>${tarifa}</span>
          </div>
          <p class="view-subtitle">Zona: ${zona}</p>
        </a>
      `;
    })
    .join("");
}

/**
 * Renderiza la vista completa de listado de pacientes (#pacientes).
 * @param {Array<object>} pacientes
 * @param {{ busqueda: string, estado: string }} filtros
 * @returns {string}
 */
export function htmlListaPacientes(pacientes, filtros) {
  const filtrados = filtrarPacientes(pacientes, filtros);
  const opcionesEstado = [
    ...ESTADOS_PACIENTE,
    { codigo: "todos", etiqueta: "Todos" },
  ];

  const chipsHtml = opcionesEstado
    .map((opcion) => {
      const activo = filtros.estado === opcion.codigo;
      return `
        <button
          type="button"
          class="chip${activo ? " is-active" : ""}"
          data-paciente-estado="${escapar(opcion.codigo)}"
          aria-pressed="${activo ? "true" : "false"}"
        >${escapar(opcion.etiqueta)}</button>
      `;
    })
    .join("");

  return `
    <section class="view">
      <div class="view-header">
        <a class="btn btn-primary btn-block" href="#pacientes/nuevo">+ Nuevo paciente</a>
      </div>

      <div class="filtros-bar">
        <div class="form-group">
          <label class="form-label" for="pacientes-busqueda">Buscar paciente</label>
          <input
            id="pacientes-busqueda"
            class="form-input"
            type="search"
            placeholder="Nombre, zona o diagnóstico..."
            value="${escapar(filtros.busqueda)}"
            data-paciente-busqueda
            autocomplete="off"
          >
        </div>
        <div class="chips" role="group" aria-label="Filtrar por estado">
          ${chipsHtml}
        </div>
      </div>

      <div id="pacientes-lista" class="pacientes-lista">
        ${htmlTarjetasPacientes(filtrados, filtros)}
      </div>
    </section>
  `;
}

/**
 * Renderiza el formulario de creación o edición de paciente.
 * @param {object|null} paciente
 * @param {string} [error=""]
 * @returns {string}
 */
export function htmlFormularioPaciente(paciente, error = "") {
  const esEdicion = Boolean(paciente);
  const valores = paciente || {
    nombre: "",
    telefono: "",
    zona: "",
    direccion: "",
    diagnostico: "",
    objetivo: "",
    tarifa: "",
    servicio: "",
    estado: "activo",
    modalidadCobro: "sesion",
    diasFijos: [],
    horaFija: "",
  };

  const rutaCancelar = esEdicion
    ? `#pacientes/${escapar(encodeURIComponent(String(paciente.id)))}`
    : "#pacientes";

  const opcionesServicio = [
    `<option value=""${!valores.servicio ? " selected" : ""}>Sin definir</option>`,
    ...SERVICIOS.map((servicio) => {
      const seleccionado = valores.servicio === servicio.codigo ? " selected" : "";
      return `<option value="${escapar(servicio.codigo)}"${seleccionado}>${escapar(servicio.etiqueta)}</option>`;
    }),
  ].join("");

  const opcionesEstado = ESTADOS_PACIENTE.map((estado) => {
    const seleccionado = (valores.estado || "activo") === estado.codigo ? " selected" : "";
    return `<option value="${escapar(estado.codigo)}"${seleccionado}>${escapar(estado.etiqueta)}</option>`;
  }).join("");

  const modalidadActual = valores.modalidadCobro === "mensual" ? "mensual" : "sesion";
  const opcionesModalidadCobro = MODALIDADES_COBRO.map((mod) => {
    const seleccionado = modalidadActual === mod.codigo ? " selected" : "";
    return `<option value="${escapar(mod.codigo)}"${seleccionado}>${escapar(mod.etiqueta)}</option>`;
  }).join("");

  const diasSeleccionados = new Set(Array.isArray(valores.diasFijos) ? valores.diasFijos.map(Number) : []);
  const diasHtml = DIAS_SEMANA.map((dia) => {
    const checked = diasSeleccionados.has(dia.num) ? " checked" : "";
    return `
      <label class="dia-chip">
        <input type="checkbox" name="diasFijos" value="${dia.num}"${checked}>
        <span>${escapar(dia.corto)}</span>
      </label>
    `;
  }).join("");

  const ayudaTarifa =
    modalidadActual === "mensual"
      ? "Valor mensual acordado en pesos colombianos."
      : "Valor por sesión (o mensual si eliges modalidad Mensual).";

  const errorHtml = error
    ? `<p class="form-error" role="alert" id="paciente-form-error">${escapar(error)}</p>`
    : `<p class="form-error" role="alert" id="paciente-form-error" hidden></p>`;

  const tarifaValor =
    valores.tarifa !== "" && valores.tarifa !== null && valores.tarifa !== undefined
      ? String(valores.tarifa)
      : "";

  return `
    <section class="view">
      <div class="view-header">
        <h2 class="view-title">${esEdicion ? "Editar paciente" : "Nuevo paciente"}</h2>
      </div>

      <form
        class="card form-stack"
        data-paciente-form
        data-paciente-id="${esEdicion ? escapar(paciente.id) : ""}"
        novalidate
      >
        ${errorHtml}

        <div class="form-group">
          <label class="form-label" for="pac-nombre">Nombre completo <span aria-hidden="true">*</span></label>
          <input
            id="pac-nombre"
            name="nombre"
            class="form-input"
            type="text"
            value="${escapar(valores.nombre)}"
            placeholder="Ej. María Pérez"
            autocomplete="name"
            required
          >
        </div>

        <div class="form-group">
          <label class="form-label" for="pac-telefono">Teléfono / WhatsApp</label>
          <input
            id="pac-telefono"
            name="telefono"
            class="form-input"
            type="tel"
            inputmode="tel"
            maxlength="16"
            value="${escapar(valores.telefono)}"
            placeholder="Ej. 3001234567"
            autocomplete="tel"
          >
        </div>

        <div class="form-group">
          <label class="form-label" for="pac-zona">Zona o barrio</label>
          <input
            id="pac-zona"
            name="zona"
            class="form-input"
            type="text"
            list="barrios-baq"
            maxlength="60"
            value="${escapar(valores.zona)}"
            placeholder="Ej. El Prado o Puerto Colombia"
          >
          <datalist id="barrios-baq">
            ${BARRIOS_BARRANQUILLA.map((b) => `<option value="${escapar(b)}"></option>`).join("")}
          </datalist>
        </div>

        <div class="form-group">
          <label class="form-label" for="pac-direccion">Dirección</label>
          <input
            id="pac-direccion"
            name="direccion"
            class="form-input"
            type="text"
            maxlength="120"
            value="${escapar(valores.direccion)}"
            placeholder="Ej. Calle 50 #22-52"
            autocomplete="street-address"
          >
        </div>

        <div class="form-group">
          <label class="form-label" for="pac-servicio">Servicio</label>
          <select id="pac-servicio" name="servicio" class="form-select">
            ${opcionesServicio}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label" for="pac-estado">Estado</label>
          <select id="pac-estado" name="estado" class="form-select">
            ${opcionesEstado}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label" for="pac-modalidad-cobro">Modalidad de cobro</label>
          <select id="pac-modalidad-cobro" name="modalidadCobro" class="form-select">
            ${opcionesModalidadCobro}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label" for="pac-tarifa">Tarifa (COP)</label>
          <input
            id="pac-tarifa"
            name="tarifa"
            class="form-input"
            type="number"
            min="0"
            max="${MAX_TARIFA}"
            step="1"
            inputmode="numeric"
            value="${escapar(tarifaValor)}"
            placeholder="Ej. 80000 (0 si es gratis)"
          >
          <span class="view-subtitle">${escapar(ayudaTarifa)}</span>
        </div>

        <div class="form-group">
          <span class="form-label">Días habituales (horario fijo opcional)</span>
          <div class="dias-grid" role="group" aria-label="Días habituales">
            ${diasHtml}
          </div>
        </div>

        <div class="form-group">
          <label class="form-label" for="pac-hora-fija">Hora habitual (cada 30 min, 5:00 a. m. a 7:00 p. m.)</label>
          <select id="pac-hora-fija" name="horaFija" class="form-select">
            <option value=""${!valores.horaFija ? " selected" : ""}>Sin hora habitual</option>
            ${HORAS_LABORALES.map(
              (h) =>
                `<option value="${escapar(h.valor)}"${valores.horaFija === h.valor ? " selected" : ""}>${escapar(h.etiqueta)}</option>`
            ).join("")}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label" for="pac-diagnostico">Diagnóstico</label>
          <textarea
            id="pac-diagnostico"
            name="diagnostico"
            class="form-textarea"
            rows="3"
            placeholder="Resumen breve del diagnóstico"
          >${escapar(valores.diagnostico)}</textarea>
        </div>

        <div class="form-group">
          <label class="form-label" for="pac-objetivo">Objetivo</label>
          <textarea
            id="pac-objetivo"
            name="objetivo"
            class="form-textarea"
            rows="3"
            placeholder="Resumen breve del objetivo"
          >${escapar(valores.objetivo)}</textarea>
        </div>

        <div class="acciones-fila">
          <button type="submit" class="btn btn-primary">${esEdicion ? "Guardar cambios" : "Guardar paciente"}</button>
          <a class="btn btn-secondary" href="${rutaCancelar}">Cancelar</a>
        </div>
      </form>
    </section>
  `;
}

/**
 * Renderiza la ficha de detalle de un paciente y su bloque de valoraciones.
 * @param {object} paciente
 * @returns {string}
 */
export function htmlFichaPaciente(paciente) {
  const idRuta = escapar(encodeURIComponent(String(paciente.id || "")));
  const nombre = escapar(paciente.nombre || "Sin nombre");
  const estadoCodigo = paciente.estado || "activo";
  const estadoEtiqueta = escapar(etiquetaDeEstado(estadoCodigo));
  const servicioCodigo = paciente.servicio || "";
  const servicioEtiqueta = escapar(etiquetaDeServicio(servicioCodigo));
  const tarifa = escapar(formatearCOP(paciente.tarifa));
  const telefonoLimpio = limpiarTelefonoHref(paciente.telefono);
  const telefonoHtml = telefonoLimpio
    ? `<a class="ficha-telefono" href="tel:${escapar(telefonoLimpio)}">${escapar(paciente.telefono)}</a>`
    : escapar(paciente.telefono || "No registrado");

  const esMensual = paciente.modalidadCobro === "mensual";
  const modalidadBadge = esMensual
    ? `<span class="badge badge--mensual">Mensual</span>`
    : `<span class="badge badge--sin-definir">Por sesión</span>`;

  const diasFijosLista = Array.isArray(paciente.diasFijos) ? paciente.diasFijos.map(Number) : [];
  const etiquetasDias = DIAS_SEMANA.filter((d) => diasFijosLista.includes(d.num)).map((d) => d.etiqueta);
  const horarioFijoTexto =
    etiquetasDias.length > 0
      ? `${etiquetasDias.join(", ")}${paciente.horaFija ? ` · ${formatearHora12h(paciente.horaFija)}` : ""}`
      : "";

  return `
    <section class="view">
      <div class="view-header">
        <h2 class="view-title">${nombre}</h2>
        <div class="acciones-fila">
          <span class="badge ${claseBadgeEstado(estadoCodigo)}">${estadoEtiqueta}</span>
          <span class="badge ${claseBadgeServicio(servicioCodigo)}">${servicioEtiqueta}</span>
          ${esMensual ? `<span class="badge badge--mensual">Mensual</span>` : ""}
        </div>
      </div>

      <div class="card ficha-datos">
        <div class="ficha-dato">
          <span class="ficha-dato__label">Teléfono</span>
          <span class="ficha-dato__valor">${telefonoHtml}</span>
        </div>
        <div class="ficha-dato">
          <span class="ficha-dato__label">Zona / Barrio</span>
          <span class="ficha-dato__valor">${escapar(paciente.zona || "No registrada")}</span>
        </div>
        <div class="ficha-dato">
          <span class="ficha-dato__label">Dirección</span>
          <span class="ficha-dato__valor">${escapar(paciente.direccion || "No registrada")}</span>
        </div>
        <div class="ficha-dato">
          <span class="ficha-dato__label">${esMensual ? "Tarifa mensual" : "Tarifa por sesión"}</span>
          <span class="ficha-dato__valor">${tarifa} ${modalidadBadge}</span>
        </div>
        ${
          horarioFijoTexto
            ? `
        <div class="ficha-dato">
          <span class="ficha-dato__label">Horario fijo</span>
          <span class="ficha-dato__valor">${escapar(horarioFijoTexto)}</span>
        </div>`
            : ""
        }
        <div class="ficha-dato">
          <span class="ficha-dato__label">Diagnóstico</span>
          <span class="ficha-dato__valor">${escapar(paciente.diagnostico || "No registrado")}</span>
        </div>
        <div class="ficha-dato">
          <span class="ficha-dato__label">Objetivo</span>
          <span class="ficha-dato__valor">${escapar(paciente.objetivo || "No registrado")}</span>
        </div>
      </div>

      <div class="acciones-fila">
        <a class="btn btn-primary" href="#pacientes/${idRuta}/editar">Editar</a>
        <a class="btn btn-secondary" href="#pacientes">Volver a lista</a>
      </div>

      ${htmlBloqueValoraciones(paciente)}

      ${htmlBloqueEvoluciones(paciente)}

      <div class="zona-peligro">
        <button
          type="button"
          class="btn btn-danger btn-block"
          data-paciente-eliminar="${escapar(paciente.id)}"
        >Eliminar paciente</button>
      </div>
    </section>
  `;
}

/**
 * Renderiza el estado cuando un paciente solicitado no existe.
 * @returns {string}
 */
export function htmlPacienteNoEncontrado() {
  return `
    <section class="view">
      <div class="card empty-state">
        <h2 class="view-title">Paciente no encontrado</h2>
        <p class="view-subtitle">El registro solicitado no existe o fue eliminado.</p>
        <a class="btn btn-secondary" href="#pacientes">Volver a pacientes</a>
      </div>
    </section>
  `;
}
