/* Módulo de Agenda y Recordatorios: bloque de citas en Inicio y formulario de programación/reprogramación. */

import { registrarVista } from "../../router.js";
import { SERVICIOS, crearCita, etiquetaDeServicio } from "../../store/models.js";
import { guardar, listar, obtener } from "../../store/storage.js";
import {
  diaDeSemana,
  esHoraDeManana,
  fechaHoy,
  fechaManana,
  formatearHora12h,
  jornadaActual,
} from "../../utils/dates.js";
import { escapar } from "../../utils/dom.js";
import { formatearCOP } from "../../utils/format.js";
import {
  HORAS_LABORALES,
  MAX_TARIFA,
  validarFecha,
  validarHoraLaboral,
  validarTarifa,
  validarTextoOpcional,
} from "../../utils/validate.js";

const DURACIONES_CITA = ["45 min", "1 hora"];
const MODALIDADES_CITA = ["Domicilio", "Consultorio"];

let iniciado = false;

function claseBadgeServicioAgenda(codigo) {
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

function compararCitas(a, b) {
  const compFecha = String(a.fecha || "").localeCompare(String(b.fecha || ""));
  if (compFecha !== 0) {
    return compFecha;
  }
  const compHora = String(a.hora || "99:99").localeCompare(String(b.hora || "99:99"));
  if (compHora !== 0) {
    return compHora;
  }
  return String(a.id || "").localeCompare(String(b.id || ""));
}

function mapaPacientes() {
  const mapa = new Map();
  for (const paciente of listar("pacientes")) {
    if (paciente && paciente.id) {
      mapa.set(paciente.id, paciente);
    }
  }
  return mapa;
}

/**
 * Combina las citas reales de una fecha con las citas virtuales de pacientes activos con horario fijo.
 * Omite la cita virtual si ya existe una cita real con origenFijoFecha === fechaStr para ese paciente.
 * @param {string} fechaStr
 * @returns {Array<object>}
 */
function obtenerCitasParaFecha(fechaStr) {
  const reales = listar("citas").filter((c) => c && typeof c === "object");
  const realesFecha = reales.filter((c) => c.fecha === fechaStr);
  const materializadas = new Set(
    reales
      .filter((c) => c.origenFijoFecha === fechaStr && c.pacienteId)
      .map((c) => c.pacienteId)
  );
  const dia = diaDeSemana(fechaStr);
  const virtuales = [];

  if (dia >= 0) {
    for (const paciente of listar("pacientes")) {
      if (
        !paciente ||
        !paciente.id ||
        (paciente.estado || "activo") !== "activo" ||
        !paciente.horaFija ||
        !Array.isArray(paciente.diasFijos) ||
        !paciente.diasFijos.map(Number).includes(dia) ||
        materializadas.has(paciente.id)
      ) {
        continue;
      }
      virtuales.push({
        id: `fija:${paciente.id}:${fechaStr}`,
        pacienteId: paciente.id,
        servicio: paciente.servicio || "",
        fecha: fechaStr,
        hora: paciente.horaFija,
        duracion: "",
        modalidad: "",
        valor: paciente.modalidadCobro === "mensual" ? 0 : Number(paciente.tarifa) || 0,
        notas: "",
        estado: "pendiente",
        esFija: true,
        origenFijoFecha: fechaStr,
      });
    }
  }

  return [...realesFecha, ...virtuales].sort(compararCitas);
}

function htmlTarjetaCita(cita, pacientesMap, { compacta = false, mostrarFecha = false, soloLectura = false } = {}) {
  const paciente = pacientesMap.get(cita.pacienteId);
  const nombre = escapar(paciente ? paciente.nombre : "Paciente eliminado");
  const barrio = paciente && paciente.zona ? escapar(paciente.zona) : "";
  const horaTexto = escapar(formatearHora12h(cita.hora));
  const fechaTexto = mostrarFecha ? ` · ${escapar(cita.fecha || "")}` : "";
  const servicioCodigo = cita.servicio || (paciente ? paciente.servicio : "") || "";
  const servicioTexto = escapar(etiquetaDeServicio(servicioCodigo));
  const badgeClase = claseBadgeServicioAgenda(servicioCodigo);
  const duracion = cita.duracion ? escapar(cita.duracion) : "";
  const modalidad = cita.modalidad ? escapar(cita.modalidad) : "";
  const esMensual = Boolean(paciente && paciente.modalidadCobro === "mensual");
  const valorTexto = !esMensual && cita.valor ? escapar(formatearCOP(cita.valor)) : "";
  const notas = cita.notas ? escapar(cita.notas) : "";
  const idEnc = escapar(encodeURIComponent(String(cita.id || "")));
  const idEsc = escapar(String(cita.id || ""));
  const esFija = Boolean(cita.esFija);
  const hrefReprogramar = esFija
    ? `#agenda/fija/${escapar(encodeURIComponent(cita.pacienteId))}/${escapar(encodeURIComponent(cita.fecha))}`
    : `#agenda/${idEnc}/reprogramar`;

  const detallesMeta = [barrio, duracion, modalidad, valorTexto].filter(Boolean).join(" · ");
  const estadoBadge =
    cita.estado === "listo"
      ? `<span class="badge badge--activo">Listo</span>`
      : cita.estado === "cancelado"
        ? `<span class="badge badge--alta">Cancelado</span>`
        : "";
  const badgeFija = esFija ? `<span class="badge badge--fija">Fija</span>` : "";
  const badgeMensual = esMensual ? `<span class="badge badge--mensual">Mensual</span>` : "";

  let accionesHtml = "";
  if (!soloLectura && cita.estado === "pendiente") {
    if (compacta) {
      accionesHtml = `
        <div class="cita-card__acciones cita-card__acciones--compacta">
          <a class="btn btn-secondary btn-sm" href="${hrefReprogramar}">Reprogramar</a>
          <button type="button" class="btn btn-danger btn-sm" data-cita-estado="cancelado" data-cita-id="${idEsc}">Cancelar</button>
        </div>
      `;
    } else {
      accionesHtml = `
        <div class="cita-card__acciones">
          <button type="button" class="btn btn-primary btn-sm" data-cita-estado="listo" data-cita-id="${idEsc}">Listo</button>
          <a class="btn btn-secondary btn-sm" href="${hrefReprogramar}">Reprogramar</a>
          <button type="button" class="btn btn-danger btn-sm" data-cita-estado="cancelado" data-cita-id="${idEsc}">Cancelar</button>
        </div>
      `;
    }
  } else if (soloLectura && cita.estado === "listo" && paciente && paciente.id) {
    accionesHtml = `
      <div class="cita-card__acciones cita-card__acciones--compacta">
        <a class="btn btn-secondary btn-sm" href="#pacientes/${escapar(encodeURIComponent(paciente.id))}/evolucion/nueva">+ Evolución</a>
      </div>
    `;
  }

  return `
    <article class="cita-card${compacta ? " cita-card--compacta" : ""}">
      <div class="cita-card__header">
        <span class="cita-card__hora">${horaTexto}${fechaTexto}</span>
        <div class="chips">
          ${estadoBadge}
          ${badgeFija}
          ${badgeMensual}
          <span class="${badgeClase}">${servicioTexto}</span>
        </div>
      </div>
      <div class="cita-card__nombre">${nombre}</div>
      ${detallesMeta ? `<p class="cita-card__meta">${detallesMeta}</p>` : ""}
      ${notas ? `<p class="cita-card__meta">Nota: ${notas}</p>` : ""}
      ${accionesHtml}
    </article>
  `;
}

function htmlListaOCero(lista, pacientesMap, opciones, mensajeVacio) {
  if (lista.length === 0) {
    return `<p class="view-subtitle">${escapar(mensajeVacio)}</p>`;
  }
  return lista.map((cita) => htmlTarjetaCita(cita, pacientesMap, opciones)).join("");
}

/**
 * Devuelve el HTML del bloque de Agenda y Recordatorios para mostrar en #inicio.
 * @returns {string}
 */
export function htmlBloqueAgendaInicio() {
  const hoy = fechaHoy();
  const manana = fechaManana();
  const jornada = jornadaActual();
  const esManana = jornada === "manana";
  const etiquetaJornada = esManana ? "Mañana (antes de 12:00 m.)" : "Tarde (desde 12:00 m.)";
  const etiquetaOtraJornada = esManana ? "Más tarde hoy (tarde)" : "Más tarde hoy (pendientes de la mañana)";

  const pacientesMap = mapaPacientes();
  const citasReales = listar("citas").filter((c) => c && typeof c === "object").sort(compararCitas);
  const citasHoy = obtenerCitasParaFecha(hoy);
  const citasManana = obtenerCitasParaFecha(manana);

  const atrasadas = citasReales.filter((c) => c.estado === "pendiente" && c.fecha && c.fecha < hoy);
  const pendientesHoy = citasHoy.filter((c) => c.estado === "pendiente");
  const jornadaActualCitas = pendientesHoy.filter((c) =>
    esManana ? esHoraDeManana(c.hora) : !esHoraDeManana(c.hora)
  );
  const otraJornadaCitas = pendientesHoy.filter((c) =>
    esManana ? !esHoraDeManana(c.hora) : esHoraDeManana(c.hora)
  );
  const citasProximas = citasReales.filter((c) => c.fecha && c.fecha > manana);
  const completadasHoy = citasReales.filter(
    (c) => c.fecha === hoy && (c.estado === "listo" || c.estado === "cancelado")
  );

  const atrasadasHtml =
    atrasadas.length > 0
      ? `
        <div class="agenda-bloque aviso-valoracion">
          <h3>Pendientes anteriores (${atrasadas.length})</h3>
          ${atrasadas
            .map((cita) =>
              htmlTarjetaCita(cita, pacientesMap, { compacta: false, mostrarFecha: true })
            )
            .join("")}
        </div>
      `
      : "";

  const otraJornadaHtml =
    otraJornadaCitas.length > 0
      ? `
        <div class="agenda-bloque">
          <h3>${escapar(etiquetaOtraJornada)}</h3>
          ${otraJornadaCitas
            .map((cita) => htmlTarjetaCita(cita, pacientesMap, { compacta: true }))
            .join("")}
        </div>
      `
      : "";

  return `
    <section class="card form-stack" aria-label="Agenda y recordatorios">
      <div class="view-header">
        <div>
          <h2 class="view-title">Agenda de hoy</h2>
          <p class="view-subtitle">${escapar(hoy)} · ${escapar(etiquetaJornada)}</p>
        </div>
      </div>

      <a class="btn btn-primary btn-block" href="#agenda/nueva">+ Programar cita</a>

      ${atrasadasHtml}

      <div class="agenda-bloque">
        <h3>${esManana ? "Esta mañana" : "Esta tarde"} (${jornadaActualCitas.length})</h3>
        ${htmlListaOCero(
          jornadaActualCitas,
          pacientesMap,
          { compacta: false },
          "No tienes citas pendientes en esta jornada."
        )}
      </div>

      ${otraJornadaHtml}

      <details class="agenda-details">
        <summary>Mañana (${citasManana.length})</summary>
        <div class="agenda-details__contenido">
          ${htmlListaOCero(
            citasManana,
            pacientesMap,
            { compacta: true, mostrarFecha: false },
            "Sin citas programadas para mañana."
          )}
        </div>
      </details>

      <details class="agenda-details">
        <summary>Próximas (${citasProximas.length})</summary>
        <div class="agenda-details__contenido">
          ${htmlListaOCero(
            citasProximas,
            pacientesMap,
            { compacta: true, mostrarFecha: true },
            "Sin citas próximas."
          )}
        </div>
      </details>

      <details class="agenda-details">
        <summary>Completadas hoy (${completadasHoy.length})</summary>
        <div class="agenda-details__contenido">
          ${htmlListaOCero(
            completadasHoy,
            pacientesMap,
            { soloLectura: true },
            "Aún no hay citas completadas o canceladas hoy."
          )}
        </div>
      </details>
    </section>
  `;
}

function htmlFormularioCita(cita = null, origenFijoFecha = "") {
  const esEdicion = Boolean(cita && cita.id && !cita.esFija);
  const pacientes = listar("pacientes").sort((a, b) =>
    String(a.nombre || "").localeCompare(String(b.nombre || ""), "es")
  );

  if (pacientes.length === 0) {
    return `
      <section class="view">
        <div class="card empty-state">
          <h2 class="view-title">Primero registra un paciente</h2>
          <p class="view-subtitle">Necesitas al menos un paciente para programar una cita.</p>
          <a class="btn btn-primary btn-block" href="#pacientes/nuevo">+ Nuevo paciente</a>
          <a class="btn btn-secondary btn-block" href="#inicio">Volver a inicio</a>
        </div>
      </section>
    `;
  }

  const primerPaciente = pacientes[0];
  const valores = cita || {
    pacienteId: primerPaciente.id,
    servicio: primerPaciente.servicio || "",
    fecha: fechaHoy(),
    hora: "09:00",
    duracion: "1 hora",
    modalidad: "Domicilio",
    valor: primerPaciente.tarifa || "",
    notas: "",
  };

  const opcionesPacientes = pacientes
    .map((p) => {
      const selected = valores.pacienteId === p.id ? " selected" : "";
      const tarifaAttr = Number.isFinite(Number(p.tarifa)) ? String(Math.round(Number(p.tarifa))) : "";
      return `<option value="${escapar(p.id)}" data-servicio="${escapar(p.servicio || "")}" data-tarifa="${escapar(tarifaAttr)}"${selected}>${escapar(p.nombre || "Sin nombre")}</option>`;
    })
    .join("");

  const opcionesServicio = [
    `<option value=""${!valores.servicio ? " selected" : ""}>Sin definir</option>`,
    ...SERVICIOS.map((s) => {
      const selected = valores.servicio === s.codigo ? " selected" : "";
      return `<option value="${escapar(s.codigo)}"${selected}>${escapar(s.etiqueta)}</option>`;
    }),
  ].join("");

  const opcionesDuracion = [
    `<option value=""${!valores.duracion ? " selected" : ""}>Selecciona duración</option>`,
    ...DURACIONES_CITA.map((d) => {
      const selected = valores.duracion === d ? " selected" : "";
      return `<option value="${escapar(d)}"${selected}>${escapar(d)}</option>`;
    }),
  ].join("");

  const opcionesModalidad = [
    `<option value=""${!valores.modalidad ? " selected" : ""}>Selecciona modalidad</option>`,
    ...MODALIDADES_CITA.map((m) => {
      const selected = valores.modalidad === m ? " selected" : "";
      return `<option value="${escapar(m)}"${selected}>${escapar(m)}</option>`;
    }),
  ].join("");

  const valorTexto =
    valores.valor !== "" && valores.valor !== null && valores.valor !== undefined
      ? String(valores.valor)
      : "";

  return `
    <section class="view">
      <div class="view-header">
        <h2 class="view-title">${esEdicion ? "Reprogramar cita" : "Programar cita"}</h2>
      </div>

      <form
        class="card form-stack"
        data-cita-form
        data-cita-id="${esEdicion ? escapar(cita.id) : ""}"
        data-origen-fijo-fecha="${escapar(origenFijoFecha || (cita && cita.origenFijoFecha) || "")}"
        novalidate
      >
        <p class="form-error" id="cita-form-error" role="alert" hidden></p>

        <div class="form-group">
          <label class="form-label" for="cita-paciente">Paciente <span aria-hidden="true">*</span></label>
          <select id="cita-paciente" name="pacienteId" class="form-select" required>
            ${opcionesPacientes}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label" for="cita-servicio">Servicio</label>
          <select id="cita-servicio" name="servicio" class="form-select">
            ${opcionesServicio}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label" for="cita-fecha">Fecha <span aria-hidden="true">*</span></label>
          <input id="cita-fecha" name="fecha" class="form-input" type="date" min="${escapar(fechaHoy())}" value="${escapar(valores.fecha)}" required>
        </div>

        <div class="form-group">
          <label class="form-label" for="cita-hora">Hora (cada 30 min, 5:00 a. m. a 7:00 p. m.) <span aria-hidden="true">*</span></label>
          <select id="cita-hora" name="hora" class="form-select" required>
            <option value=""${!valores.hora ? " selected" : ""}>Selecciona una hora</option>
            ${HORAS_LABORALES.map(
              (h) =>
                `<option value="${escapar(h.valor)}"${valores.hora === h.valor ? " selected" : ""}>${escapar(h.etiqueta)}</option>`
            ).join("")}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label" for="cita-duracion">Duración</label>
          <select id="cita-duracion" name="duracion" class="form-select">
            ${opcionesDuracion}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label" for="cita-modalidad">Modalidad</label>
          <select id="cita-modalidad" name="modalidad" class="form-select">
            ${opcionesModalidad}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label" for="cita-valor">Valor (COP)</label>
          <input
            id="cita-valor"
            name="valor"
            class="form-input"
            type="number"
            min="0"
            max="${MAX_TARIFA}"
            step="1"
            inputmode="numeric"
            value="${escapar(valorTexto)}"
            placeholder="Ej. 80000 (0 si es gratis)"
          >
        </div>

        <div class="form-group">
          <label class="form-label" for="cita-notas">Notas (opcional)</label>
          <textarea
            id="cita-notas"
            name="notas"
            class="form-textarea"
            rows="2"
            placeholder="Indicaciones o recordatorio breve"
          >${escapar(valores.notas)}</textarea>
        </div>

        <div class="acciones-fila">
          <button type="submit" class="btn btn-primary btn-block">${esEdicion ? "Guardar cambios" : "Programar cita"}</button>
          <a class="btn btn-secondary btn-block" href="#inicio">Cancelar</a>
        </div>
      </form>
    </section>
  `;
}

function mostrarErrorCita(mensaje) {
  const errorEl = document.getElementById("cita-form-error");
  if (!errorEl) {
    return;
  }
  errorEl.textContent = mensaje;
  errorEl.hidden = !mensaje;
}

function registrarEventosAgenda() {
  document.addEventListener("change", (evento) => {
    const selectPaciente = evento.target.closest("#cita-paciente");
    if (!selectPaciente) {
      return;
    }
    const form = selectPaciente.closest("[data-cita-form]");
    if (!form || form.getAttribute("data-cita-id")) {
      return;
    }
    const opcion = selectPaciente.options[selectPaciente.selectedIndex];
    if (!opcion) {
      return;
    }
    const servicio = opcion.getAttribute("data-servicio") || "";
    const tarifa = opcion.getAttribute("data-tarifa") || "";
    const campoServicio = form.querySelector("#cita-servicio");
    const campoValor = form.querySelector("#cita-valor");
    if (campoServicio) {
      campoServicio.value = servicio;
    }
    if (campoValor && tarifa) {
      campoValor.value = tarifa;
    }
  });

  document.addEventListener("click", (evento) => {
    const boton = evento.target.closest("[data-cita-estado]");
    if (!boton) {
      return;
    }
    const citaId = boton.getAttribute("data-cita-id") || "";
    const nuevoEstado = boton.getAttribute("data-cita-estado") || "";
    if (!citaId || (nuevoEstado !== "listo" && nuevoEstado !== "cancelado")) {
      return;
    }

    if (citaId.startsWith("fija:")) {
      const partes = citaId.split(":");
      const pacienteId = partes[1] || "";
      const fecha = partes.slice(2).join(":");
      const paciente = obtener("pacientes", pacienteId);
      if (!paciente || !fecha) {
        window.alert("No se encontró el paciente de esta cita fija.");
        window.dispatchEvent(new Event("hashchange"));
        return;
      }
      if (nuevoEstado === "cancelado") {
        const confirmado = window.confirm("¿Cancelar esta cita fija por hoy?");
        if (!confirmado) {
          return;
        }
      }
      const yaExiste = listar("citas").some(
        (c) => c && c.pacienteId === pacienteId && c.origenFijoFecha === fecha
      );
      if (yaExiste) {
        window.dispatchEvent(new Event("hashchange"));
        return;
      }
      const materializada = crearCita({
        pacienteId: paciente.id,
        servicio: paciente.servicio || "",
        fecha,
        hora: paciente.horaFija || "",
        valor: paciente.modalidadCobro === "mensual" ? 0 : Number(paciente.tarifa) || 0,
        estado: nuevoEstado,
        origenFijoFecha: fecha,
      });
      if (!guardar("citas", materializada)) {
        window.alert("No se pudo actualizar la cita. Intenta de nuevo.");
        return;
      }
      window.dispatchEvent(new Event("hashchange"));
      return;
    }

    const cita = obtener("citas", citaId);
    if (!cita) {
      window.alert("La cita ya no existe.");
      window.dispatchEvent(new Event("hashchange"));
      return;
    }
    if (nuevoEstado === "cancelado") {
      const confirmado = window.confirm("¿Cancelar esta cita?");
      if (!confirmado) {
        return;
      }
    }
    const actualizada = crearCita({
      ...cita,
      estado: nuevoEstado,
      creadoEn: cita.creadoEn,
    });
    if (!guardar("citas", actualizada)) {
      window.alert("No se pudo actualizar la cita. Intenta de nuevo.");
      return;
    }
    window.dispatchEvent(new Event("hashchange"));
  });

  document.addEventListener("submit", (evento) => {
    const form = evento.target.closest("[data-cita-form]");
    if (!form) {
      return;
    }
    evento.preventDefault();

    const datosForm = new FormData(form);
    const idExistente = form.getAttribute("data-cita-id") || "";
    const origenFijoFecha = form.getAttribute("data-origen-fijo-fecha") || "";
    const existente = idExistente ? obtener("citas", idExistente) : null;
    if (idExistente && !existente) {
      mostrarErrorCita("La cita ya no existe o fue eliminada.");
      return;
    }

    const pacienteId = String(datosForm.get("pacienteId") || "").trim();
    if (!pacienteId || !obtener("pacientes", pacienteId)) {
      mostrarErrorCita("Selecciona un paciente válido.");
      return;
    }

    const vFecha = validarFecha(datosForm.get("fecha"), {
      fechaMinima: fechaHoy(),
      etiqueta: "La fecha de la cita",
    });
    if (!vFecha.valido) {
      mostrarErrorCita(vFecha.error);
      return;
    }
    const fecha = vFecha.valor;

    const vHora = validarHoraLaboral(datosForm.get("hora"), { requerida: true });
    if (!vHora.valido) {
      mostrarErrorCita(vHora.error);
      return;
    }
    const hora = vHora.valor;

    const vValor = validarTarifa(datosForm.get("valor"), "El valor");
    if (!vValor.valido) {
      mostrarErrorCita(vValor.error);
      return;
    }
    const valorNumero = vValor.valor;

    const vNotas = validarTextoOpcional(datosForm.get("notas"), {
      etiqueta: "Las notas",
      max: 400,
    });
    if (!vNotas.valido) {
      mostrarErrorCita(vNotas.error);
      return;
    }

    const cita = crearCita({
      ...(existente || {}),
      id: existente ? existente.id : undefined,
      creadoEn: existente ? existente.creadoEn : undefined,
      estado: existente ? existente.estado : "pendiente",
      pacienteId,
      servicio: String(datosForm.get("servicio") || ""),
      fecha,
      hora,
      duracion: String(datosForm.get("duracion") || ""),
      modalidad: String(datosForm.get("modalidad") || ""),
      valor: Math.round(valorNumero),
      notas: vNotas.valor,
      origenFijoFecha: origenFijoFecha || (existente ? existente.origenFijoFecha : ""),
    });

    if (!guardar("citas", cita)) {
      mostrarErrorCita("No se pudo guardar la cita. Intenta de nuevo.");
      return;
    }

    window.location.hash = "#inicio";
  });
}

/**
 * Inicializa los eventos delegados y registra la vista #agenda en el enrutador.
 */
export function iniciarModuloAgenda() {
  if (iniciado) {
    return;
  }
  iniciado = true;
  registrarEventosAgenda();

  registrarVista("agenda", {
    titulo: "Agenda",
    render(params = []) {
      const contenedor = document.getElementById("app");
      if (!contenedor) {
        return;
      }
      const tituloEl = document.getElementById("app-titulo");

      if (params.length === 0 || params[0] === "nueva") {
        if (tituloEl) {
          tituloEl.textContent = "Programar cita";
        }
        contenedor.innerHTML = htmlFormularioCita(null);
        return;
      }

      if (params[0] === "fija" && params[1] && params[2]) {
        const paciente = obtener("pacientes", params[1]);
        const fechaFija = params[2];
        if (!paciente) {
          if (tituloEl) {
            tituloEl.textContent = "Paciente no encontrado";
          }
          contenedor.innerHTML = `
            <section class="view">
              <div class="card empty-state">
                <h2 class="view-title">Paciente no encontrado</h2>
                <p class="view-subtitle">El paciente de esta cita fija ya no existe.</p>
                <a class="btn btn-secondary" href="#inicio">Volver a inicio</a>
              </div>
            </section>
          `;
          return;
        }
        if (tituloEl) {
          tituloEl.textContent = "Reprogramar cita fija";
        }
        contenedor.innerHTML = htmlFormularioCita(
          {
            id: "",
            esFija: true,
            pacienteId: paciente.id,
            servicio: paciente.servicio || "",
            fecha: fechaFija,
            hora: paciente.horaFija || "09:00",
            duracion: "1 hora",
            modalidad: "Domicilio",
            valor: paciente.modalidadCobro === "mensual" ? 0 : Number(paciente.tarifa) || 0,
            notas: "",
            origenFijoFecha: fechaFija,
          },
          fechaFija
        );
        return;
      }

      if (params[1] === "reprogramar") {
        const cita = obtener("citas", params[0]);
        if (!cita) {
          if (tituloEl) {
            tituloEl.textContent = "Cita no encontrada";
          }
          contenedor.innerHTML = `
            <section class="view">
              <div class="card empty-state">
                <h2 class="view-title">Cita no encontrada</h2>
                <p class="view-subtitle">La cita solicitada no existe o fue eliminada.</p>
                <a class="btn btn-secondary" href="#inicio">Volver a inicio</a>
              </div>
            </section>
          `;
          return;
        }
        if (tituloEl) {
          tituloEl.textContent = "Reprogramar cita";
        }
        contenedor.innerHTML = htmlFormularioCita(cita);
        return;
      }

      window.location.hash = "#inicio";
    },
  });
}
