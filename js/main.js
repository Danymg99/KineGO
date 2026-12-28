/* Punto de entrada principal de APP FISIO: registra vistas base, respaldos JSON, módulos y router. */

import { registrarVista, iniciarRouter } from "./router.js";
import { iniciarModuloPacientes } from "./modules/pacientes/index.js";
import { iniciarModuloValoraciones } from "./modules/valoraciones/index.js";
import { exportarRespaldo, importarRespaldo } from "./store/backup.js";
import { fechaHoy } from "./utils/dates.js";
import { escapar } from "./utils/dom.js";
import { formatearCOP } from "./utils/format.js";

let eventosRespaldoRegistrados = false;

function mostrarMensajeRespaldo(html, esError = false) {
  const contenedor = document.getElementById("respaldo-mensaje");
  if (!contenedor) {
    return;
  }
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
  enlace.download = `app-fisio-respaldo-${fechaHoy()}.json`;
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
    const lector = new FileReader();

    lector.onload = () => {
      try {
        const objeto = JSON.parse(String(lector.result || ""));
        const resultado = importarRespaldo(objeto);
        if (resultado.ok) {
          const version = resultado.versionOriginal !== null ? `v${resultado.versionOriginal}` : "desconocida";
          mostrarMensajeRespaldo(
            `Respaldo importado correctamente desde esquema ${escapar(version)}. Se guardó copia previa de seguridad.`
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
 * Registra las vistas base de Inicio (con respaldo JSON) y Finanzas.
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
          <div class="card">
            <h2 class="view-title">Bienvenido a APP FISIO</h2>
            <p class="view-subtitle">Gestión móvil de pacientes y valoraciones. Fecha local: ${escapar(fechaHoy())}.</p>
          </div>

          <div class="card">
            <h3>Respaldo de datos</h3>
            <p class="view-subtitle">Guarda una copia en JSON o restaura un respaldo anterior (compatible con v1 y v2).</p>
            <div class="acciones-fila">
              <button type="button" class="btn btn-primary btn-block" data-respaldo-exportar>Exportar respaldo JSON</button>
              <button type="button" class="btn btn-secondary btn-block" data-respaldo-importar>Importar respaldo JSON</button>
            </div>
            <input id="respaldo-archivo" type="file" accept=".json,application/json" hidden>
            <div id="respaldo-mensaje" role="status" hidden></div>
          </div>
        </section>
      `;
    },
  });

  registrarVista("finanzas", {
    titulo: "Finanzas",
    render() {
      const contenedor = document.getElementById("app");
      if (!contenedor) {
        return;
      }
      contenedor.innerHTML = `
        <section class="view">
          <div class="card view-placeholder">
            <h2 class="view-title">Finanzas</h2>
            <p class="view-subtitle">Vista pendiente de fases posteriores. Total inicial: ${escapar(formatearCOP(0))}.</p>
          </div>
        </section>
      `;
    },
  });
}

function iniciarApp() {
  registrarEventosRespaldo();
  registrarVistasBase();
  iniciarModuloPacientes();
  iniciarModuloValoraciones();
  iniciarRouter();
}

iniciarApp();
