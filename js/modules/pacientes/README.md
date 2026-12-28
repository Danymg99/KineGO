<!-- Módulo Pacientes (Fase 1): listado, búsqueda, alta, edición y eliminación con confirmación. -->
# Módulo `pacientes`

Reservado para la implementación de la Fase 1.

- Punto de entrada: `index.js` → `iniciarModuloPacientes()`.
- Rutas:
  - `#pacientes`
  - `#pacientes/nuevo`
  - `#pacientes/:id`
  - `#pacientes/:id/editar`
  - `#pacientes/:id/valoracion/...` → delega en `renderRutaValoracion(paciente, params)` del módulo `valoraciones`.
- Ver firmas completas en [`docs/contratos.md`](../../../docs/contratos.md).
