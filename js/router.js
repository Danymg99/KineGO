/* Enrutador por hash (#vista/param1/param2) que coordina vistas y navegación inferior. */

const vistas = new Map();
let iniciado = false;

/**
 * Registra una vista en el enrutador.
 * @param {string} nombre
 * @param {{ titulo: string, render: (params: Array<string>) => void }} definicion
 */
export function registrarVista(nombre, definicion) {
  vistas.set(nombre, definicion);
}

function decodificarSegmento(parte) {
  try {
    return decodeURIComponent(parte);
  } catch {
    return parte;
  }
}

/**
 * Interpreta location.hash en nombre de vista y arreglo de parámetros.
 * @returns {{ nombre: string, params: Array<string> }}
 */
function leerHash() {
  const limpio = window.location.hash.replace(/^#/, "").trim();
  if (!limpio) {
    return { nombre: "inicio", params: [] };
  }
  const partes = limpio.split("/").map(decodificarSegmento);
  return {
    nombre: partes[0] || "inicio",
    params: partes.slice(1),
  };
}

/**
 * Marca la pestaña activa en la barra de navegación inferior.
 * @param {string} nombreVista
 */
function actualizarNavActiva(nombreVista) {
  const enlaces = document.querySelectorAll(".nav-item[data-nav]");
  enlaces.forEach((enlace) => {
    const activo = enlace.getAttribute("data-nav") === nombreVista;
    enlace.classList.toggle("is-active", activo);
    if (activo) {
      enlace.setAttribute("aria-current", "page");
    } else {
      enlace.removeAttribute("aria-current");
    }
  });
}

/**
 * Renderiza la vista correspondiente al hash actual.
 */
function resolverRuta() {
  const { nombre, params } = leerHash();
  const vista = vistas.get(nombre) || vistas.get("inicio");
  if (!vista) {
    return;
  }

  const tituloEl = document.getElementById("app-titulo");
  if (tituloEl && vista.titulo) {
    tituloEl.textContent = vista.titulo;
  }

  actualizarNavActiva(vistas.has(nombre) ? nombre : "inicio");

  if (typeof vista.render === "function") {
    vista.render(params);
  }
}

/**
 * Inicia el enrutador escuchando cambios de hash y resolviendo la ruta inicial.
 */
export function iniciarRouter() {
  if (iniciado) {
    return;
  }
  iniciado = true;
  window.addEventListener("hashchange", resolverRuta);
  if (!window.location.hash) {
    window.location.hash = "#inicio";
  }
  resolverRuta();
}
