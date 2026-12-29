/* Único módulo autorizado para leer y escribir en localStorage. Maneja versionado y migraciones. */

const CLAVE_DATOS = "app_fisio_datos";
const CLAVE_COPIA_PREVIA = "app_fisio_copia_previa";
const COLECCIONES_VALIDAS = new Set(["pacientes", "valoraciones", "citas", "pagosMensuales", "evoluciones"]);

/**
 * Versión actual del esquema de datos persistidos.
 */
export const VERSION_ESQUEMA = 5;

/**
 * Devuelve la estructura vacía correspondiente a la versión actual del esquema.
 * @returns {{ schemaVersion: number, pacientes: Array<object>, valoraciones: Array<object>, citas: Array<object>, pagosMensuales: Array<object>, evoluciones: Array<object> }}
 */
export function datosVacios() {
  return {
    schemaVersion: VERSION_ESQUEMA,
    pacientes: [],
    valoraciones: [],
    citas: [],
    pagosMensuales: [],
    evoluciones: [],
  };
}

function esObjetoPlano(valor) {
  return Boolean(valor) && typeof valor === "object" && !Array.isArray(valor);
}

function clonarPaciente(paciente) {
  const clon = { ...paciente };
  if (typeof clon.servicio !== "string") {
    clon.servicio = "";
  }
  clon.modalidadCobro = clon.modalidadCobro === "mensual" ? "mensual" : "sesion";
  if (Array.isArray(clon.diasFijos)) {
    const set = new Set();
    for (const d of clon.diasFijos) {
      const n = Number(d);
      if (Number.isInteger(n) && n >= 0 && n <= 6) {
        set.add(n);
      }
    }
    clon.diasFijos = Array.from(set);
  } else {
    clon.diasFijos = [];
  }
  clon.horaFija = typeof clon.horaFija === "string" ? clon.horaFija : "";
  return clon;
}

function clonarValoracion(valoracion) {
  const clon = { ...valoracion };
  if (esObjetoPlano(clon.datos)) {
    clon.datos = { ...clon.datos };
  } else {
    clon.datos = {};
  }
  return clon;
}

function clonarCita(cita) {
  const clon = { ...cita };
  const valorNumero = Number(clon.valor);
  clon.pacienteId = typeof clon.pacienteId === "string" ? clon.pacienteId : "";
  clon.servicio = typeof clon.servicio === "string" ? clon.servicio : "";
  clon.fecha = typeof clon.fecha === "string" ? clon.fecha : "";
  clon.hora = typeof clon.hora === "string" ? clon.hora : "";
  clon.duracion = typeof clon.duracion === "string" ? clon.duracion : "";
  clon.modalidad = typeof clon.modalidad === "string" ? clon.modalidad : "";
  clon.valor = Number.isFinite(valorNumero) && valorNumero >= 0 ? Math.round(valorNumero) : 0;
  clon.notas = typeof clon.notas === "string" ? clon.notas : "";
  clon.estado = typeof clon.estado === "string" ? clon.estado : "pendiente";
  clon.pagado = Boolean(clon.pagado);
  clon.metodoPago = typeof clon.metodoPago === "string" ? clon.metodoPago : "";
  clon.fechaPago = typeof clon.fechaPago === "string" ? clon.fechaPago : "";
  clon.origenFijoFecha = typeof clon.origenFijoFecha === "string" ? clon.origenFijoFecha : "";
  return clon;
}

function clonarPagoMensual(pago) {
  const clon = { ...pago };
  const valorNumero = Number(clon.valor);
  clon.pacienteId = typeof clon.pacienteId === "string" ? clon.pacienteId : "";
  clon.mes = typeof clon.mes === "string" ? clon.mes : "";
  clon.valor = Number.isFinite(valorNumero) && valorNumero >= 0 ? Math.round(valorNumero) : 0;
  clon.pagado = Boolean(clon.pagado);
  clon.metodoPago = typeof clon.metodoPago === "string" ? clon.metodoPago : "";
  clon.fechaPago = typeof clon.fechaPago === "string" ? clon.fechaPago : "";
  return clon;
}

function clonarEvolucion(evolucion) {
  const clon = { ...evolucion };
  clon.pacienteId = typeof clon.pacienteId === "string" ? clon.pacienteId : "";
  clon.citaId = typeof clon.citaId === "string" ? clon.citaId : "";
  clon.servicio = typeof clon.servicio === "string" ? clon.servicio : "";
  clon.fecha = typeof clon.fecha === "string" ? clon.fecha : "";
  if (clon.dolorEva !== undefined && clon.dolorEva !== null && String(clon.dolorEva).trim() !== "") {
    const n = Number(clon.dolorEva);
    clon.dolorEva = Number.isFinite(n) && n >= 0 && n <= 10 ? n : "";
  } else {
    clon.dolorEva = "";
  }
  clon.resumen = typeof clon.resumen === "string" ? clon.resumen : "";
  clon.planProxima = typeof clon.planProxima === "string" ? clon.planProxima : "";
  return clon;
}

/**
 * Migra un objeto de datos desde una versión anterior (v1, v2, v3 o v4) hasta VERSION_ESQUEMA (v5).
 * No muta el objeto original de entrada.
 * @param {unknown} crudo
 * @returns {{ schemaVersion: number, pacientes: Array<object>, valoraciones: Array<object>, citas: Array<object>, pagosMensuales: Array<object>, evoluciones: Array<object> }}
 */
export function migrar(crudo) {
  if (!esObjetoPlano(crudo)) {
    return datosVacios();
  }

  const version = Number(crudo.schemaVersion) || 1;
  const pacientesCrudos = Array.isArray(crudo.pacientes) ? crudo.pacientes : [];
  const pacientes = pacientesCrudos.filter(esObjetoPlano).map(clonarPaciente);

  if (version < 2) {
    return {
      schemaVersion: VERSION_ESQUEMA,
      pacientes,
      valoraciones: [],
      citas: [],
      pagosMensuales: [],
      evoluciones: [],
    };
  }

  const valoracionesCrudas = Array.isArray(crudo.valoraciones) ? crudo.valoraciones : [];
  const valoraciones = valoracionesCrudas.filter(esObjetoPlano).map(clonarValoracion);

  if (version < 3) {
    return {
      schemaVersion: VERSION_ESQUEMA,
      pacientes,
      valoraciones,
      citas: [],
      pagosMensuales: [],
      evoluciones: [],
    };
  }

  const citasCrudas = Array.isArray(crudo.citas) ? crudo.citas : [];
  const citas = citasCrudas.filter(esObjetoPlano).map(clonarCita);

  if (version < 4) {
    return {
      schemaVersion: VERSION_ESQUEMA,
      pacientes,
      valoraciones,
      citas,
      pagosMensuales: [],
      evoluciones: [],
    };
  }

  const pagosCrudos = Array.isArray(crudo.pagosMensuales) ? crudo.pagosMensuales : [];
  const pagosMensuales = pagosCrudos.filter(esObjetoPlano).map(clonarPagoMensual);

  if (version < 5) {
    return {
      schemaVersion: VERSION_ESQUEMA,
      pacientes,
      valoraciones,
      citas,
      pagosMensuales,
      evoluciones: [],
    };
  }

  const evolucionesCrudas = Array.isArray(crudo.evoluciones) ? crudo.evoluciones : [];
  const evoluciones = evolucionesCrudas.filter(esObjetoPlano).map(clonarEvolucion);

  return {
    schemaVersion: VERSION_ESQUEMA,
    pacientes,
    valoraciones,
    citas,
    pagosMensuales,
    evoluciones,
  };
}

/**
 * Carga y migra el estado completo desde localStorage.
 * @returns {{ schemaVersion: number, pacientes: Array<object>, valoraciones: Array<object> }}
 */
export function cargarDatos() {
  try {
    const texto = localStorage.getItem(CLAVE_DATOS);
    if (!texto) {
      return datosVacios();
    }
    const parsed = JSON.parse(texto);
    return migrar(parsed);
  } catch {
    return datosVacios();
  }
}

/**
 * Guarda el estado completo en localStorage.
 * @param {object} datos
 * @returns {boolean}
 */
export function guardarDatos(datos) {
  try {
    const normalizados = migrar(datos);
    localStorage.setItem(CLAVE_DATOS, JSON.stringify(normalizados));
    return true;
  } catch {
    return false;
  }
}

/**
 * Guarda una copia previa del estado actual antes de operaciones destructivas (ej. importación).
 * @param {object} datos
 * @returns {boolean}
 */
export function guardarCopiaPrevia(datos) {
  try {
    localStorage.setItem(CLAVE_COPIA_PREVIA, JSON.stringify(datos));
    return true;
  } catch {
    return false;
  }
}

/**
 * Lista los elementos de una colección existente.
 * @param {string} coleccion
 * @returns {Array<object>}
 */
export function listar(coleccion) {
  if (!COLECCIONES_VALIDAS.has(coleccion)) {
    return [];
  }
  const datos = cargarDatos();
  return Array.isArray(datos[coleccion]) ? datos[coleccion] : [];
}

/**
 * Obtiene un elemento por ID dentro de una colección.
 * @param {string} coleccion
 * @param {string} id
 * @returns {object|null}
 */
export function obtener(coleccion, id) {
  const lista = listar(coleccion);
  return lista.find((item) => item && item.id === id) || null;
}

/**
 * Inserta o actualiza un elemento en una colección. Devuelve el item guardado o null si falla.
 * @param {string} coleccion
 * @param {object} item
 * @returns {object|null}
 */
export function guardar(coleccion, item) {
  if (!COLECCIONES_VALIDAS.has(coleccion) || !esObjetoPlano(item) || !item.id || typeof item.id !== "string") {
    return null;
  }
  const datos = cargarDatos();
  const indice = datos[coleccion].findIndex((actual) => actual && actual.id === item.id);
  if (indice >= 0) {
    datos[coleccion][indice] = item;
  } else {
    datos[coleccion].push(item);
  }
  return guardarDatos(datos) ? item : null;
}

/**
 * Elimina un elemento por ID. Si se elimina un paciente, borra en cascada sus valoraciones.
 * La confirmación previa al usuario corresponde a la capa de UI antes de invocar esta función.
 * @param {string} coleccion
 * @param {string} id
 * @returns {boolean}
 */
export function eliminar(coleccion, id) {
  if (!COLECCIONES_VALIDAS.has(coleccion)) {
    return false;
  }
  const datos = cargarDatos();
  const longitudInicial = datos[coleccion].length;
  datos[coleccion] = datos[coleccion].filter((item) => item && item.id !== id);
  if (datos[coleccion].length === longitudInicial) {
    return false;
  }
  if (coleccion === "pacientes") {
    datos.valoraciones = datos.valoraciones.filter(
      (valoracion) => valoracion && valoracion.pacienteId !== id
    );
    datos.citas = datos.citas.filter(
      (cita) => cita && cita.pacienteId !== id
    );
    datos.pagosMensuales = datos.pagosMensuales.filter(
      (pago) => pago && pago.pacienteId !== id
    );
    datos.evoluciones = datos.evoluciones.filter(
      (evolucion) => evolucion && evolucion.pacienteId !== id
    );
  }
  return guardarDatos(datos);
}
