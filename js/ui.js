/* ============================================================
   UTILIDADES DE INTERFAZ
   ============================================================ */

(function () {
  "use strict";

  const CFG = window.HC_CONFIG;

  const qs = (selector, contexto = document) => contexto.querySelector(selector);
  const qsa = (selector, contexto = document) =>
    Array.from(contexto.querySelectorAll(selector));

  function escapar(valor) {
    return String(valor == null ? "" : valor)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function dinero(valor) {
    const numero = Number(valor) || 0;
    return (
      CFG.MONEDA +
      " " +
      numero.toLocaleString("es-BO", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      })
    );
  }

  function cantidad(valor) {
    return Number(valor || 0).toLocaleString("es-BO");
  }

  function aFecha(valor) {
    if (!valor) return null;
    if (valor instanceof Date) return valor;
    if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
      const [y, m, d] = valor.split("-").map(Number);
      return new Date(y, m - 1, d);
    }
    const fecha = new Date(valor);
    return isNaN(fecha.getTime()) ? null : fecha;
  }

  function fecha(valor) {
    const d = aFecha(valor);
    if (!d) return "—";
    return new Intl.DateTimeFormat("es-BO", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    }).format(d);
  }

  function fechaCorta(valor) {
    const d = aFecha(valor);
    if (!d) return "—";
    return new Intl.DateTimeFormat("es-BO", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    }).format(d);
  }

  function fechaDia(valor) {
    const d = aFecha(valor);
    if (!d) return "—";
    return new Intl.DateTimeFormat("es-BO", { weekday: "short" }).format(d);
  }

  function fechaInput(valor) {
    const d = aFecha(valor) || new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const dia = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${dia}`;
  }

  function slug(texto) {
    return String(texto || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  function codigoPedido(id) {
    const limpio = String(id || "")
      .replace(/[^a-zA-Z0-9]/g, "")
      .toUpperCase()
      .replace(/^PED/, "");
    return "PED-" + limpio.slice(-6).padStart(6, "0");
  }

  const ESTADOS = {
    pendiente: { texto: "Pendiente", clase: "pendiente" },
    preparando: { texto: "Preparando", clase: "preparando" },
    entregado: { texto: "Entregado", clase: "entregado" },
    cancelado: { texto: "Cancelado", clase: "cancelado" }
  };

  function estadoInfo(estado) {
    return ESTADOS[estado] || { texto: estado || "—", clase: "neutro" };
  }

  function badgeEstado(estado) {
    const info = estadoInfo(estado);
    return `<span class="badge badge-${info.clase}">${escapar(info.texto)}</span>`;
  }

  function iconoEntrega(metodo) {
    return metodo === "pickup" ? "🏪 Recojo en tienda" : "🛵 Delivery";
  }

  function iconoPago(metodo) {
    if (metodo === "qr") return "QR";
    if (metodo === "tarjeta") return "Tarjeta";
    return "Efectivo";
  }

  /* ----------------------------------------------------------
     Toasts
     ---------------------------------------------------------- */
  let contenedorToast = null;

  function toast(mensaje, tipo = "ok") {
    if (!contenedorToast) {
      contenedorToast = document.createElement("div");
      contenedorToast.className = "toast-stack";
      contenedorToast.setAttribute("aria-live", "polite");
      document.body.appendChild(contenedorToast);
    }

    const iconos = { ok: "✓", error: "!", info: "i" };
    const elemento = document.createElement("div");
    elemento.className = `toast toast-${tipo}`;
    elemento.innerHTML = `
      <span class="toast-icon">${iconos[tipo] || "i"}</span>
      <span class="toast-text"></span>
    `;
    elemento.querySelector(".toast-text").textContent = mensaje;
    contenedorToast.appendChild(elemento);

    requestAnimationFrame(() => elemento.classList.add("is-visible"));
    setTimeout(() => {
      elemento.classList.remove("is-visible");
      setTimeout(() => elemento.remove(), 300);
    }, 4200);
  }

  /* ----------------------------------------------------------
     Modales, overlay y drawer
     ---------------------------------------------------------- */
  function overlay() {
    return document.getElementById("overlay");
  }

  function hayModalAbierto() {
    return qsa(".modal:not([hidden])").length > 0;
  }

  function actualizarOverlay() {
    const capa = overlay();
    if (!capa) return;
    const drawer = document.getElementById("cartDrawer");
    const drawerAbierto = drawer && drawer.classList.contains("open");
    capa.hidden = !(hayModalAbierto() || drawerAbierto);
    document.body.classList.toggle("no-scroll", !capa.hidden);
  }

  function abrirModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    qsa(".modal:not([hidden])").forEach((otro) => {
      if (otro.id !== id) {
        otro.hidden = true;
        otro.classList.remove("is-open");
      }
    });
    modal.hidden = false;
    modal.classList.add("is-open");
    actualizarOverlay();
  }

  function cerrarModal(id) {
    const modal = typeof id === "string" ? document.getElementById(id) : id;
    if (!modal) return;
    modal.hidden = true;
    modal.classList.remove("is-open");
    actualizarOverlay();
  }

  function abrirDrawer() {
    const drawer = document.getElementById("cartDrawer");
    if (!drawer) return;
    drawer.classList.add("open");
    drawer.setAttribute("aria-hidden", "false");
    actualizarOverlay();
  }

  function cerrarDrawer() {
    const drawer = document.getElementById("cartDrawer");
    if (!drawer) return;
    drawer.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");
    actualizarOverlay();
  }

  function initGlobal() {
    const capa = overlay();
    if (capa) {
      capa.addEventListener("click", () => {
        qsa(".modal:not([hidden])").forEach((m) => cerrarModal(m.id));
        cerrarDrawer();
      });
    }

    document.addEventListener("click", (evento) => {
      const botonCerrar = evento.target.closest("[data-close]");
      if (botonCerrar) {
        const modal = botonCerrar.closest(".modal");
        if (modal) cerrarModal(modal.id);
      }
    });

    document.addEventListener("keydown", (evento) => {
      if (evento.key !== "Escape") return;
      const abiertos = qsa(".modal:not([hidden])");
      if (abiertos.length) {
        cerrarModal(abiertos[abiertos.length - 1].id);
        return;
      }
      const drawer = document.getElementById("cartDrawer");
      if (drawer && drawer.classList.contains("open")) cerrarDrawer();
    });
  }

  function confirmar(mensaje, opciones = {}) {
    const {
      titulo = "¿Estás seguro?",
      aceptar = "Sí, continuar",
      peligro = true
    } = opciones;

    return new Promise((resolve) => {
      const anterior = document.getElementById("confirmModal");
      if (anterior) anterior.remove();

      const modal = document.createElement("div");
      modal.className = "modal";
      modal.id = "confirmModal";
      modal.innerHTML = `
        <div class="modal-card modal-sm" role="dialog" aria-modal="true">
          <button class="close-btn" data-confirmar="cancelar" aria-label="Cerrar">×</button>
          <div class="confirm-icon">${peligro ? "⚠️" : "❓"}</div>
          <h2>${escapar(titulo)}</h2>
          <p class="confirm-text">${escapar(mensaje)}</p>
          <div class="modal-actions">
            <button class="btn btn-ghost" data-confirmar="cancelar">Cancelar</button>
            <button class="btn ${peligro ? "btn-danger" : "btn-primary"}" data-confirmar="ok">${escapar(aceptar)}</button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
      // Se muestra encima del modal actual sin cerrarlo.
      modal.hidden = false;
      modal.classList.add("is-open");
      actualizarOverlay();

      const capa = overlay();
      let finalizado = false;
      const finalizar = (valor) => {
        if (finalizado) return;
        finalizado = true;
        document.removeEventListener("keydown", alPresionar);
        if (capa) capa.removeEventListener("click", alClicFuera);
        modal.remove();
        actualizarOverlay();
        resolve(valor);
      };
      const alPresionar = (evento) => {
        if (evento.key === "Escape") finalizar(false);
      };
      const alClicFuera = () => finalizar(false);

      document.addEventListener("keydown", alPresionar);
      if (capa) capa.addEventListener("click", alClicFuera);
      modal.addEventListener("click", (evento) => {
        const boton = evento.target.closest("[data-confirmar]");
        if (!boton) return;
        finalizar(boton.dataset.confirmar === "ok");
      });
    });
  }

  /* ----------------------------------------------------------
     Imágenes
     ---------------------------------------------------------- */
  function comprimirImagen(archivo, maximo = 900, calidad = 0.82) {
    return new Promise((resolve, reject) => {
      if (!archivo.type || !archivo.type.startsWith("image/")) {
        reject(new Error("Selecciona un archivo de imagen (JPG, PNG o WebP)."));
        return;
      }
      if (archivo.size > 10 * 1024 * 1024) {
        reject(new Error("La imagen es muy pesada. Usa una menor a 10 MB."));
        return;
      }

      const url = URL.createObjectURL(archivo);
      const imagen = new Image();
      imagen.onload = () => {
        URL.revokeObjectURL(url);
        const escala = Math.min(1, maximo / Math.max(imagen.width, imagen.height));
        const ancho = Math.max(1, Math.round(imagen.width * escala));
        const alto = Math.max(1, Math.round(imagen.height * escala));
        const canvas = document.createElement("canvas");
        canvas.width = ancho;
        canvas.height = alto;
        const contexto = canvas.getContext("2d");
        contexto.fillStyle = "#ffffff";
        contexto.fillRect(0, 0, ancho, alto);
        contexto.drawImage(imagen, 0, 0, ancho, alto);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error("No se pudo procesar la imagen."));
              return;
            }
            resolve(blob);
          },
          "image/jpeg",
          calidad
        );
      };
      imagen.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("No se pudo leer la imagen."));
      };
      imagen.src = url;
    });
  }

  /* ----------------------------------------------------------
     Errores
     ---------------------------------------------------------- */
  function traducirError(error) {
    const mensaje = (error && (error.message || error.error_description)) || "";
    const mapa = [
      ["Invalid login credentials", "Correo o contraseña incorrectos."],
      ["Email not confirmed", "Debes confirmar tu correo antes de ingresar. Revisa tu bandeja de entrada."],
      ["User already registered", "Ya existe una cuenta con ese correo. Inicia sesión."],
      ["Password should be at least", "La contraseña debe tener al menos 6 caracteres."],
      ["Password is too short", "La contraseña debe tener al menos 6 caracteres."],
      ["duplicate key value", "Ese registro ya existe."],
      ["row-level security", "No tienes permisos para realizar esta acción."],
      ["JWT expired", "Tu sesión expiró. Vuelve a iniciar sesión."],
      ["Failed to fetch", "No se pudo conectar con el servidor. Revisa tu internet e intenta de nuevo."],
      ["NetworkError", "No se pudo conectar con el servidor. Revisa tu internet."],
      ["relation", "Falta configurar la base de datos. Revisa el README e ejecuta schema.sql."]
    ];
    for (const [clave, texto] of mapa) {
      if (mensaje.toLowerCase().includes(clave.toLowerCase())) return texto;
    }
    if (mensaje) return mensaje;
    return "Ocurrió un error inesperado. Intenta de nuevo.";
  }

  function iniciales(nombre) {
    const partes = String(nombre || "?").trim().split(/\s+/);
    return ((partes[0] || "?")[0] + (partes[1] ? partes[1][0] : "")).toUpperCase();
  }

  window.HC_UI = {
    qs,
    qsa,
    escapar,
    dinero,
    cantidad,
    fecha,
    fechaCorta,
    fechaDia,
    fechaInput,
    aFecha,
    slug,
    codigoPedido,
    estadoInfo,
    badgeEstado,
    iconoEntrega,
    iconoPago,
    toast,
    initGlobal,
    actualizarOverlay,
    abrirModal,
    cerrarModal,
    abrirDrawer,
    cerrarDrawer,
    confirmar,
    comprimirImagen,
    traducirError,
    iniciales
  };
})();
