/* Módulo de Pacientes: lista con búsqueda y filtros, formulario CRUD, ficha y delegación a valoraciones. */

import { registrarVista } from "../../router.js";
import { crearPaciente } from "../../store/models.js";
import { eliminar, guardar, listar, obtener } from "../../store/storage.js";
import { renderRutaEvolucion } from "../evoluciones/index.js";
import { renderRutaValoracion } from "../valoraciones/index.js";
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

    const campoNombre = form.querySelector("#pac-nombre");
    const campoTarifa = form.querySelector("#pac-tarifa");
    if (campoNombre) {
      campoNombre.removeAttribute("aria-invalid");
    }
    if (campoTarifa) {
      campoTarifa.removeAttribute("aria-invalid");
    }

    const datosForm = new FormData(form);
    const nombre = String(datosForm.get("nombre") || "").trim();
    if (!nombre) {
      mostrarErrorFormulario("El nombre del paciente es obligatorio.");
      if (campoNombre) {
        campoNombre.setAttribute("aria-invalid", "true");
        campoNombre.focus();
      }
      return;
    }

    const idExistente = form.getAttribute("data-paciente-id") || "";
    const existente = idExistente ? obtener("pacientes", idExistente) : null;
    if (idExistente && !existente) {
      mostrarErrorFormulario("El paciente ya no existe o fue eliminado.");
      return;
    }

    const tarifaTexto = String(datosForm.get("tarifa") || "").trim();
    const tarifaNumero = tarifaTexto === "" ? 0 : Number(tarifaTexto);
    if (!Number.isFinite(tarifaNumero) || tarifaNumero < 0) {
      mostrarErrorFormulario("La tarifa debe ser un número mayor o igual a 0.");
      if (campoTarifa) {
        campoTarifa.setAttribute("aria-invalid", "true");
        campoTarifa.focus();
        campoTarifa.scrollIntoView({ block: "center" });
      }
      return;
    }

    const diasFijos = datosForm
      .getAll("diasFijos")
      .map((d) => Number(d))
      .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);

    const paciente = crearPaciente({
      ...(existente || {}),
      id: existente ? existente.id : undefined,
      creadoEn: existente ? existente.creadoEn : undefined,
      nombre,
      telefono: String(datosForm.get("telefono") || ""),
      zona: String(datosForm.get("zona") || ""),
      direccion: String(datosForm.get("direccion") || ""),
      diagnostico: String(datosForm.get("diagnostico") || ""),
      objetivo: String(datosForm.get("objetivo") || ""),
      tarifa: Math.round(tarifaNumero),
      servicio: String(datosForm.get("servicio") || ""),
      estado: String(datosForm.get("estado") || "activo"),
      modalidadCobro: String(datosForm.get("modalidadCobro") || "sesion"),
      diasFijos,
      horaFija: String(datosForm.get("horaFija") || ""),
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
