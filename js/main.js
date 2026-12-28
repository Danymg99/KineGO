/* Punto de entrada principal de APP FISIO: registra vistas base, módulos y arranca el router. */

import { registrarVista, iniciarRouter } from "./router.js";
import { iniciarModuloPacientes } from "./modules/pacientes/index.js";
import { iniciarModuloValoraciones } from "./modules/valoraciones/index.js";
import { fechaHoy } from "./utils/dates.js";
import { escapar } from "./utils/dom.js";
import { formatearCOP } from "./utils/format.js";

/**
 * Registra las vistas base placeholder de Inicio y Finanzas para Fase 0.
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
          <div class="card view-placeholder">
            <span class="badge">Fase 0</span>
            <h2 class="view-title">APP FISIO</h2>
            <p class="view-subtitle">Esqueleto móvil-primero listo. Fecha local: ${escapar(fechaHoy())}.</p>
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
  registrarVistasBase();
  iniciarModuloPacientes();
  iniciarModuloValoraciones();
  iniciarRouter();
}

iniciarApp();
