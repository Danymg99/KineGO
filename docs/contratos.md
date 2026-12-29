<!-- Contratos oficiales entre módulos de APP FISIO (Fase 0). -->
# Contratos de módulos — APP FISIO

Este documento define las firmas exactas y las reglas de datos que comparten todos los módulos de la PWA **APP FISIO** (HTML + CSS + JS vanilla con módulos ES, sin dependencias, español Colombia, COP, móvil-primero 390px).

## Reglas transversales

1. **Almacenamiento exclusivo**: únicamente `js/store/storage.js` lee o escribe `localStorage`.
2. **Seguridad HTML**: todo texto ingresado por el usuario pasa por `escapar()` antes de insertarse con `innerHTML`.
3. **Fechas locales**: siempre en hora local con `fechaHoy()` (`getFullYear`, `getMonth`, `getDate`). Nunca `toISOString()`.
4. **Moneda**: tarifas guardadas como número entero en pesos colombianos; presentación con `formatearCOP()` usando `Intl.NumberFormat("es-CO")` sin decimales.
5. **IDs**: generados con `Date.now()` + `Math.random()` en base 36 (`generarId()`). Nunca `crypto.randomUUID()`.
6. **Eventos**: delegación de eventos sobre `document`.
7. **Sin constantes de negocio**: no definir metas de ingresos, cuotas ni horarios fijos en el código.
8. **Confirmación de borrado**: eliminar pacientes o valoraciones siempre requiere confirmación previa en la interfaz antes de llamar a `eliminar(coleccion, id)`.

---

## 1. `js/store/storage.js`

Único módulo que accede a `localStorage`.

- `VERSION_ESQUEMA = 5` (`number`)
- `datosVacios()` → `{ schemaVersion: 5, pacientes: [], valoraciones: [], citas: [], pagosMensuales: [], evoluciones: [] }`
- `migrar(crudo)` → `object`:
  - Convierte respaldos v1–v4 al esquema v5 agregando `evoluciones: []` y normalizando las colecciones anteriores.
  - Si `crudo` no es un objeto válido, devuelve `datosVacios()`.
- `cargarDatos()` → `{ schemaVersion, pacientes, valoraciones, citas, pagosMensuales, evoluciones }`
  - Lee desde `localStorage`, parsea JSON y aplica `migrar()`.
- `guardarDatos(datos)` → `boolean`
  - Normaliza con `migrar(datos)` y persiste en `localStorage`.
- `guardarCopiaPrevia(datos)` → `boolean`
  - Guarda una instantánea previa en `localStorage` (clave independiente) antes de operaciones destructivas como importar un respaldo.
- `listar(coleccion)` → `Array<object>`
  - Devuelve el arreglo de la colección solicitada (`"pacientes"` o `"valoraciones"`), o `[]` si no existe.
- `obtener(coleccion, id)` → `object | null`
  - Busca por coincidencia exacta de `item.id`.
- `guardar(coleccion, item)` → `object | null`
  - Inserta si `item.id` no existe, o reemplaza si ya existe.
  - Devuelve el `item` guardado, o `null` si la colección es inválida, falta `item.id` o falla la persistencia.
- `eliminar(coleccion, id)` → `boolean`
  - Elimina el elemento con `item.id === id`. Devuelve `true` si eliminó un registro y `false` en caso contrario.
  - **Integridad referencial (sin huérfanos)**: cuando `coleccion === "pacientes"`, elimina en cascada todas las entradas de `valoraciones`, `citas`, `pagosMensuales` y `evoluciones` cuyo `pacienteId === id` dentro de la misma escritura a `localStorage`.
  - La confirmación previa al usuario se ejecuta en la UI **antes** de invocar `eliminar()`.

---

## 2. `js/store/backup.js`

Contrato para exportar, validar e importar respaldos JSON en versiones `v1` y `v2`.

- `COLECCIONES_DESDE_VERSION`:
  ```js
  export const COLECCIONES_DESDE_VERSION = {
    pacientes: 1,
    valoraciones: 2,
    citas: 3,
    pagosMensuales: 4,
    evoluciones: 5,
  };
  ```
- `exportarRespaldo()` → `object`
  - Devuelve la estructura completa actual (`schemaVersion: 2`, `pacientes`, `valoraciones`).
- `validarRespaldo(objeto)` → `{ valido: boolean, version: number | null, errores: Array<string> }`
  - Verifica que `objeto` sea un objeto JSON válido.
  - Acepta `schemaVersion` entre `1` y `VERSION_ESQUEMA`.
  - Exige cada colección cuya versión de aparición sea `<= objeto.schemaVersion`:
    - `v1`: exige `pacientes` (array); `valoraciones` puede estar ausente.
    - `v2`: exige `pacientes` (array) y `valoraciones` (array).
- `importarRespaldo(objeto)` → `{ ok: boolean, errores: Array<string>, versionOriginal: number | null, copiaPreviaGuardada: boolean }`
  - Ejecuta `validarRespaldo(objeto)`.
  - Si es válido, guarda copia previa mediante `guardarCopiaPrevia(cargarDatos())` (reportando su resultado en `copiaPreviaGuardada`), migra con `migrar(objeto)` y guarda con `guardarDatos()`.
  - Si un paciente importado (por ejemplo desde v1) no trae `servicio`, la interfaz lo muestra como `"Sin definir"` mediante `etiquetaDeServicio()`.

---

## 3. `js/store/models.js`

### Constantes y catálogos

- `ESTADOS_PACIENTE`:
  - `{ codigo: "activo", etiqueta: "Activo" }`
  - `{ codigo: "pausa", etiqueta: "Pausa" }`
  - `{ codigo: "alta", etiqueta: "Alta" }`
- `ESTADOS_CITA`:
  - `{ codigo: "pendiente", etiqueta: "Pendiente" }`
  - `{ codigo: "listo", etiqueta: "Listo" }`
  - `{ codigo: "cancelado", etiqueta: "Cancelado" }`
- `METODOS_PAGO`:
  - `["Efectivo", "Nequi / Daviplata", "Transferencia"]`
- `MODALIDADES_COBRO`:
  - `{ codigo: "sesion", etiqueta: "Por sesión" }`
  - `{ codigo: "mensual", etiqueta: "Mensual" }`
- `DIAS_SEMANA`:
  - `Lun (1), Mar (2), Mié (3), Jue (4), Vie (5), Sáb (6), Dom (0)`
- `SERVICIOS`:
  - `{ codigo: "rehabilitacion", etiqueta: "Rehabilitación" }`
  - `{ codigo: "acondicionamiento", etiqueta: "Acondicionamiento físico" }`
  - `{ codigo: "masajes", etiqueta: "Masajes" }`
- `etiquetaDeServicio(codigo)` → `string`
  - Devuelve la etiqueta legible del servicio o `"Sin definir"` si es vacío, nulo o desconocido.
- `generarId(prefijo = "id")` → `string`
  - Formato `${prefijo}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`.

### Modelo `Paciente`

Fábrica: `crearPaciente(datos = {})` → `object`

| Campo | Tipo | Descripción |
| :--- | :--- | :--- |
| `id` | `string` | Identificador único (`prefijo "pac"`) |
| `nombre` | `string` | Nombre completo del paciente (**obligatorio**) |
| `telefono` | `string` | Teléfono / WhatsApp de contacto |
| `zona` | `string` | Zona o barrio en Barranquilla |
| `direccion` | `string` | Dirección de atención a domicilio |
| `diagnostico` | `string` | Resumen rápido de diagnóstico |
| `objetivo` | `string` | Resumen rápido de objetivo |
| `tarifa` | `number` | Tarifa por sesión en COP (entero `>= 0`) |
| `servicio` | `string` | `"rehabilitacion"`, `"acondicionamiento"`, `"masajes"` o `""` (se muestra `"Sin definir"`) |
| `estado` | `string` | Código en `ESTADOS_PACIENTE` (`"activo"`, `"pausa"`, `"alta"`; por defecto `"activo"`) |
| `modalidadCobro` | `string` | `"sesion"` (default) o `"mensual"` |
| `diasFijos` | `Array<number>` | Días habituales `0..6` (default `[]`) |
| `horaFija` | `string` | Hora habitual `HH:MM` (default `""`) |
| `creadoEn` | `string` | Fecha local `YYYY-MM-DD` |
| `actualizadoEn` | `string` | Fecha local `YYYY-MM-DD` |

### Modelo `Valoracion`

Fábrica: `crearValoracion(entrada = {})` → `object`

| Campo | Tipo | Descripción |
| :--- | :--- | :--- |
| `id` | `string` | Identificador único (`prefijo "val"`) |
| `pacienteId` | `string` | Referencia a `paciente.id` |
| `servicio` | `string` | Servicio asociado a la valoración |
| `fecha` | `string` | Fecha local `YYYY-MM-DD` |
| `datos` | `object` | Diccionario `{ [campoId]: valor }` con los campos variables según `CAMPOS_VALORACION` |
| `creadoEn` | `string` | Fecha local `YYYY-MM-DD` |

### `CAMPOS_VALORACION`

Los campos con `tipo: "numero"` admiten los atributos opcionales `min`, `max` y `step`.
Los campos con `tipo: "select"` definen el arreglo `opciones`.

#### `rehabilitacion`

| `id` | `etiqueta` | `tipo` | `requerido` | Atributos extra |
| :--- | :--- | :--- | :--- | :--- |
| `motivoConsulta` | Motivo de consulta | `textarea` | `true` | — |
| `zonaAfectada` | Zona o región afectada | `texto` | `false` | — |
| `dolorInicial` | Dolor inicial (EVA 0 a 10) | `numero` | `false` | `min: 0, max: 10, step: 1` |
| `antecedentes` | Antecedentes relevantes | `textarea` | `false` | — |
| `limitacionFuncional` | Limitación funcional | `textarea` | `false` | — |
| `romYFuerza` | Rangos de movimiento y fuerza | `textarea` | `false` | — |
| `pruebasEspeciales` | Pruebas especiales y hallazgos | `textarea` | `false` | — |
| `objetivoTratamiento` | Objetivo del tratamiento | `textarea` | `false` | — |
| `notas` | Notas | `textarea` | `false` | — |

#### `acondicionamiento`

| `id` | `etiqueta` | `tipo` | `requerido` | Atributos extra |
| :--- | :--- | :--- | :--- | :--- |
| `objetivoPrincipal` | Objetivo principal | `textarea` | `true` | — |
| `lesionesAntecedentes` | Lesiones y antecedentes | `textarea` | `false` | — |
| `condicionesRestricciones` | Condiciones de salud o restricciones para el ejercicio | `textarea` | `false` | — |
| `nivelActividad` | Nivel de actividad | `select` | `false` | `opciones: ["Sedentario", "Ligeramente activo", "Activo", "Muy activo"]` |
| `diasDisponibles` | Días disponibles por semana | `numero` | `false` | `min: 1, max: 7, step: 1` |
| `pesoKg` | Peso (kg) | `numero` | `false` | `min: 0, max: 300, step: 0.1` |
| `tallaCm` | Talla (cm) | `numero` | `false` | `min: 50, max: 250, step: 1` |
| `pruebasFisicas` | Pruebas físicas (resistencia, fuerza, flexibilidad) | `textarea` | `false` | — |
| `notas` | Notas | `textarea` | `false` | — |

#### `masajes`

| `id` | `etiqueta` | `tipo` | `requerido` | Atributos extra |
| :--- | :--- | :--- | :--- | :--- |
| `tipoMasaje` | Tipo de masaje | `select` | `true` | `opciones: ["Descarga muscular", "Relajante"]` |
| `zonaTratada` | Zona tratada | `texto` | `true` | — |
| `duracionMin` | Duración | `select` | `false` | `opciones: ["45 min", "1 hora"]` |
| `modalidad` | Modalidad | `select` | `false` | `opciones: ["Domicilio", "Consultorio"]` |
| `valor` | Valor (COP) | `numero` | `false` | `min: 0, step: 1000` |

### Modelo `Cita`

Fábrica: `crearCita(datos = {})` → `object`

| Campo | Tipo | Descripción |
| :--- | :--- | :--- |
| `id` | `string` | Identificador único (`prefijo "cit"`) |
| `pacienteId` | `string` | Referencia a `paciente.id` |
| `servicio` | `string` | Servicio de la cita |
| `fecha` | `string` | Fecha local `YYYY-MM-DD` (default `fechaHoy()`) |
| `hora` | `string` | Hora `HH:MM` (24 h) |
| `duracion` | `string` | `"45 min"` o `"1 hora"` |
| `modalidad` | `string` | `"Domicilio"` o `"Consultorio"` |
| `valor` | `number` | Valor en COP (entero `>= 0`) |
| `notas` | `string` | Notas opcionales |
| `estado` | `string` | `"pendiente"`, `"listo"` o `"cancelado"` (default `"pendiente"`) |
| `pagado` | `boolean` | Opcional: indica si la sesión ya fue cobrada (default `false`) |
| `metodoPago` | `string` | Opcional: método en `METODOS_PAGO` (default `""`) |
| `fechaPago` | `string` | Opcional: fecha local `YYYY-MM-DD` del cobro (default `""`) |
| `origenFijoFecha` | `string` | Opcional: fecha `YYYY-MM-DD` de la cita virtual materializada (default `""`) |
| `creadoEn` | `string` | Fecha local `YYYY-MM-DD` |
| `actualizadoEn` | `string` | Fecha local `YYYY-MM-DD` |

### Modelo `PagoMensual`

Fábrica: `crearPagoMensual(datos = {})` → `object`

| Campo | Tipo | Descripción |
| :--- | :--- | :--- |
| `id` | `string` | Identificador único (`prefijo "men"`) |
| `pacienteId` | `string` | Referencia a `paciente.id` |
| `mes` | `string` | Periodo `YYYY-MM` |
| `valor` | `number` | Valor mensual en COP (entero `>= 0`) |
| `pagado` | `boolean` | Indica si la mensualidad fue cobrada |
| `metodoPago` | `string` | Método en `METODOS_PAGO` (default `""`) |
| `fechaPago` | `string` | Fecha local `YYYY-MM-DD` del cobro (default `""`) |
| `creadoEn` | `string` | Fecha local `YYYY-MM-DD` |
| `actualizadoEn` | `string` | Fecha local `YYYY-MM-DD` |

### Modelo `Evolucion`

Fábrica: `crearEvolucion(datos = {})` → `object`

| Campo | Tipo | Descripción |
| :--- | :--- | :--- |
| `id` | `string` | Identificador único (`prefijo "evo"`) |
| `pacienteId` | `string` | Referencia a `paciente.id` |
| `citaId` | `string` | Opcional: referencia a `cita.id` |
| `servicio` | `string` | Servicio de la sesión |
| `fecha` | `string` | Fecha local `YYYY-MM-DD` (default `fechaHoy()`) |
| `dolorEva` | `number\|string` | Dolor EVA `0..10` o `""` |
| `resumen` | `string` | Resumen de la sesión (**obligatorio** en UI) |
| `planProxima` | `string` | Plan opcional para la próxima sesión |
| `creadoEn` | `string` | Fecha local `YYYY-MM-DD` |
| `actualizadoEn` | `string` | Fecha local `YYYY-MM-DD` |

---

## 4. `js/router.js`

Navegación por hash con formato `#vista/param1/param2`.

- `registrarVista(nombre, { titulo, render(params) })` → `void`
  - `nombre`: identificador de la vista (`"inicio"`, `"pacientes"`, `"finanzas"`).
  - `titulo`: texto mostrado en `#app-titulo`.
  - `render(params)`: recibe `Array<string>` con los segmentos decodificados después del nombre de la vista.
- `iniciarRouter()` → `void`
  - Escucha `hashchange`, fija `#inicio` si no hay hash y resuelve la vista inicial.
  - Actualiza la clase `.is-active` y `aria-current="page"` en la barra inferior.

---

## 5. Utilidades (`js/utils/*`)

- `js/utils/dom.js`:
  - `escapar(texto)` → `string`: escapa `&`, `<`, `>`, `"` y `'`.
- `js/utils/format.js`:
  - `formatearCOP(valor)` → `string`: `Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0, minimumFractionDigits: 0 })`.
  - `normalizarTexto(texto)` → `string`: `trim()`, minúsculas y sin diacríticos.
- `js/utils/dates.js`:
  - `fechaHoy()` → `string`: fecha local `YYYY-MM-DD`.

---

## 6. Módulo `pacientes` (`js/modules/pacientes/index.js`)

- `iniciarModuloPacientes()` → `void`
  - Registra la vista `"pacientes"` en `router.js`.
  - **Delegación de rutas de valoraciones**: cuando `params` coincide con `#pacientes/ID/valoracion/...` (es decir, `params.length >= 2 && params[1] === "valoracion"`), obtiene el paciente con `obtener("pacientes", params[0])` y delega el renderizado llamando a `renderRutaValoracion(paciente, params.slice(2))`.
  - En la ficha de detalle de un paciente (Fase 1), incrusta el bloque devuelto por `htmlBloqueValoraciones(paciente)`.
  - Botón de eliminar paciente: solicita confirmación explícita al usuario antes de ejecutar `eliminar("pacientes", paciente.id)`.

---

## 7. Módulo `valoraciones` (`js/modules/valoraciones/index.js`)

- `htmlBloqueValoraciones(paciente)` → `string`
  - Devuelve el HTML escapado del bloque resumen de valoraciones para mostrar dentro de la ficha de un paciente.
- `renderRutaValoracion(paciente, params)` → `void`
  - Renderiza la subvista de valoración (`#pacientes/ID/valoracion/nueva`, `#pacientes/ID/valoracion/VAL_ID`, etc.). Si `paciente` es `null`, muestra un estado de "Paciente no encontrado".
- `iniciarModuloValoraciones()` → `void`
  - Registra los listeners delegados en `document` para crear, editar y eliminar valoraciones (siempre con confirmación previa antes de `eliminar("valoraciones", id)`).

---

## 8. Módulo `agenda` (`js/modules/agenda/index.js`)

- `htmlBloqueAgendaInicio()` → `string`
  - Renderiza el bloque de Agenda / Recordatorios en `#inicio` (jornada actual, más tarde hoy, pendientes anteriores y desplegables de Mañana, Próximas y Completadas hoy).
- `iniciarModuloAgenda()` → `void`
  - Registra la vista `#agenda` (`#agenda/nueva`, `#agenda/ID/reprogramar`) y los listeners delegados en `document`.

---

## 9. Módulo `finanzas` (`js/modules/finanzas/index.js`)

- `iniciarModuloFinanzas()` → `void`
  - Registra la vista `#finanzas` en `router.js` y los listeners delegados en `document`.
  - Muestra las citas con `estado === "listo"` filtrables por periodo (`hoy`, `semana`, `mes`) y estado de cobro (`todas`, `pendientes`, `pagadas`), con resumen de **Total**, **Cobrado** y **Por cobrar** y botones para marcar pago por método o desmarcar.

---

## 10. Módulo `evoluciones` (`js/modules/evoluciones/index.js`)

- `htmlBloqueEvoluciones(paciente)` → `string`
  - Devuelve el bloque de historial de evoluciones para la ficha del paciente.
- `renderRutaEvolucion(paciente, params)` → `void`
  - Renderiza `#pacientes/ID/evolucion/nueva` o `#pacientes/ID/evolucion/EVO_ID`.
- `iniciarModuloEvoluciones()` → `void`
  - Registra los listeners delegados en `document` para crear, editar y eliminar evoluciones.
