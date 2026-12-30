/* Módulo de Pacientes: lista con búsqueda y filtros, formulario CRUD, ficha y delegación a valoraciones. */

import { registrarVista } from "../../router.js";
import { crearPaciente } from "../../store/models.js";
import { eliminar, guardar, listar, obtener } from "../../store/storage.js";
import { renderRutaEvolucion } from "../evoluciones/index.js";
import { renderRutaValoracion } from "../valoraciones/index.js";
import {
  validarBarrio,
  validarDireccionCO,
  validarHoraLaboral,
  validarNombre,
  validarTarifa,
  validarTelefonoCO,
  validarTextoOpcional,
} from "../../utils/validate.js";
import {
  filtrarPacientes,
  htmlFichaPaciente,
  htmlFormularioPaciente,
  htmlListaPacientes,
  htmlPacienteNoEncontrado,
  htmlTarjetasPacientes,
} from "./ui.js";

const filtros = {
  busqueda: "",
  estado: "activo",
};

let eventosRegistrados = false;

function actualizarListadoEnDOM() {
  const listaContenedor = document.getElementById("pacientes-lista");
  if (!listaContenedor) {
    return;
  }
  const filtrados = filtrarPacientes(listar("pacientes"), filtros);
  listaContenedor.innerHTML = htmlTarjetasPacientes(filtrados, filtros);
}

function actualizarChipsActivos() {
  const chips = document.querySelectorAll("[data-paciente-estado]");
  chips.forEach((chip) => {
    const activo = chip.getAttribute("data-paciente-estado") === filtros.estado;
    chip.classList.toggle("is-active", activo);
    chip.setAttribute("aria-pressed", activo ? "true" : "false");
  });
}

function mostrarErrorFormulario(mensaje) {
  const errorEl = document.getElementById("paciente-form-error");
  if (!errorEl) {
    return;
  }
  errorEl.textContent = mensaje;
  errorEl.hidden = !mensaje;
}

function registrarEventosDelegados() {
  if (eventosRegistrados) {
    return;
  }
  eventosRegistrados = true;

  document.addEventListener("input", (evento) => {
    const input = evento.target.closest("[data-paciente-busqueda]");
    if (!input) {
      return;
    }
    filtros.busqueda = input.value;
    actualizarListadoEnDOM();
  });

  document.addEventListener("click", (evento) => {
    const chip = evento.target.closest("[data-paciente-estado]");
    if (chip) {
      filtros.estado = chip.getAttribute("data-paciente-estado") || "activo";
      actualizarChipsActivos();
      actualizarListadoEnDOM();
      return;
    }

    const botonEliminar = evento.target.closest("[data-paciente-eliminar]");
    if (botonEliminar) {
      const id = botonEliminar.getAttribute("data-paciente-eliminar");
      if (!id) {
        return;
      }
      const paciente = obtener("pacientes", id);
      const nombre = paciente && paciente.nombre ? `"${paciente.nombre}"` : "este paciente";
      const confirmado = confirm(
        `¿Eliminar a ${nombre}? También se eliminarán sus valoraciones asociadas.`
      );
      if (!confirmado) {
        return;
      }
      const eliminado = eliminar("pacientes", id);
      if (!eliminado) {
        window.alert("No se pudo eliminar el paciente. Intenta de nuevo.");
        return;
      }
      window.location.hash = "#pacientes";
    }
  });

  document.addEventListener("submit", (evento) => {
    const form = evento.target.closest("[data-paciente-form]");
    if (!form) {
      return;
    }
    evento.preventDefault();

    const limpiarInvalidos = [
      "#pac-nombre",
      "#pac-telefono",
      "#pac-zona",
      "#pac-direccion",
      "#pac-tarifa",
      "#pac-hora-fija",
      "#pac-diagnostico",
      "#pac-objetivo",
    ];
    for (const sel of limpiarInvalidos) {
      const el = form.querySelector(sel);
      if (el) {
        el.removeAttribute("aria-invalid");
      }
    }

    const reportarError = (selector, mensaje) => {
      mostrarErrorFormulario(mensaje);
      const campo = form.querySelector(selector);
      if (campo) {
        campo.setAttribute("aria-invalid", "true");
        campo.focus();
        campo.scrollIntoView({ block: "center" });
      }
    };

    const datosForm = new FormData(form);
    const vNombre = validarNombre(datosForm.get("nombre"));
    if (!vNombre.valido) {
      reportarError("#pac-nombre", vNombre.error);
      return;
    }

    const idExistente = form.getAttribute("data-paciente-id") || "";
    const existente = idExistente ? obtener("pacientes", idExistente) : null;
    if (idExistente && !existente) {
      mostrarErrorFormulario("El paciente ya no existe o fue eliminado.");
      return;
    }

    const vTelefono = validarTelefonoCO(datosForm.get("telefono"));
    if (!vTelefono.valido) {
      reportarError("#pac-telefono", vTelefono.error);
      return;
    }

    const vZona = validarBarrio(datosForm.get("zona"));
    if (!vZona.valido) {
      reportarError("#pac-zona", vZona.error);
      return;
    }

    const vDireccion = validarDireccionCO(datosForm.get("direccion"));
    if (!vDireccion.valido) {
      reportarError("#pac-direccion", vDireccion.error);
      return;
    }

    const vTarifa = validarTarifa(datosForm.get("tarifa"), "La tarifa");
    if (!vTarifa.valido) {
      reportarError("#pac-tarifa", vTarifa.error);
      return;
    }

    const diasFijos = datosForm
      .getAll("diasFijos")
      .map((d) => Number(d))
      .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);

    const horaFijaCruda = String(datosForm.get("horaFija") || "").trim();
    const vHora = validarHoraLaboral(horaFijaCruda, { requerida: diasFijos.length > 0 });
    if (!vHora.valido) {
      reportarError("#pac-hora-fija", vHora.error);
      return;
    }
    if (vHora.valor && diasFijos.length === 0) {
      mostrarErrorFormulario("Si defines una hora habitual, selecciona al menos un día.");
      return;
    }

    const vDiagnostico = validarTextoOpcional(datosForm.get("diagnostico"), {
      etiqueta: "El diagnóstico",
      max: 400,
    });
    if (!vDiagnostico.valido) {
      reportarError("#pac-diagnostico", vDiagnostico.error);
      return;
    }

    const vObjetivo = validarTextoOpcional(datosForm.get("objetivo"), {
      etiqueta: "El objetivo",
      max: 400,
    });
    if (!vObjetivo.valido) {
      reportarError("#pac-objetivo", vObjetivo.error);
      return;
    }

    const paciente = crearPaciente({
      ...(existente || {}),
      id: existente ? existente.id : undefined,
      creadoEn: existente ? existente.creadoEn : undefined,
      nombre: vNombre.valor,
      telefono: vTelefono.valor,
      zona: vZona.valor,
      direccion: vDireccion.valor,
      diagnostico: vDiagnostico.valor,
      objetivo: vObjetivo.valor,
      tarifa: vTarifa.valor,
      servicio: String(datosForm.get("servicio") || ""),
      estado: String(datosForm.get("estado") || "activo"),
      modalidadCobro: String(datosForm.get("modalidadCobro") || "sesion"),
      diasFijos,
      horaFija: vHora.valor,
    });

    const guardado = guardar("pacientes", paciente);
    if (!guardado) {
      mostrarErrorFormulario("No se pudo guardar el paciente. Intenta de nuevo.");
      return;
    }

    window.location.hash = `#pacientes/${encodeURIComponent(guardado.id)}`;
  });
}

/**
 * Inicializa el módulo de pacientes, registra eventos delegados y la vista #pacientes.
 * Delega las rutas #pacientes/ID/valoracion/... al módulo de valoraciones.
 */
export function iniciarModuloPacientes() {
  registrarEventosDelegados();

  registrarVista("pacientes", {
    titulo: "Pacientes",
    render(params = []) {
      const contenedor = document.getElementById("app");
      if (!contenedor) {
        return;
      }

      if (params.length >= 2 && params[1] === "valoracion") {
        const paciente = obtener("pacientes", params[0]);
        renderRutaValoracion(paciente, params.slice(2));
        return;
      }

      if (params.length >= 2 && params[1] === "evolucion") {
        const paciente = obtener("pacientes", params[0]);
        renderRutaEvolucion(paciente, params.slice(2));
        return;
      }

      const tituloEl = document.getElementById("app-titulo");

      if (params.length === 0) {
        if (tituloEl) {
          tituloEl.textContent = "Pacientes";
        }
        contenedor.innerHTML = htmlListaPacientes(listar("pacientes"), filtros);
        return;
      }

      if (params[0] === "nuevo") {
        if (tituloEl) {
          tituloEl.textContent = "Nuevo paciente";
        }
        contenedor.innerHTML = htmlFormularioPaciente(null);
        return;
      }

      const paciente = obtener("pacientes", params[0]);
      if (!paciente) {
        if (tituloEl) {
          tituloEl.textContent = "Paciente no encontrado";
        }
        contenedor.innerHTML = htmlPacienteNoEncontrado();
        return;
      }

      if (params[1] === "editar") {
        if (tituloEl) {
          tituloEl.textContent = "Editar paciente";
        }
        contenedor.innerHTML = htmlFormularioPaciente(paciente);
        return;
      }

      if (tituloEl) {
        tituloEl.textContent = "Ficha de paciente";
      }
      contenedor.innerHTML = htmlFichaPaciente(paciente);
    },
  });
}
