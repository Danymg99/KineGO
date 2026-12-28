/* Esqueleto del módulo Pacientes (Fase 1). Registra la vista #pacientes sin lógica de negocio aún. */

import { registrarVista } from "../../router.js";
import { obtener } from "../../store/storage.js";
import { escapar } from "../../utils/dom.js";
import { renderRutaValoracion } from "../valoraciones/index.js";

/**
 * Inicializa el módulo de pacientes y registra la ruta #pacientes.
 * Delega las rutas #pacientes/ID/valoracion/... al módulo de valoraciones.
 */
export function iniciarModuloPacientes() {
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

      const detalle = params.length > 0 ? `Ruta: #pacientes/${escapar(params.join("/"))}` : "Listado pendiente de Fase 1.";
      contenedor.innerHTML = `
        <section class="view">
          <div class="card view-placeholder">
            <h2 class="view-title">Pacientes</h2>
            <p class="view-subtitle">Esqueleto listo (Fase 0). ${detalle}</p>
          </div>
        </section>
      `;
    },
  });
}
