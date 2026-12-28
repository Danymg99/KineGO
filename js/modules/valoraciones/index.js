/* Esqueleto del módulo Valoraciones (Fase 2). Expone las firmas del contrato sin lógica de negocio aún. */

import { escapar } from "../../utils/dom.js";
import { etiquetaDeServicio } from "../../store/models.js";

/**
 * Devuelve el fragmento HTML del bloque de valoraciones dentro de la ficha de un paciente.
 * @param {object|null} paciente
 * @returns {string}
 */
export function htmlBloqueValoraciones(paciente) {
  if (!paciente) {
    return "";
  }
  const servicio = escapar(etiquetaDeServicio(paciente.servicio));
  return `
    <section class="card view-placeholder">
      <h3 class="view-title">Valoraciones</h3>
      <p class="view-subtitle">Servicio: ${servicio}. Módulo pendiente de Fase 2.</p>
    </section>
  `;
}

/**
 * Renderiza la ruta delegada #pacientes/ID/valoracion/...
 * @param {object|null} paciente
 * @param {Array<string>} [params=[]]
 */
export function renderRutaValoracion(paciente, params = []) {
  const contenedor = document.getElementById("app");
  if (!contenedor) {
    return;
  }

  if (!paciente) {
    contenedor.innerHTML = `
      <section class="view">
        <div class="card empty-state">
          <h2 class="view-title">Paciente no encontrado</h2>
          <a class="btn btn-secondary" href="#pacientes">Volver a pacientes</a>
        </div>
      </section>
    `;
    return;
  }

  const subruta = params.length > 0 ? escapar(params.join("/")) : "nueva";
  contenedor.innerHTML = `
    <section class="view">
      <div class="card view-placeholder">
        <h2 class="view-title">Valoración de ${escapar(paciente.nombre || "paciente")}</h2>
        <p class="view-subtitle">Subruta: ${subruta}. Esqueleto listo (Fase 0).</p>
        <a class="btn btn-secondary" href="#pacientes">Volver a pacientes</a>
      </div>
    </section>
  `;
}

/**
 * Inicializa listeners delegados del módulo de valoraciones en document.
 */
export function iniciarModuloValoraciones() {
  // Reservado para eventos delegados en Fase 2.
}
