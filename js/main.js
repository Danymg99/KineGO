/* Punto de entrada principal de KineGo: registra vistas base, respaldos JSON, módulos y router. */

import { registrarVista, iniciarRouter } from "./router.js";
import { iniciarModuloAgenda, htmlBloqueAgendaInicio } from "./modules/agenda/index.js";
import { iniciarModuloEvoluciones } from "./modules/evoluciones/index.js";
import { iniciarModuloFinanzas } from "./modules/finanzas/index.js";
import { iniciarModuloPacientes } from "./modules/pacientes/index.js";
import { iniciarModuloValoraciones } from "./modules/valoraciones/index.js";
import { exportarRespaldo, importarRespaldo } from "./store/backup.js";
import { listar } from "./store/storage.js";
import { fechaHoy } from "./utils/dates.js";
import { escapar } from "./utils/dom.js";

const MAX_BYTES_RESPALDO = 5 * 1024 * 1024;
let eventosRespaldoRegistrados = false;

function mostrarMensajeRespaldo(html, esError = false) {
  const contenedor = document.getElementById("respaldo-mensaje");
  if (!contenedor) {
    return;
  }
  contenedor.setAttribute("role", esError ? "alert" : "status");
  contenedor.className = esError ? "form-error" : "form-ok";
  contenedor.innerHTML = html;
  contenedor.hidden = false;
}

function descargarRespaldoJSON() {
  const datos = exportarRespaldo();
  const contenido = JSON.stringify(datos, null, 2);
  const blob = new Blob([contenido], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = `kinego-respaldo-${fechaHoy()}.json`;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  URL.revokeObjectURL(url);
  mostrarMensajeRespaldo(
    `Respaldo exportado (${escapar(datos.pacientes.length)} pacientes, ${escapar(datos.valoraciones.length)} valoraciones).`
  );
}

function registrarEventosRespaldo() {
  if (eventosRespaldoRegistrados) {
    return;
  }
  eventosRespaldoRegistrados = true;

  document.addEventListener("click", (evento) => {
    if (evento.target.closest("[data-respaldo-exportar]")) {
      descargarRespaldoJSON();
      return;
    }

    if (evento.target.closest("[data-respaldo-importar]")) {
      const input = document.getElementById("respaldo-archivo");
      if (input) {
        input.click();
      }
    }
  });

  document.addEventListener("change", (evento) => {
    const input = evento.target.closest("#respaldo-archivo");
    if (!input || !input.files || input.files.length === 0) {
      return;
    }

    const archivo = input.files[0];
    if (archivo.size > MAX_BYTES_RESPALDO) {
      mostrarMensajeRespaldo("El archivo supera el límite permitido de 5 MB.", true);
      input.value = "";
      return;
    }
    const lector = new FileReader();

    lector.onload = () => {
      try {
        const objeto = JSON.parse(String(lector.result || ""));
        const resultado = importarRespaldo(objeto);
        if (resultado.ok) {
          const version = resultado.versionOriginal !== null ? `v${resultado.versionOriginal}` : "desconocida";
          const avisoCopia = resultado.copiaPreviaGuardada
            ? "Se guardó copia previa de seguridad."
            : "Aviso: no se pudo guardar la copia previa de seguridad (espacio insuficiente).";
          mostrarMensajeRespaldo(
            `Respaldo importado correctamente desde esquema ${escapar(version)}. ${escapar(avisoCopia)}`
          );
        } else {
          const listaErrores = resultado.errores
            .map((err) => `<li>${escapar(err)}</li>`)
            .join("");
          mostrarMensajeRespaldo(
            `<strong>No se pudo importar el respaldo:</strong><ul>${listaErrores}</ul>`,
            true
          );
        }
      } catch {
        mostrarMensajeRespaldo("El archivo seleccionado no contiene un JSON válido.", true);
      } finally {
        input.value = "";
      }
    };

    lector.onerror = () => {
      mostrarMensajeRespaldo("No se pudo leer el archivo seleccionado.", true);
      input.value = "";
    };

    lector.readAsText(archivo, "UTF-8");
  });
}

/**
 * Registra las vistas base de Inicio (solo agenda) y Respaldo (exportar/importar JSON).
 */
function registrarVistasBase() {
  registrarVista("inicio", {
    titulo: "Inicio",
    render() {
      const contenedor = document.getElementById("app");
      if (!contenedor) {
        return;
      }
      contenedor.innerHTML = `
        <section class="view">
          ${htmlBloqueAgendaInicio()}
        </section>
      `;
    },
  });

  registrarVista("respaldo", {
    titulo: "Respaldo",
    render() {
      const contenedor = document.getElementById("app");
      if (!contenedor) {
        return;
      }
      const totalPacientes = listar("pacientes").length;
      const totalValoraciones = listar("valoraciones").length;
      const totalCitas = listar("citas").length;
      const totalMensualidades = listar("pagosMensuales").length;
      const totalEvoluciones = listar("evoluciones").length;

      contenedor.innerHTML = `
        <section class="view">
          <div class="card form-stack">
            <h2 class="view-title">Respaldo de datos</h2>
            <p class="view-subtitle">Guarda una copia en JSON en tu dispositivo o restaura un respaldo anterior (compatible con v1, v2, v3, v4 y v5).</p>
            <div class="acciones-fila">
              <button type="button" class="btn btn-primary btn-block" data-respaldo-exportar>Exportar respaldo JSON</button>
              <button type="button" class="btn btn-secondary btn-block" data-respaldo-importar>Importar respaldo JSON</button>
            </div>
            <input id="respaldo-archivo" type="file" accept=".json,application/json" hidden>
            <div id="respaldo-mensaje" role="status" hidden></div>
          </div>

          <div class="card form-stack">
            <h3 class="view-title">Datos guardados en este dispositivo</h3>
            <div class="ficha-datos">
              <div class="ficha-dato">
                <span class="ficha-dato__label">Pacientes</span>
                <span class="ficha-dato__valor">${escapar(totalPacientes)}</span>
              </div>
              <div class="ficha-dato">
                <span class="ficha-dato__label">Valoraciones</span>
                <span class="ficha-dato__valor">${escapar(totalValoraciones)}</span>
              </div>
              <div class="ficha-dato">
                <span class="ficha-dato__label">Citas registradas</span>
                <span class="ficha-dato__valor">${escapar(totalCitas)}</span>
              </div>
              <div class="ficha-dato">
                <span class="ficha-dato__label">Mensualidades</span>
                <span class="ficha-dato__valor">${escapar(totalMensualidades)}</span>
              </div>
              <div class="ficha-dato">
                <span class="ficha-dato__label">Evoluciones</span>
                <span class="ficha-dato__valor">${escapar(totalEvoluciones)}</span>
              </div>
            </div>
          </div>
        </section>
      `;
    },
  });
}

function evitarCambioNumeroConRueda() {
  document.addEventListener(
    "wheel",
    () => {
      const activo = document.activeElement;
      if (activo && activo.tagName === "INPUT" && activo.type === "number") {
        activo.blur();
      }
    },
    { passive: true }
  );
}

function registrarServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    return;
  }
  const esLocal =
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1";
  if (window.location.protocol !== "https:" && !esLocal) {
    return;
  }
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      /* En entornos sin soporte de SW la app sigue funcionando con normalidad. */
    });
  });
}

function iniciarApp() {
  evitarCambioNumeroConRueda();
  registrarEventosRespaldo();
  registrarVistasBase();
  iniciarModuloAgenda();
  iniciarModuloEvoluciones();
  iniciarModuloFinanzas();
  iniciarModuloPacientes();
  iniciarModuloValoraciones();
  iniciarRouter();
  registrarServiceWorker();
}

iniciarApp();
