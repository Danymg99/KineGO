/* Módulo de Finanzas: resumen de ingresos y control de cobros para sesiones completadas (estado "listo"). */

import { registrarVista } from "../../router.js";
import { METODOS_PAGO, crearCita, crearPagoMensual, etiquetaDeServicio } from "../../store/models.js";
import { guardar, listar, obtener } from "../../store/storage.js";
import { etiquetaMes, fechaHoy, formatearHora12h, mesActual } from "../../utils/dates.js";
import { escapar } from "../../utils/dom.js";
import { formatearCOP } from "../../utils/format.js";

const filtros = {
  periodo: "mes",
  cobro: "todas",
};

let iniciado = false;

function formatearFechaLocal(fecha) {
  const anio = String(fecha.getFullYear());
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}

function rangoSemanaActual() {
  const hoy = new Date();
  const diaSemana = hoy.getDay();
  const offsetLunes = diaSemana === 0 ? -6 : 1 - diaSemana;
  const lunes = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + offsetLunes);
  const domingo = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + 6);
  return {
    inicio: formatearFechaLocal(lunes),
    fin: formatearFechaLocal(domingo),
  };
}

function perteneceAPeriodo(fechaStr, periodo) {
  if (!fechaStr || typeof fechaStr !== "string") {
    return false;
  }
  const hoy = fechaHoy();
  if (periodo === "hoy") {
    return fechaStr === hoy;
  }
  if (periodo === "semana") {
    const { inicio, fin } = rangoSemanaActual();
    return fechaStr >= inicio && fechaStr <= fin;
  }
  return fechaStr.slice(0, 7) === hoy.slice(0, 7);
}

function claseBadgeServicioFinanzas(codigo) {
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

function mapaPacientes() {
  const mapa = new Map();
  for (const paciente of listar("pacientes")) {
    if (paciente && paciente.id) {
      mapa.set(paciente.id, paciente);
    }
  }
  return mapa;
}

function montoDeCita(cita, paciente) {
  const valorCita = Number(cita.valor);
  if (Number.isFinite(valorCita) && valorCita > 0) {
    return Math.round(valorCita);
  }
  const tarifaPaciente = paciente ? Number(paciente.tarifa) : 0;
  return Number.isFinite(tarifaPaciente) && tarifaPaciente > 0 ? Math.round(tarifaPaciente) : 0;
}

function ordenarDescendente(a, b) {
  const compFecha = String(b.fecha || "").localeCompare(String(a.fecha || ""));
  if (compFecha !== 0) {
    return compFecha;
  }
  const compHora = String(b.hora || "").localeCompare(String(a.hora || ""));
  if (compHora !== 0) {
    return compHora;
  }
  return String(b.id || "").localeCompare(String(a.id || ""));
}

function htmlChips(opciones, activoActual, atributoData, ariaLabel) {
  const botones = opciones
    .map((op) => {
      const activo = op.codigo === activoActual;
      return `
        <button
          type="button"
          class="chip${activo ? " is-active" : ""}"
          ${atributoData}="${escapar(op.codigo)}"
          aria-pressed="${activo ? "true" : "false"}"
        >${escapar(op.etiqueta)}</button>
      `;
    })
    .join("");
  return `<div class="chips" role="group" aria-label="${escapar(ariaLabel)}">${botones}</div>`;
}

function renderVistaFinanzas() {
  const contenedor = document.getElementById("app");
  if (!contenedor) {
    return;
  }

  const pacientesMap = mapaPacientes();
  const mes = mesActual();
  const esVistaMes = filtros.periodo === "mes";

  const todasCitasListas = listar("citas").filter((cita) => cita && cita.estado === "listo");
  const sesionesPeriodo = todasCitasListas
    .filter((cita) => {
      if (!perteneceAPeriodo(cita.fecha, filtros.periodo)) {
        return false;
      }
      const paciente = pacientesMap.get(cita.pacienteId);
      return !(paciente && paciente.modalidadCobro === "mensual");
    })
    .sort(ordenarDescendente);

  const pagosDelMes = listar("pagosMensuales").filter((p) => p && p.mes === mes);
  const pagoPorPaciente = new Map();
  for (const pago of pagosDelMes) {
    if (pago.pacienteId) {
      pagoPorPaciente.set(pago.pacienteId, pago);
    }
  }

  const sesionesMesPorPaciente = new Map();
  for (const cita of todasCitasListas) {
    if (cita.fecha && cita.fecha.slice(0, 7) === mes && cita.pacienteId) {
      sesionesMesPorPaciente.set(
        cita.pacienteId,
        (sesionesMesPorPaciente.get(cita.pacienteId) || 0) + 1
      );
    }
  }

  const idsMensuales = new Set();
  for (const paciente of pacientesMap.values()) {
    if ((paciente.estado || "activo") === "activo" && paciente.modalidadCobro === "mensual") {
      idsMensuales.add(paciente.id);
    }
  }
  for (const pago of pagosDelMes) {
    if (pago.pacienteId && pacientesMap.has(pago.pacienteId)) {
      idsMensuales.add(pago.pacienteId);
    }
  }

  const itemsMensuales = Array.from(idsMensuales)
    .map((pacienteId) => {
      const paciente = pacientesMap.get(pacienteId);
      const pago = pagoPorPaciente.get(pacienteId) || null;
      const valor =
        pago && Number(pago.valor) > 0
          ? Math.round(Number(pago.valor))
          : Math.max(0, Math.round(Number(paciente.tarifa) || 0));
      return {
        paciente,
        pago,
        valor,
        pagado: Boolean(pago && pago.pagado),
        sesionesMes: sesionesMesPorPaciente.get(pacienteId) || 0,
      };
    })
    .sort((a, b) =>
      String(a.paciente.nombre || "").localeCompare(String(b.paciente.nombre || ""), "es")
    );

  let total = 0;
  let cobrado = 0;
  let porCobrar = 0;

  for (const cita of sesionesPeriodo) {
    const monto = montoDeCita(cita, pacientesMap.get(cita.pacienteId));
    total += monto;
    if (cita.pagado) {
      cobrado += monto;
    } else {
      porCobrar += monto;
    }
  }

  if (esVistaMes) {
    for (const item of itemsMensuales) {
      total += item.valor;
      if (item.pagado) {
        cobrado += item.valor;
      } else {
        porCobrar += item.valor;
      }
    }
  }

  const sesionesFiltradas = sesionesPeriodo.filter((cita) => {
    if (filtros.cobro === "pagadas") {
      return Boolean(cita.pagado);
    }
    if (filtros.cobro === "pendientes") {
      return !cita.pagado;
    }
    return true;
  });

  const mensualesFiltradas = itemsMensuales.filter((item) => {
    if (filtros.cobro === "pagadas") {
      return item.pagado;
    }
    if (filtros.cobro === "pendientes") {
      return !item.pagado;
    }
    return true;
  });

  const opcionesPeriodo = [
    { codigo: "hoy", etiqueta: "Hoy" },
    { codigo: "semana", etiqueta: "Semana" },
    { codigo: "mes", etiqueta: "Mes" },
  ];
  const opcionesCobro = [
    { codigo: "todas", etiqueta: "Todas" },
    { codigo: "pendientes", etiqueta: "Por cobrar" },
    { codigo: "pagadas", etiqueta: "Pagadas" },
  ];

  const listaHtml =
    sesionesFiltradas.length === 0
      ? `
        <div class="card empty-state">
          <p>No hay sesiones completadas para los filtros seleccionados.</p>
          <a class="btn btn-primary btn-block" href="#inicio">Ir a la Agenda</a>
        </div>
      `
      : sesionesFiltradas
          .map((cita) => {
            const paciente = pacientesMap.get(cita.pacienteId);
            const nombre = escapar(paciente ? paciente.nombre : "Paciente eliminado");
            const fecha = escapar(cita.fecha || "Sin fecha");
            const hora = escapar(formatearHora12h(cita.hora));
            const servicioCodigo = cita.servicio || (paciente ? paciente.servicio : "") || "";
            const servicioTexto = escapar(etiquetaDeServicio(servicioCodigo));
            const badgeServicio = claseBadgeServicioFinanzas(servicioCodigo);
            const monto = escapar(formatearCOP(montoDeCita(cita, paciente)));
            const citaIdEsc = escapar(String(cita.id || ""));

            const badgePago = cita.pagado
              ? `<span class="badge badge--pagada">Pagada${cita.metodoPago ? ` · ${escapar(cita.metodoPago)}` : ""}</span>`
              : `<span class="badge badge--por-cobrar">Por cobrar</span>`;

            const accionesHtml = cita.pagado
              ? `
                <div class="finanzas-item__acciones">
                  <button
                    type="button"
                    class="btn btn-secondary btn-sm btn-block"
                    data-finanzas-desmarcar="${citaIdEsc}"
                  >Desmarcar pago</button>
                </div>
              `
              : `
                <div class="finanzas-item__acciones">
                  ${METODOS_PAGO.map(
                    (metodo) => `
                      <button
                        type="button"
                        class="btn btn-primary btn-sm"
                        data-finanzas-pagar="${citaIdEsc}"
                        data-finanzas-metodo="${escapar(metodo)}"
                      >${escapar(metodo)}</button>
                    `
                  ).join("")}
                </div>
              `;

            return `
              <article class="card finanzas-item">
                <div class="finanzas-item__header">
                  <strong>${nombre}</strong>
                  <span class="paciente-card__tarifa">${monto}</span>
                </div>
                <p class="view-subtitle">${fecha} · ${hora}</p>
                <div class="chips">
                  <span class="${badgeServicio}">${servicioTexto}</span>
                  ${badgePago}
                </div>
                ${accionesHtml}
              </article>
            `;
          })
          .join("");

  const bloqueMensualidadesHtml = esVistaMes
    ? `
      <div class="finanzas-seccion">
        <h3>Mensualidades · ${escapar(etiquetaMes(mes))}</h3>
        ${
          mensualesFiltradas.length === 0
            ? `<p class="view-subtitle">No hay mensualidades para los filtros seleccionados.</p>`
            : mensualesFiltradas
                .map(({ paciente, pago, valor, pagado, sesionesMes }) => {
                  const nombre = escapar(paciente.nombre || "Sin nombre");
                  const servicioTexto = escapar(etiquetaDeServicio(paciente.servicio || ""));
                  const badgeServicio = claseBadgeServicioFinanzas(paciente.servicio || "");
                  const valorEsc = escapar(formatearCOP(valor));
                  const pacIdEsc = escapar(paciente.id);
                  const pagoIdEsc = escapar(pago ? pago.id : "");
                  const badgePago = pagado
                    ? `<span class="badge badge--pagada">Pagada${pago && pago.metodoPago ? ` · ${escapar(pago.metodoPago)}` : ""}</span>`
                    : `<span class="badge badge--por-cobrar">Por cobrar</span>`;
                  const textoSesiones =
                    sesionesMes === 1 ? "1 sesión este mes" : `${sesionesMes} sesiones este mes`;

                  const acciones = pagado
                    ? `
                      <div class="finanzas-item__acciones">
                        <button
                          type="button"
                          class="btn btn-secondary btn-sm btn-block"
                          data-mensual-desmarcar="${pagoIdEsc}"
                        >Desmarcar pago</button>
                      </div>
                    `
                    : `
                      <div class="finanzas-item__acciones">
                        ${METODOS_PAGO.map(
                          (metodo) => `
                            <button
                              type="button"
                              class="btn btn-primary btn-sm"
                              data-mensual-pagar="${pacIdEsc}"
                              data-mensual-mes="${escapar(mes)}"
                              data-mensual-valor="${escapar(String(valor))}"
                              data-mensual-metodo="${escapar(metodo)}"
                            >${escapar(metodo)}</button>
                          `
                        ).join("")}
                      </div>
                    `;

                  return `
                    <article class="card finanzas-item">
                      <div class="finanzas-item__header">
                        <strong>${nombre}</strong>
                        <span class="paciente-card__tarifa">${valorEsc}</span>
                      </div>
                      <p class="view-subtitle">${escapar(textoSesiones)}</p>
                      <div class="chips">
                        <span class="badge badge--mensual">Mensual</span>
                        <span class="${badgeServicio}">${servicioTexto}</span>
                        ${badgePago}
                      </div>
                      ${acciones}
                    </article>
                  `;
                })
                .join("")
        }
      </div>
    `
    : "";

  contenedor.innerHTML = `
    <section class="view">
      <div class="finanzas-resumen" aria-label="Resumen financiero">
        <div class="finanzas-kpi">
          <span class="finanzas-kpi__label">Total</span>
          <strong class="finanzas-kpi__valor">${escapar(formatearCOP(total))}</strong>
        </div>
        <div class="finanzas-kpi finanzas-kpi--ok">
          <span class="finanzas-kpi__label">Cobrado</span>
          <strong class="finanzas-kpi__valor">${escapar(formatearCOP(cobrado))}</strong>
        </div>
        <div class="finanzas-kpi finanzas-kpi--alerta">
          <span class="finanzas-kpi__label">Por cobrar</span>
          <strong class="finanzas-kpi__valor">${escapar(formatearCOP(porCobrar))}</strong>
        </div>
      </div>

      <div class="filtros-bar">
        ${htmlChips(opcionesPeriodo, filtros.periodo, "data-finanzas-periodo", "Filtrar por periodo")}
        ${htmlChips(opcionesCobro, filtros.cobro, "data-finanzas-cobro", "Filtrar por estado de cobro")}
      </div>

      ${bloqueMensualidadesHtml}

      <div class="finanzas-seccion">
        <h3>Sesiones por visita</h3>
        <div class="pacientes-lista">
          ${listaHtml}
        </div>
      </div>
    </section>
  `;
}

function registrarEventosFinanzas() {
  document.addEventListener("click", (evento) => {
    const chipPeriodo = evento.target.closest("[data-finanzas-periodo]");
    if (chipPeriodo) {
      const nuevo = chipPeriodo.getAttribute("data-finanzas-periodo");
      if (nuevo === "hoy" || nuevo === "semana" || nuevo === "mes") {
        filtros.periodo = nuevo;
        renderVistaFinanzas();
      }
      return;
    }

    const chipCobro = evento.target.closest("[data-finanzas-cobro]");
    if (chipCobro) {
      const nuevo = chipCobro.getAttribute("data-finanzas-cobro");
      if (nuevo === "todas" || nuevo === "pendientes" || nuevo === "pagadas") {
        filtros.cobro = nuevo;
        renderVistaFinanzas();
      }
      return;
    }

    const botonPagar = evento.target.closest("[data-finanzas-pagar]");
    if (botonPagar) {
      const citaId = botonPagar.getAttribute("data-finanzas-pagar") || "";
      const metodoPago = botonPagar.getAttribute("data-finanzas-metodo") || "";
      if (!citaId || !metodoPago) {
        return;
      }
      const cita = obtener("citas", citaId);
      if (!cita) {
        window.alert("La cita ya no existe o fue eliminada.");
        renderVistaFinanzas();
        return;
      }
      const actualizada = crearCita({
        ...cita,
        pagado: true,
        metodoPago,
        fechaPago: fechaHoy(),
        creadoEn: cita.creadoEn,
      });
      if (!guardar("citas", actualizada)) {
        window.alert("No se pudo registrar el pago. Intenta de nuevo.");
        return;
      }
      renderVistaFinanzas();
      return;
    }

    const botonDesmarcar = evento.target.closest("[data-finanzas-desmarcar]");
    if (botonDesmarcar) {
      const citaId = botonDesmarcar.getAttribute("data-finanzas-desmarcar") || "";
      if (!citaId) {
        return;
      }
      const cita = obtener("citas", citaId);
      if (!cita) {
        window.alert("La cita ya no existe o fue eliminada.");
        renderVistaFinanzas();
        return;
      }
      const actualizada = crearCita({
        ...cita,
        pagado: false,
        metodoPago: "",
        fechaPago: "",
        creadoEn: cita.creadoEn,
      });
      if (!guardar("citas", actualizada)) {
        window.alert("No se pudo actualizar el estado del pago. Intenta de nuevo.");
        return;
      }
      renderVistaFinanzas();
      return;
    }

    const botonMensualPagar = evento.target.closest("[data-mensual-pagar]");
    if (botonMensualPagar) {
      const pacienteId = botonMensualPagar.getAttribute("data-mensual-pagar") || "";
      const mes = botonMensualPagar.getAttribute("data-mensual-mes") || mesActual();
      const valor = Number(botonMensualPagar.getAttribute("data-mensual-valor") || 0);
      const metodoPago = botonMensualPagar.getAttribute("data-mensual-metodo") || "";
      if (!pacienteId || !metodoPago) {
        return;
      }
      const paciente = obtener("pacientes", pacienteId);
      if (!paciente) {
        window.alert("El paciente ya no existe o fue eliminado.");
        renderVistaFinanzas();
        return;
      }
      const existente = listar("pagosMensuales").find(
        (p) => p && p.pacienteId === pacienteId && p.mes === mes
      );
      const registro = crearPagoMensual({
        ...(existente || {}),
        id: existente ? existente.id : undefined,
        creadoEn: existente ? existente.creadoEn : undefined,
        pacienteId,
        mes,
        valor: Number.isFinite(valor) && valor >= 0 ? Math.round(valor) : 0,
        pagado: true,
        metodoPago,
        fechaPago: fechaHoy(),
      });
      if (!guardar("pagosMensuales", registro)) {
        window.alert("No se pudo registrar el pago mensual. Intenta de nuevo.");
        return;
      }
      renderVistaFinanzas();
      return;
    }

    const botonMensualDesmarcar = evento.target.closest("[data-mensual-desmarcar]");
    if (botonMensualDesmarcar) {
      const pagoId = botonMensualDesmarcar.getAttribute("data-mensual-desmarcar") || "";
      if (!pagoId) {
        return;
      }
      const existente = obtener("pagosMensuales", pagoId);
      if (!existente) {
        window.alert("El registro de mensualidad ya no existe.");
        renderVistaFinanzas();
        return;
      }
      const actualizado = crearPagoMensual({
        ...existente,
        pagado: false,
        metodoPago: "",
        fechaPago: "",
        creadoEn: existente.creadoEn,
      });
      if (!guardar("pagosMensuales", actualizado)) {
        window.alert("No se pudo actualizar la mensualidad. Intenta de nuevo.");
        return;
      }
      renderVistaFinanzas();
    }
  });
}

/**
 * Inicializa los listeners delegados y registra la vista #finanzas en el enrutador.
 */
export function iniciarModuloFinanzas() {
  if (iniciado) {
    return;
  }
  iniciado = true;
  registrarEventosFinanzas();

  registrarVista("finanzas", {
    titulo: "Finanzas",
    render() {
      renderVistaFinanzas();
    },
  });
}
