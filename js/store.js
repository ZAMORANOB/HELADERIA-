/* ============================================================
   TIENDA (catálogo, carrito, cuentas y pedidos)
   ============================================================ */

(function () {
  "use strict";

  const API = window.HC_API;
  const UI = window.HC_UI;
  const CFG = window.HC_CONFIG;

  const CART_KEY = "cremosa_cart_v1";

  const estado = {
    productos: [],
    categorias: [],
    categoria: "Todos",
    carrito: cargarCarrito(),
    cantidades: {},
    usuario: null,
    perfil: null,
    pedidoPendiente: false,
    cargandoProductos: true,
    errorProductos: null,
    observador: null
  };

  const refs = {};

  /* ----------------------------------------------------------
     Arranque
     ---------------------------------------------------------- */
  document.addEventListener("DOMContentLoaded", iniciar);

  async function iniciar() {
    UI.initGlobal();
    guardarRefs();
    poblarNegocio();
    configurarBannerDemo();
    configurarNavegacion();
    configurarCuenta();
    configurarCarrito();
    configurarAutenticacion();
    configurarCheckout();
    configurarPedidos();

    renderSkeletons();
    renderFiltros();
    renderCarrito();
    renderCarritoBadge();

    await Promise.all([cargarProductos(), cargarSesion()]);
    renderFiltros();
    renderProductos();
    renderCarrito();

    if (API.modo === "supabase") {
      API.onAuthChange(async () => {
        await cargarSesion();
        renderCarrito();
      });
    }
  }

  function guardarRefs() {
    [
      "demoBanner", "demoBannerClose", "navToggle", "mainNav",
      "btnCuenta", "accountPop", "accountName", "accountEmail", "popMisPedidos", "popAdmin", "popSalir",
      "btnMisPedidos", "btnCarrito", "cartCount", "cartDrawer", "cartClose", "cartItems",
      "cartSubtotal", "cartDeliveryNote", "btnCheckout", "btnSeguir",
      "productGrid", "filtros", "menuVacio",
      "authModal", "authTitle", "authSubtitle", "authPedidoAviso",
      "loginForm", "loginEmail", "loginPassword", "loginSubmit", "loginError",
      "registroForm", "regNombre", "regTelefono", "regEmail", "regPassword", "regSubmit", "registroError",
      "checkoutModal", "checkoutForm", "checkoutResumen", "checkNombre", "checkTelefono",
      "checkEmail", "checkEntrega", "checkDireccionWrap", "checkDireccion", "checkPago",
      "checkPagoNota", "checkNotas", "checkSubtotal", "checkEnvio", "checkTotal", "checkoutSubmit",
      "checkoutError", "ordersModal", "ordersList", "successModal", "successContent"
    ].forEach((id) => {
      refs[id] = document.getElementById(id);
    });
  }

  /* ----------------------------------------------------------
     Datos del negocio en la interfaz
     ---------------------------------------------------------- */
  function poblarNegocio() {
    const negocio = CFG.NEGOCIO || {};
    const ponerTexto = (id, texto) => {
      const el = document.getElementById(id);
      if (el && texto) el.textContent = texto;
    };

    ponerTexto("negocioNombre", negocio.nombre);
    ponerTexto("negocioDireccion", negocio.direccion);
    ponerTexto("negocioTelefono", negocio.telefono);
    ponerTexto("negocioEmail", negocio.email);
    ponerTexto("negocioHorario", negocio.horario);
    ponerTexto("negocioAnio", new Date().getFullYear());

    const telefono = document.getElementById("negocioTelefono");
    if (telefono && negocio.telefono) {
      telefono.href = "tel:" + String(negocio.telefono).replace(/[^\d+]/g, "");
    }

    const email = document.getElementById("negocioEmail");
    if (email && negocio.email) email.href = "mailto:" + negocio.email;

    const whatsapp = document.getElementById("linkWhatsApp");
    if (whatsapp && negocio.whatsapp) {
      whatsapp.href = "https://wa.me/" + String(negocio.whatsapp).replace(/\D/g, "");
    }

    const instagram = document.getElementById("linkInstagram");
    if (instagram && negocio.instagram) instagram.href = negocio.instagram;

    const facebook = document.getElementById("linkFacebook");
    if (facebook && negocio.facebook) facebook.href = negocio.facebook;

    if (negocio.nombre) {
      document.title = negocio.nombre + " · Helado artesanal a domicilio";
    }
  }

  /* ----------------------------------------------------------
     Carga de datos
     ---------------------------------------------------------- */
  async function cargarProductos() {
    estado.cargandoProductos = true;
    estado.errorProductos = null;
    try {
      estado.productos = await API.getProductos();
      // Limpia el carrito si algún producto desapareció o cambió el stock
      estado.carrito = estado.carrito
        .map((item) => {
          const producto = buscarProducto(item.producto_id);
          if (!producto || !producto.activo) return null;
          return {
            producto_id: item.producto_id,
            cantidad: Math.max(1, Math.min(item.cantidad, producto.stock || 1))
          };
        })
        .filter(Boolean);
      guardarCarrito();
    } catch (error) {
      estado.errorProductos = UI.traducirError(error);
    } finally {
      estado.cargandoProductos = false;
    }
  }

  async function cargarSesion() {
    try {
      const sesion = await API.getSession();
      if (!sesion) {
        estado.usuario = null;
        estado.perfil = null;
      } else {
        estado.usuario = sesion.user;
        try {
          estado.perfil = await API.getPerfil();
        } catch (error) {
          estado.perfil = null;
        }
        if (!estado.perfil) {
          estado.perfil = {
            nombre: (sesion.user.user_metadata && sesion.user.user_metadata.nombre) || sesion.user.email,
            email: sesion.user.email,
            rol: "cliente"
          };
        }
      }
    } catch (error) {
      console.warn(error);
      estado.usuario = null;
      estado.perfil = null;
    }
    actualizarCuentaUI();
  }

  function buscarProducto(id) {
    return estado.productos.find((p) => p.id === id);
  }

  /* ----------------------------------------------------------
     Catálogo
     ---------------------------------------------------------- */
  function renderSkeletons() {
    if (!refs.productGrid) return;
    refs.productGrid.innerHTML = Array.from({ length: 6 })
      .map(
        () => `
        <div class="producto-card skeleton-card" aria-hidden="true">
          <div class="skeleton skeleton-media"></div>
          <div class="producto-body">
            <div class="skeleton skeleton-line short"></div>
            <div class="skeleton skeleton-line"></div>
            <div class="skeleton skeleton-line"></div>
            <div class="skeleton skeleton-line medium"></div>
          </div>
        </div>`
      )
      .join("");
  }

  function renderFiltros() {
    if (!refs.filtros) return;
    const categorias = ["Todos"];
    estado.productos.forEach((p) => {
      if (p.categoria && !categorias.includes(p.categoria)) categorias.push(p.categoria);
    });
    if (!categorias.includes(estado.categoria)) estado.categoria = "Todos";

    refs.filtros.innerHTML = categorias
      .map(
        (categoria) => `
        <button type="button" class="chip ${estado.categoria === categoria ? "is-active" : ""}"
          data-categoria="${UI.escapar(categoria)}" aria-pressed="${estado.categoria === categoria}">
          ${UI.escapar(categoria)}
        </button>`
      )
      .join("");

    refs.filtros.querySelectorAll("[data-categoria]").forEach((boton) => {
      boton.addEventListener("click", () => {
        estado.categoria = boton.dataset.categoria;
        renderFiltros();
        renderProductos();
      });
    });
  }

  function renderProductos() {
    if (!refs.productGrid) return;

    if (estado.errorProductos) {
      refs.productGrid.innerHTML = `
        <div class="state-box">
          <span class="state-icon">🍧</span>
          <h3>No pudimos cargar el menú</h3>
          <p>${UI.escapar(estado.errorProductos)}</p>
          <button type="button" class="btn btn-primary" id="btnReintentarProductos">Reintentar</button>
        </div>`;
      const boton = document.getElementById("btnReintentarProductos");
      if (boton) {
        boton.addEventListener("click", async () => {
          renderSkeletons();
          await cargarProductos();
          renderFiltros();
          renderProductos();
        });
      }
      return;
    }

    const filtrados =
      estado.categoria === "Todos"
        ? estado.productos
        : estado.productos.filter((p) => p.categoria === estado.categoria);

    if (refs.menuVacio) {
      refs.menuVacio.hidden = filtrados.length > 0 || estado.cargandoProductos;
    }

    if (!filtrados.length) {
      refs.productGrid.innerHTML = "";
      return;
    }

    refs.productGrid.innerHTML = filtrados
      .map((producto) => tarjetaProducto(producto))
      .join("");

    observarRevelados();
  }

  function tarjetaProducto(producto) {
    const agotado = producto.stock <= 0;
    const bajoStock = producto.stock > 0 && producto.stock <= (producto.stock_minimo || 5);
    const cantidadElegida = estado.cantidades[producto.id] || 1;
    const imagen = producto.imagen_url
      ? `<img src="${UI.escapar(producto.imagen_url)}" alt="${UI.escapar(producto.nombre)}"
           loading="lazy" onerror="this.style.display='none'">`
      : "";

    return `
      <article class="producto-card reveal ${agotado ? "is-soldout" : ""}" data-producto="${UI.escapar(producto.id)}">
        <div class="producto-media cat-${UI.slug(producto.categoria)}">
          <span class="producto-emoji" aria-hidden="true">${UI.escapar(producto.emoji || "🍦")}</span>
          ${imagen}
          <span class="producto-cat">${UI.escapar(producto.categoria || "Helados")}</span>
          ${agotado
            ? '<span class="tag tag-off">Agotado</span>'
            : bajoStock
              ? '<span class="tag tag-warn">Últimas unidades</span>'
              : ""}
        </div>
        <div class="producto-body">
          <h3>${UI.escapar(producto.nombre)}</h3>
          <p class="producto-desc">${UI.escapar(producto.descripcion || "")}</p>
          ${producto.ingredientes
            ? `<p class="producto-ing"><strong>Lleva:</strong> ${UI.escapar(producto.ingredientes)}</p>`
            : ""}
          <div class="producto-foot">
            <div class="producto-precio">
              <span class="precio">${UI.dinero(producto.precio)}</span>
              <span class="stock-mini">${agotado ? "Sin stock" : producto.stock + " disponibles"}</span>
            </div>
            <div class="producto-acciones">
              <div class="stepper" data-stepper="${UI.escapar(producto.id)}">
                <button type="button" class="stepper-btn" data-qty="menos" data-id="${UI.escapar(producto.id)}"
                  aria-label="Quitar una unidad" ${cantidadElegida <= 1 || agotado ? "disabled" : ""}>−</button>
                <span class="stepper-val" data-qty-val="${UI.escapar(producto.id)}">${cantidadElegida}</span>
                <button type="button" class="stepper-btn" data-qty="mas" data-id="${UI.escapar(producto.id)}"
                  aria-label="Agregar una unidad" ${cantidadElegida >= producto.stock || agotado ? "disabled" : ""}>+</button>
              </div>
              <button type="button" class="btn btn-add" data-add="${UI.escapar(producto.id)}"
                ${agotado ? "disabled" : ""}>Agregar</button>
            </div>
          </div>
        </div>
      </article>`;
  }

  function observarRevelados() {
    const elementos = UI.qsa(".reveal:not(.is-visible)");
    if (!("IntersectionObserver" in window)) {
      elementos.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    if (!estado.observador) {
      estado.observador = new IntersectionObserver(
        (entradas) => {
          entradas.forEach((entrada) => {
            if (entrada.isIntersecting) {
              entrada.target.classList.add("is-visible");
              estado.observador.unobserve(entrada.target);
            }
          });
        },
        { threshold: 0.08 }
      );
    }
    elementos.forEach((el) => estado.observador.observe(el));
  }

  function actualizarStepper(id) {
    const producto = buscarProducto(id);
    if (!producto) return;
    const valor = estado.cantidades[id] || 1;
    const stepper = document.querySelector(`[data-stepper="${id}"]`);
    if (!stepper) return;
    const display = stepper.querySelector("[data-qty-val]");
    if (display) display.textContent = valor;
    const menos = stepper.querySelector('[data-qty="menos"]');
    const mas = stepper.querySelector('[data-qty="mas"]');
    if (menos) menos.disabled = valor <= 1;
    if (mas) mas.disabled = valor >= producto.stock;
  }

  /* ----------------------------------------------------------
     Carrito
     ---------------------------------------------------------- */
  function cargarCarrito() {
    try {
      const crudo = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
      if (!Array.isArray(crudo)) return [];
      return crudo
        .filter((i) => i && i.producto_id && Number(i.cantidad) > 0)
        .map((i) => ({ producto_id: String(i.producto_id), cantidad: Number(i.cantidad) }));
    } catch (error) {
      return [];
    }
  }

  function guardarCarrito() {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(estado.carrito));
    } catch (error) {
      console.warn("No se pudo guardar el carrito", error);
    }
  }

  function lineasCarrito() {
    return estado.carrito
      .map((item) => {
        const producto = buscarProducto(item.producto_id);
        if (!producto) return null;
        return { ...item, producto };
      })
      .filter(Boolean);
  }

  function totalItems() {
    return estado.carrito.reduce((total, item) => total + Number(item.cantidad || 0), 0);
  }

  function subtotalCarrito() {
    return lineasCarrito().reduce(
      (total, linea) => total + linea.producto.precio * linea.cantidad,
      0
    );
  }

  function agregarAlCarrito(id) {
    const producto = buscarProducto(id);
    if (!producto || producto.stock <= 0) return;

    const cantidad = estado.cantidades[id] || 1;
    const item = estado.carrito.find((i) => i.producto_id === id);
    const actual = item ? item.cantidad : 0;

    if (actual + cantidad > producto.stock) {
      UI.toast(`Solo quedan ${producto.stock} unidades de ${producto.nombre}.`, "error");
      return;
    }

    if (item) item.cantidad += cantidad;
    else estado.carrito.push({ producto_id: id, cantidad });

    guardarCarrito();
    renderCarrito();
    renderCarritoBadge();
    estado.cantidades[id] = 1;
    actualizarStepper(id);

    if (refs.btnCarrito) {
      refs.btnCarrito.classList.remove("pulse");
      void refs.btnCarrito.offsetWidth;
      refs.btnCarrito.classList.add("pulse");
    }
    UI.toast(`${producto.nombre} se agregó a tu pedido.`, "ok");
  }

  function renderCarrito() {
    if (!refs.cartItems) return;
    const lineas = lineasCarrito();

    if (!lineas.length) {
      refs.cartItems.innerHTML = `
        <div class="cart-empty">
          <span class="cart-empty-icon">🛒</span>
          <h3>Tu pedido está vacío</h3>
          <p>Agrega tus sabores favoritos y vuelve por aquí.</p>
          <button type="button" class="btn btn-primary" id="btnIrMenu">Ver sabores</button>
        </div>`;
      const irMenu = document.getElementById("btnIrMenu");
      if (irMenu) {
        irMenu.addEventListener("click", () => {
          UI.cerrarDrawer();
          document.getElementById("menu").scrollIntoView({ behavior: "smooth" });
        });
      }
    } else {
      refs.cartItems.innerHTML = lineas
        .map(({ producto, cantidad }) => {
          const imagen = producto.imagen_url
            ? `<img src="${UI.escapar(producto.imagen_url)}" alt="" onerror="this.style.display='none'">`
            : "";
          return `
            <div class="cart-item">
              <div class="cart-item-media cat-${UI.slug(producto.categoria)}">
                <span aria-hidden="true">${UI.escapar(producto.emoji || "🍦")}</span>
                ${imagen}
              </div>
              <div class="cart-item-info">
                <div class="cart-item-top">
                  <strong>${UI.escapar(producto.nombre)}</strong>
                  <button type="button" class="cart-remove" data-cart="quitar" data-id="${UI.escapar(producto.id)}"
                    aria-label="Quitar ${UI.escapar(producto.nombre)}">×</button>
                </div>
                <span class="cart-item-price">${UI.dinero(producto.precio)} c/u</span>
                <div class="cart-item-bottom">
                  <div class="stepper stepper-sm">
                    <button type="button" class="stepper-btn" data-cart="menos" data-id="${UI.escapar(producto.id)}"
                      ${cantidad <= 1 ? "disabled" : ""} aria-label="Quitar una unidad">−</button>
                    <span class="stepper-val">${cantidad}</span>
                    <button type="button" class="stepper-btn" data-cart="mas" data-id="${UI.escapar(producto.id)}"
                      ${cantidad >= producto.stock ? "disabled" : ""} aria-label="Agregar una unidad">+</button>
                  </div>
                  <strong class="cart-line-total">${UI.dinero(producto.precio * cantidad)}</strong>
                </div>
                ${cantidad >= producto.stock ? '<span class="cart-stock-note">Llegaste al stock disponible</span>' : ""}
              </div>
            </div>`;
        })
        .join("");
    }

    if (refs.cartSubtotal) refs.cartSubtotal.textContent = UI.dinero(subtotalCarrito());
    if (refs.btnCheckout) refs.btnCheckout.disabled = lineas.length === 0;
    if (refs.cartDeliveryNote) {
      refs.cartDeliveryNote.textContent =
        "Delivery " + UI.dinero(CFG.DELIVERY) + " · Gratis si recoges en tienda.";
    }
  }

  function renderCarritoBadge() {
    if (!refs.cartCount) return;
    const total = totalItems();
    refs.cartCount.textContent = total;
    refs.cartCount.classList.toggle("is-empty", total === 0);
  }

  function cambiarCantidadCarrito(id, delta) {
    const item = estado.carrito.find((i) => i.producto_id === id);
    const producto = buscarProducto(id);
    if (!item || !producto) return;
    const nueva = item.cantidad + delta;
    if (nueva <= 0) {
      quitarDelCarrito(id);
      return;
    }
    if (nueva > producto.stock) {
      UI.toast(`Solo quedan ${producto.stock} unidades.`, "error");
      return;
    }
    item.cantidad = nueva;
    guardarCarrito();
    renderCarrito();
    renderCarritoBadge();
  }

  function quitarDelCarrito(id) {
    estado.carrito = estado.carrito.filter((i) => i.producto_id !== id);
    guardarCarrito();
    renderCarrito();
    renderCarritoBadge();
  }

  /* ----------------------------------------------------------
     Cuenta de usuario
     ---------------------------------------------------------- */
  async function actualizarCuentaUI() {
    if (!refs.btnCuenta) return;
    const logueado = Boolean(estado.usuario);
    const nombre = (estado.perfil && estado.perfil.nombre) || "";

    if (logueado) {
      refs.btnCuenta.classList.add("account-logged");
      refs.btnCuenta.innerHTML = `
        <span class="avatar">${UI.escapar(UI.iniciales(nombre || estado.usuario.email))}</span>
        <span class="account-label">${UI.escapar((nombre || "Mi cuenta").split(" ")[0])}</span>`;
      if (refs.accountName) refs.accountName.textContent = nombre || "Mi cuenta";
      if (refs.accountEmail) refs.accountEmail.textContent = estado.usuario.email || "";
      if (refs.popAdmin) {
        refs.popAdmin.hidden = !(estado.perfil && estado.perfil.rol === "admin");
      }
    } else {
      refs.btnCuenta.classList.remove("account-logged");
      refs.btnCuenta.innerHTML = `<span class="account-icon" aria-hidden="true">👤</span><span class="account-label">Ingresar</span>`;
      if (refs.accountName) refs.accountName.textContent = "Invitado";
      if (refs.accountEmail) refs.accountEmail.textContent = "Inicia sesión para comprar";
      if (refs.popAdmin) refs.popAdmin.hidden = true;
    }
    if (refs.accountPop) refs.accountPop.hidden = true;
  }

  function alternarCuentaPop(abrir) {
    if (!refs.accountPop) return;
    if (abrir === undefined) abrir = refs.accountPop.hidden;
    refs.accountPop.hidden = !abrir;
    if (refs.btnCuenta) refs.btnCuenta.setAttribute("aria-expanded", String(abrir));
  }

  /* ----------------------------------------------------------
     Autenticación
     ---------------------------------------------------------- */
  function abrirAuth(modo = "login", conAviso = false) {
    cambiarTabAuth(modo);
    if (refs.loginError) refs.loginError.textContent = "";
    if (refs.registroError) refs.registroError.textContent = "";
    if (refs.authPedidoAviso) refs.authPedidoAviso.hidden = !conAviso;
    if (refs.authTitle) {
      refs.authTitle.textContent = conAviso ? "Casi terminamos" : "Bienvenido a Cremosa";
    }
    if (refs.authSubtitle) {
      refs.authSubtitle.textContent = conAviso
        ? "Crea tu cuenta o ingresa para completar el pedido."
        : "Ingresa para ver tus pedidos y comprar más rápido.";
    }
    UI.abrirModal("authModal");
  }

  function cambiarTabAuth(tab) {
    UI.qsa("[data-auth-tab]").forEach((boton) => {
      const activo = boton.dataset.authTab === tab;
      boton.classList.toggle("is-active", activo);
      boton.setAttribute("aria-selected", activo);
    });
    if (refs.loginForm) refs.loginForm.hidden = tab !== "login";
    if (refs.registroForm) refs.registroForm.hidden = tab !== "registro";
  }

  async function despuesDeIngresar() {
    await cargarSesion();
    UI.cerrarModal("authModal");
    if (refs.loginForm) refs.loginForm.reset();
    if (refs.registroForm) refs.registroForm.reset();
    const nombre = (estado.perfil && estado.perfil.nombre) || "de nuevo";
    UI.toast(`¡Hola, ${nombre}!`, "ok");
    if (estado.pedidoPendiente) {
      estado.pedidoPendiente = false;
      abrirCheckout();
    }
  }

  function textoBoton(boton, cargando, texto) {
    if (!boton) return;
    if (cargando) {
      boton.dataset.textoOriginal = boton.textContent;
      boton.textContent = texto;
      boton.disabled = true;
    } else {
      boton.textContent = boton.dataset.textoOriginal || boton.textContent;
      boton.disabled = false;
    }
  }

  /* ----------------------------------------------------------
     Checkout
     ---------------------------------------------------------- */
  function abrirCheckout() {
    if (!estado.usuario) {
      estado.pedidoPendiente = true;
      UI.cerrarDrawer();
      abrirAuth("registro", true);
      return;
    }
    if (!estado.carrito.length) {
      UI.toast("Tu pedido está vacío.", "info");
      return;
    }

    const perfil = estado.perfil || {};
    if (refs.checkNombre) refs.checkNombre.value = perfil.nombre || "";
    if (refs.checkTelefono) refs.checkTelefono.value = perfil.telefono || "";
    if (refs.checkEmail) refs.checkEmail.value = estado.usuario.email || "";
    if (refs.checkDireccion) refs.checkDireccion.value = "";
    if (refs.checkNotas) refs.checkNotas.value = "";
    if (refs.checkEntrega) refs.checkEntrega.value = "delivery";
    if (refs.checkPago) refs.checkPago.value = "efectivo";
    if (refs.checkoutError) refs.checkoutError.textContent = "";

    actualizarCheckout();
    UI.cerrarDrawer();
    UI.abrirModal("checkoutModal");
  }

  function actualizarCheckout() {
    const lineas = lineasCarrito();
    const subtotal = subtotalCarrito();
    const entrega = refs.checkEntrega ? refs.checkEntrega.value : "delivery";
    const envio = entrega === "delivery" ? Number(CFG.DELIVERY) : 0;

    if (refs.checkDireccionWrap) {
      refs.checkDireccionWrap.hidden = entrega !== "delivery";
    }
    if (refs.checkDireccion) {
      refs.checkDireccion.required = entrega === "delivery";
    }
    if (refs.checkSubtotal) refs.checkSubtotal.textContent = UI.dinero(subtotal);
    if (refs.checkEnvio) refs.checkEnvio.textContent = envio ? UI.dinero(envio) : "Gratis";
    if (refs.checkTotal) refs.checkTotal.textContent = UI.dinero(subtotal + envio);

    if (refs.checkPagoNota) {
      const metodo = refs.checkPago ? refs.checkPago.value : "efectivo";
      refs.checkPagoNota.textContent =
        metodo === "efectivo"
          ? "Paga al recibir tu pedido."
          : metodo === "qr"
            ? "Te mostraremos el QR al confirmar el pedido."
            : "Lleva tu tarjeta al momento de la entrega.";
    }

    if (refs.checkoutResumen) {
      refs.checkoutResumen.innerHTML = lineas
        .map(
          (linea) => `
          <li>
            <span class="checkout-item">
              <span class="checkout-qty">${linea.cantidad}×</span>
              ${UI.escapar(linea.producto.nombre)}
            </span>
            <strong>${UI.dinero(linea.producto.precio * linea.cantidad)}</strong>
          </li>`
        )
        .join("");
    }
  }

  async function enviarPedido(evento) {
    evento.preventDefault();
    if (!refs.checkoutForm) return;

    if (!refs.checkoutForm.reportValidity()) return;

    const datos = {
      nombre: refs.checkNombre.value.trim(),
      telefono: refs.checkTelefono.value.trim(),
      email: refs.checkEmail.value.trim(),
      metodo_entrega: refs.checkEntrega.value,
      direccion: refs.checkEntrega.value === "delivery" ? refs.checkDireccion.value.trim() : null,
      metodo_pago: refs.checkPago.value,
      notas: refs.checkNotas.value.trim()
    };

    if (datos.metodo_entrega === "delivery" && !datos.direccion) {
      UI.toast("Escribe la dirección de entrega.", "error");
      refs.checkDireccion.focus();
      return;
    }

    const items = estado.carrito.map((item) => ({
      producto_id: item.producto_id,
      cantidad: item.cantidad
    }));

    if (refs.checkoutError) refs.checkoutError.textContent = "";
    textoBoton(refs.checkoutSubmit, true, "Procesando…");

    try {
      const respuesta = await API.crearPedido(items, datos);
      const total = respuesta.total != null ? respuesta.total : subtotalCarrito();
      const codigo = UI.codigoPedido(respuesta.pedido_id);

      estado.carrito = [];
      guardarCarrito();
      renderCarrito();
      renderCarritoBadge();

      UI.cerrarModal("checkoutModal");
      await cargarProductos();
      renderFiltros();
      renderProductos();

      if (refs.successContent) {
        refs.successContent.innerHTML = `
          <button type="button" class="close-btn" data-close aria-label="Cerrar">×</button>
          <div class="success-icon">🍨</div>
          <span class="eyebrow">Pedido confirmado</span>
          <h2>¡Gracias por tu compra!</h2>
          <p>Tu pedido <strong>${codigo}</strong> quedó registrado. Te contactaremos al ${UI.escapar(datos.telefono)} para coordinar la ${datos.metodo_entrega === "delivery" ? "entrega" : "recojo"}.</p>
          <div class="success-total">
            <span>Total</span>
            <strong>${UI.dinero(total)}</strong>
          </div>
          <div class="success-meta">
            <span>${datos.metodo_entrega === "delivery" ? "🛵 Delivery" : "🏪 Recojo en tienda"}</span>
            <span>${UI.iconoPago(datos.metodo_pago)}</span>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-primary btn-block" id="btnVerPedidosExito">Ver mis pedidos</button>
            <button type="button" class="btn btn-ghost btn-block" data-close>Seguir comprando</button>
          </div>`;
      }
      UI.abrirModal("successModal");
      const verPedidos = document.getElementById("btnVerPedidosExito");
      if (verPedidos) {
        verPedidos.addEventListener("click", () => {
          UI.cerrarModal("successModal");
          abrirPedidos();
        });
      }
    } catch (error) {
      const mensaje = UI.traducirError(error);
      if (refs.checkoutError) refs.checkoutError.textContent = mensaje;
      UI.toast(mensaje, "error");
      await cargarProductos();
      renderProductos();
    } finally {
      textoBoton(refs.checkoutSubmit, false);
    }
  }

  /* ----------------------------------------------------------
     Mis pedidos
     ---------------------------------------------------------- */
  async function abrirPedidos() {
    if (!estado.usuario) {
      estado.pedidoPendiente = false;
      abrirAuth("login", true);
      return;
    }
    UI.abrirModal("ordersModal");
    if (refs.ordersList) {
      refs.ordersList.innerHTML = `<div class="state-box"><span class="spinner"></span><p>Cargando tus pedidos…</p></div>`;
    }
    try {
      const pedidos = await API.getPedidos({ soloMios: true });
      renderPedidos(pedidos);
    } catch (error) {
      if (refs.ordersList) {
        refs.ordersList.innerHTML = `<div class="state-box"><span class="state-icon">😕</span><p>${UI.escapar(UI.traducirError(error))}</p></div>`;
      }
    }
  }

  function renderPedidos(pedidos) {
    if (!refs.ordersList) return;
    if (!pedidos.length) {
      refs.ordersList.innerHTML = `
        <div class="state-box">
          <span class="state-icon">🍦</span>
          <h3>Aún no tienes pedidos</h3>
          <p>Cuando hagas tu primer pedido aparecerá aquí.</p>
          <button type="button" class="btn btn-primary" data-close>Ver el menú</button>
        </div>`;
      return;
    }

    refs.ordersList.innerHTML = pedidos
      .map((pedido) => {
        const items = pedido.items || [];
        return `
          <article class="order-card">
            <header>
              <div>
                <strong class="order-code">${UI.codigoPedido(pedido.id)}</strong>
                <span class="order-date">${UI.fecha(pedido.creado_en)}</span>
              </div>
              ${UI.badgeEstado(pedido.estado)}
            </header>
            <ul class="order-items">
              ${items
                .map(
                  (item) => `
                  <li>
                    <span>${item.cantidad}× ${UI.escapar(item.nombre_producto)}</span>
                    <span>${UI.dinero(item.precio_unitario * item.cantidad)}</span>
                  </li>`
                )
                .join("")}
            </ul>
            <footer>
              <span class="order-delivery">${UI.iconoEntrega(pedido.metodo_entrega)}</span>
              <strong>${UI.dinero(pedido.total)}</strong>
            </footer>
            ${pedido.direccion ? `<p class="order-address">📍 ${UI.escapar(pedido.direccion)}</p>` : ""}
          </article>`;
      })
      .join("");
  }

  /* ----------------------------------------------------------
     Eventos
     ---------------------------------------------------------- */
  function configurarBannerDemo() {
    if (!refs.demoBanner) return;
    if (API.modo !== "demo" || sessionStorage.getItem("cremosa_banner_cerrado") === "1") {
      refs.demoBanner.hidden = true;
      return;
    }
    refs.demoBanner.hidden = false;
    if (refs.demoBannerClose) {
      refs.demoBannerClose.addEventListener("click", () => {
        refs.demoBanner.hidden = true;
        sessionStorage.setItem("cremosa_banner_cerrado", "1");
      });
    }
  }

  function configurarNavegacion() {
    if (refs.navToggle && refs.mainNav) {
      refs.navToggle.addEventListener("click", () => {
        const abierto = refs.mainNav.classList.toggle("is-open");
        refs.navToggle.setAttribute("aria-expanded", abierto);
      });
      refs.mainNav.querySelectorAll("a").forEach((enlace) => {
        enlace.addEventListener("click", () => {
          refs.mainNav.classList.remove("is-open");
          refs.navToggle.setAttribute("aria-expanded", "false");
        });
      });
    }

    if (refs.btnCarrito) {
      refs.btnCarrito.addEventListener("click", () => {
        renderCarrito();
        UI.abrirDrawer();
      });
    }
    if (refs.btnSeguir) {
      refs.btnSeguir.addEventListener("click", () => UI.cerrarDrawer());
    }
    if (refs.cartClose) {
      refs.cartClose.addEventListener("click", () => UI.cerrarDrawer());
    }
    if (refs.btnCheckout) {
      refs.btnCheckout.addEventListener("click", abrirCheckout);
    }

    if (refs.btnMisPedidos) {
      refs.btnMisPedidos.addEventListener("click", abrirPedidos);
    }
  }

  function configurarCuenta() {
    if (refs.accountPop) {
      document.addEventListener("click", (evento) => {
        if (!refs.accountPop.hidden && !evento.target.closest(".account-wrap")) {
          refs.accountPop.hidden = true;
        }
      });
    }

    if (refs.btnCuenta) {
      refs.btnCuenta.addEventListener("click", (evento) => {
        evento.stopPropagation();
        if (estado.usuario) alternarCuentaPop();
        else abrirAuth("login");
      });
    }

    if (refs.popMisPedidos) {
      refs.popMisPedidos.addEventListener("click", () => {
        refs.accountPop.hidden = true;
        abrirPedidos();
      });
    }

    if (refs.popSalir) {
      refs.popSalir.addEventListener("click", async () => {
        try {
          await API.cerrarSesion();
          estado.usuario = null;
          estado.perfil = null;
          actualizarCuentaUI();
          renderCarrito();
          UI.toast("Cerraste sesión. ¡Vuelve pronto!", "info");
        } catch (error) {
          UI.toast(UI.traducirError(error), "error");
        }
      });
    }
  }

  function configurarCarrito() {
    if (refs.productGrid) {
      refs.productGrid.addEventListener("click", (evento) => {
        const botonCantidad = evento.target.closest("[data-qty]");
        if (botonCantidad) {
          const id = botonCantidad.dataset.id;
          const producto = buscarProducto(id);
          if (!producto) return;
          const actual = estado.cantidades[id] || 1;
          const nueva =
            botonCantidad.dataset.qty === "mas"
              ? Math.min(actual + 1, producto.stock)
              : Math.max(1, actual - 1);
          estado.cantidades[id] = nueva;
          actualizarStepper(id);
          const display = document.querySelector(`[data-qty-val="${id}"]`);
          if (display) display.textContent = nueva;
          return;
        }

        const agregar = evento.target.closest("[data-add]");
        if (agregar) agregarAlCarrito(agregar.dataset.add);
      });
    }

    if (refs.cartItems) {
      refs.cartItems.addEventListener("click", (evento) => {
        const boton = evento.target.closest("[data-cart]");
        if (!boton) return;
        const id = boton.dataset.id;
        if (boton.dataset.cart === "mas") cambiarCantidadCarrito(id, 1);
        else if (boton.dataset.cart === "menos") cambiarCantidadCarrito(id, -1);
        else if (boton.dataset.cart === "quitar") quitarDelCarrito(id);
      });
    }
  }

  function configurarAutenticacion() {
    UI.qsa("[data-auth-tab]").forEach((boton) => {
      boton.addEventListener("click", () => cambiarTabAuth(boton.dataset.authTab));
    });

    if (refs.loginForm) {
      refs.loginForm.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        if (refs.loginError) refs.loginError.textContent = "";
        textoBoton(refs.loginSubmit, true, "Ingresando…");
        try {
          await API.ingresar(refs.loginEmail.value.trim(), refs.loginPassword.value);
          await despuesDeIngresar();
        } catch (error) {
          if (refs.loginError) refs.loginError.textContent = UI.traducirError(error);
        } finally {
          textoBoton(refs.loginSubmit, false);
        }
      });
    }

    if (refs.registroForm) {
      refs.registroForm.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        if (refs.registroError) refs.registroError.textContent = "";
        textoBoton(refs.regSubmit, true, "Creando cuenta…");
        try {
          const resultado = await API.registrar({
            email: refs.regEmail.value.trim(),
            password: refs.regPassword.value,
            nombre: refs.regNombre.value.trim(),
            telefono: refs.regTelefono.value.trim()
          });
          if (resultado.needsConfirmation) {
            if (refs.registroError) {
              refs.registroError.textContent =
                "Te enviamos un correo de confirmación. Confírmalo y luego inicia sesión.";
            }
            cambiarTabAuth("login");
            if (refs.loginEmail) refs.loginEmail.value = refs.regEmail.value.trim();
          } else {
            await despuesDeIngresar();
          }
        } catch (error) {
          if (refs.registroError) refs.registroError.textContent = UI.traducirError(error);
        } finally {
          textoBoton(refs.regSubmit, false);
        }
      });
    }
  }

  function configurarCheckout() {
    if (refs.checkEntrega) refs.checkEntrega.addEventListener("change", actualizarCheckout);
    if (refs.checkPago) refs.checkPago.addEventListener("change", actualizarCheckout);
    if (refs.checkoutForm) refs.checkoutForm.addEventListener("submit", enviarPedido);
  }

  function configurarPedidos() {
    // Los modales se cierran globalmente con [data-close].
  }
})();
