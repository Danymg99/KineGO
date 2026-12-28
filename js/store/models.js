/* Modelos de datos, catálogos, generación de IDs y fábricas para Paciente y Valoración. */

import { fechaHoy } from "../utils/dates.js";

/**
 * Estados permitidos para un paciente.
 */
export const ESTADOS_PACIENTE = [
  { codigo: "activo", etiqueta: "Activo" },
  { codigo: "pausa", etiqueta: "Pausa" },
  { codigo: "alta", etiqueta: "Alta" },
];

/**
 * Servicios ofrecidos (rehabilitación y acondicionamiento físico).
 */
export const SERVICIOS = [
  { codigo: "rehabilitacion", etiqueta: "Rehabilitación" },
  { codigo: "acondicionamiento", etiqueta: "Acondicionamiento físico" },
];

/**
 * Devuelve la etiqueta legible de un servicio o "Sin definir" si no existe.
 * @param {string} codigo
 * @returns {string}
 */
export function etiquetaDeServicio(codigo) {
  const encontrado = SERVICIOS.find((servicio) => servicio.codigo === codigo);
  return encontrado ? encontrado.etiqueta : "Sin definir";
}

/**
 * Definición de campos dinámicos para valoraciones según el servicio del paciente.
 * Los campos con tipo "numero" admiten atributos opcionales min, max y step.
 * Los campos con tipo "select" incluyen la propiedad opciones.
 */
export const CAMPOS_VALORACION = {
  rehabilitacion: [
    {
      id: "motivoConsulta",
      etiqueta: "Motivo de consulta",
      tipo: "textarea",
      requerido: true,
    },
    {
      id: "zonaAfectada",
      etiqueta: "Zona o región afectada",
      tipo: "texto",
      requerido: false,
    },
    {
      id: "dolorInicial",
      etiqueta: "Dolor inicial (EVA 0 a 10)",
      tipo: "numero",
      requerido: false,
      min: 0,
      max: 10,
      step: 1,
    },
    {
      id: "antecedentes",
      etiqueta: "Antecedentes relevantes",
      tipo: "textarea",
      requerido: false,
    },
    {
      id: "limitacionFuncional",
      etiqueta: "Limitación funcional",
      tipo: "textarea",
      requerido: false,
    },
    {
      id: "romYFuerza",
      etiqueta: "Rangos de movimiento y fuerza",
      tipo: "textarea",
      requerido: false,
    },
    {
      id: "pruebasEspeciales",
      etiqueta: "Pruebas especiales y hallazgos",
      tipo: "textarea",
      requerido: false,
    },
    {
      id: "objetivoTratamiento",
      etiqueta: "Objetivo del tratamiento",
      tipo: "textarea",
      requerido: false,
    },
    {
      id: "notas",
      etiqueta: "Notas",
      tipo: "textarea",
      requerido: false,
    },
  ],
  acondicionamiento: [
    {
      id: "objetivoPrincipal",
      etiqueta: "Objetivo principal",
      tipo: "textarea",
      requerido: true,
    },
    {
      id: "lesionesAntecedentes",
      etiqueta: "Lesiones y antecedentes",
      tipo: "textarea",
      requerido: false,
    },
    {
      id: "condicionesRestricciones",
      etiqueta: "Condiciones de salud o restricciones para el ejercicio",
      tipo: "textarea",
      requerido: false,
    },
    {
      id: "nivelActividad",
      etiqueta: "Nivel de actividad",
      tipo: "select",
      requerido: false,
      opciones: ["Sedentario", "Ligeramente activo", "Activo", "Muy activo"],
    },
    {
      id: "diasDisponibles",
      etiqueta: "Días disponibles por semana",
      tipo: "numero",
      requerido: false,
      min: 1,
      max: 7,
      step: 1,
    },
    {
      id: "pesoKg",
      etiqueta: "Peso (kg)",
      tipo: "numero",
      requerido: false,
      min: 0,
      max: 300,
      step: 0.1,
    },
    {
      id: "tallaCm",
      etiqueta: "Talla (cm)",
      tipo: "numero",
      requerido: false,
      min: 50,
      max: 250,
      step: 1,
    },
    {
      id: "pruebasFisicas",
      etiqueta: "Pruebas físicas (resistencia, fuerza, flexibilidad)",
      tipo: "textarea",
      requerido: false,
    },
    {
      id: "notas",
      etiqueta: "Notas",
      tipo: "textarea",
      requerido: false,
    },
  ],
};

/**
 * Genera un identificador único usando Date.now() y Math.random() en base 36.
 * @param {string} [prefijo="id"]
 * @returns {string}
 */
export function generarId(prefijo = "id") {
  const tiempo = Date.now().toString(36);
  const aleatorio = Math.random().toString(36).slice(2, 8);
  return `${prefijo}_${tiempo}_${aleatorio}`;
}

/**
 * Crea un objeto Paciente con la estructura estándar del esquema actual.
 * @param {Partial<Record<string, unknown>>} [datos={}]
 * @returns {object}
 */
export function crearPaciente(datos = {}) {
  const entrada = datos && typeof datos === "object" && !Array.isArray(datos) ? datos : {};
  const ahora = fechaHoy();
  const tarifaNumero = Number(entrada.tarifa);
  const estadoValido = ESTADOS_PACIENTE.some((estado) => estado.codigo === entrada.estado)
    ? entrada.estado
    : "activo";
  return {
    id: entrada.id ? String(entrada.id) : generarId("pac"),
    nombre: typeof entrada.nombre === "string" ? entrada.nombre.trim() : "",
    telefono: typeof entrada.telefono === "string" ? entrada.telefono.trim() : "",
    zona: typeof entrada.zona === "string" ? entrada.zona.trim() : "",
    direccion: typeof entrada.direccion === "string" ? entrada.direccion.trim() : "",
    diagnostico: typeof entrada.diagnostico === "string" ? entrada.diagnostico.trim() : "",
    objetivo: typeof entrada.objetivo === "string" ? entrada.objetivo.trim() : "",
    tarifa: Number.isFinite(tarifaNumero) && tarifaNumero >= 0 ? Math.round(tarifaNumero) : 0,
    servicio: typeof entrada.servicio === "string" ? entrada.servicio : "",
    estado: estadoValido,
    creadoEn: typeof entrada.creadoEn === "string" ? entrada.creadoEn : ahora,
    actualizadoEn: ahora,
  };
}

/**
 * Crea un objeto Valoración vinculado a un paciente.
 * Los campos variables según el servicio se guardan dentro de `datos`.
 * @param {Partial<Record<string, unknown>>} [entrada={}]
 * @returns {object}
 */
export function crearValoracion(entrada = {}) {
  const origen = entrada && typeof entrada === "object" && !Array.isArray(entrada) ? entrada : {};
  const ahora = fechaHoy();
  const datosVariables =
    origen.datos && typeof origen.datos === "object" && !Array.isArray(origen.datos)
      ? { ...origen.datos }
      : {};
  return {
    id: origen.id ? String(origen.id) : generarId("val"),
    pacienteId: typeof origen.pacienteId === "string" ? origen.pacienteId : "",
    servicio: typeof origen.servicio === "string" ? origen.servicio : "",
    fecha: typeof origen.fecha === "string" ? origen.fecha : ahora,
    datos: datosVariables,
    creadoEn: typeof origen.creadoEn === "string" ? origen.creadoEn : ahora,
  };
}
