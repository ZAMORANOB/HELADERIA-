/* ============================================================
   PANEL DE ADMINISTRACIÓN
   ============================================================ */

(function () {
  "use strict";

  const API = window.HC_API;
  const UI = window.HC_UI;
  const CFG = window.HC_CONFIG;

  const estado = {
    perfil: null,
    productos: [],
    pedidos: [],
    movimientos: [],
    gastos: [],
    vista: "resumen",
    filtros: { q: "", estado: "todos", desde: "", hasta: "" },
    editando: null,
    imagenBlob: null,
    imagenActual: null,
    imagenQuitada: false,
    cargando: false
  };

  const refs = {};

  document.addEventListener("DOMContentLoaded", iniciar);

  async function iniciar() {
    UI.initGlobal();
    guardarRefs();
    configurarLogin();
    configurarNavegacion();
    configurarPedidos();
    configurarInventario();
    configurarProductos();
    configurarGastos();
    configurarCierreSesion();
    await verificarSesion();
  }

  function guardarRefs() {
    [
      "adminLogin", "adminLoginForm", "adminEmail", "adminPassword", "adminLoginBtn",
      "adminLoginError", "demoHint", "btnDemoAdmin", "adminApp", "adminSidebar", "adminScrim",
      "adminMenuBtn", "adminUserName", "adminUserEmail", "btnAdminLogout", "connBadge",
      "viewTitle", "viewSubtitle", "btnRefrescar",
      "statVentasHoy", "statPedidosHoy", "statIngresos", "statCosto", "statGanancia",
      "statPerdidas", "statNeta", "statInventario", "statInventarioDetalle",
      "statIngresosDetalle", "statCostoDetalle", "statGananciaDetalle", "statNetaDetalle",
      "statPerdidasDetalle",
      "chartVentas", "resumenMes", "stockBajo", "topProductos", "ultimosPedidos",
      "filtroPedido", "filtroEstado", "filtroDesde", "filtroHasta", "btnLimpiarFiltros",
      "btnExportar", "tablaPedidos", "pedidosCount",
      "tablaInventario", "tablaMovimientos", "btnMovimiento",
      "tablaProductos", "btnNuevoProducto",
      "tablaGastos", "gastosResumen", "btnNuevoGasto",
      "productoModal", "productoModalTitle", "productoForm", "prodId", "prodNombre",
      "prodCategoria", "prodDescripcion", "prodIngredientes", "prodPrecio", "prodCosto",
      "prodStock", "prodStockMin", "prodEmoji", "prodImagen", "prodPreview",
      "prodQuitarImagen", "prodActivo", "prodGuardar", "prodError", "prodImagenUrl",
      "stockModal", "stockForm", "stockProducto", "stockTipo", "stockCantidad",
      "stockMotivo", "stockGuardar", "stockError", "stockModalTitle", "stockAyuda",
      "pedidoModal", "pedidoDetalle",
      "gastoModal", "gastoForm", "gastoDescripcion", "gastoMonto", "gastoCategoria",
      "gastoFecha", "gastoGuardar", "gastoError"
    ].forEach((id) => {
      refs[id] = document.getElementById(id);
    });
  }

  /* ----------------------------------------------------------
     Sesión y login
     ---------------------------------------------------------- */
  async function verificarSesion() {
    try {
      const sesion = await API.getSession();
      if (!sesion) {
        mostrarLogin();
        return;
      }
      const perfil = await API.getPerfil();
      if (!perfil || perfil.rol !== "admin") {
        mostrarLogin(
          "La cuenta " +
            (sesion.user.email || "") +
            " no tiene permisos de administrador. Ingresa con una cuenta admin."
        );
        return;
      }
      estado.perfil = perfil;
      mostrarApp();
      await cargarDatos();
    } catch (error) {
      mostrarLogin(UI.traducirError(error));
    }
  }

  function mostrarLogin(mensaje) {
    if (refs.adminLogin) refs.adminLogin.hidden = false;
    if (refs.adminApp) refs.adminApp.hidden = true;
    if (refs.adminLoginError) refs.adminLoginError.textContent = mensaje || "";
    if (refs.demoHint) {
      refs.demoHint.hidden = API.modo !== "demo";
    }
    setTimeout(() => refs.adminEmail && refs.adminEmail.focus(), 150);
  }

  function mostrarApp() {
    if (refs.adminLogin) refs.adminLogin.hidden = true;
    if (refs.adminApp) refs.adminApp.hidden = false;
    if (refs.adminUserName) refs.adminUserName.textContent = estado.perfil.nombre || "Administrador";
    if (refs.adminUserEmail) refs.adminUserEmail.textContent = estado.perfil.email || "";
    if (refs.connBadge) {
      refs.connBadge.textContent = API.modo === "supabase" ? "Supabase conectado" : "Modo demo local";
      refs.connBadge.className = "conn-badge " + (API.modo === "supabase" ? "ok" : "demo");
    }
    poblarCategorias();
    cambiarVista("resumen");
  }

  function configurarLogin() {
    if (refs.adminLoginForm) {
      refs.adminLoginForm.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        if (refs.adminLoginError) refs.adminLoginError.textContent = "";
        textoBoton(refs.adminLoginBtn, true, "Ingresando…");
        try {
          await API.ingresar(refs.adminEmail.value.trim(), refs.adminPassword.value);
          const perfil = await API.getPerfil();
          if (!perfil || perfil.rol !== "admin") {
            await API.cerrarSesion();
            throw new Error(
              "Esta cuenta no es administradora. Revisa el README para asignar el rol admin."
            );
          }
          estado.perfil = perfil;
          mostrarApp();
          await cargarDatos();
          UI.toast("Bienvenido al panel de administración.", "ok");
        } catch (error) {
          if (refs.adminLoginError) {
            refs.adminLoginError.textContent = UI.traducirError(error);
          }
        } finally {
          textoBoton(refs.adminLoginBtn, false);
        }
      });
    }

    if (refs.btnDemoAdmin) {
      refs.btnDemoAdmin.addEventListener("click", () => {
        if (refs.adminEmail) refs.adminEmail.value = "admin@cremosa.demo";
        if (refs.adminPassword) refs.adminPassword.value = "admin123";
        if (refs.adminLoginForm) {
          refs.adminLoginForm.dispatchEvent(
            new Event("submit", { cancelable: true, bubbles: true })
          );
        }
      });
    }
  }

  function configurarCierreSesion() {
    if (refs.btnAdminLogout) {
      refs.btnAdminLogout.addEventListener("click", async () => {
        try {
          await API.cerrarSesion();
          mostrarLogin();
          UI.toast("Sesión cerrada.", "info");
        } catch (error) {
          UI.toast(UI.traducirError(error), "error");
        }
      });
    }
  }

  /* ----------------------------------------------------------
     Datos
     ---------------------------------------------------------- */
  async function cargarDatos(silencioso = false) {
    if (estado.cargando) return;
    estado.cargando = true;
    try {
      const [productos, pedidos, movimientos, gastos] = await Promise.all([
        API.getProductos({ soloActivos: false }),
        API.getPedidos(),
        API.getMovimientos(),
        API.getGastos()
      ]);
      estado.productos = productos;
      estado.pedidos = pedidos;
      estado.movimientos = movimientos;
      estado.gastos = gastos;
      poblarCategorias();
      renderVista();
      if (silencioso) UI.toast("Datos actualizados.", "ok");
    } catch (error) {
      console.error(error);
      UI.toast(UI.traducirError(error), "error");
    } finally {
      estado.cargando = false;
    }
  }

  function productoPorId(id) {
    return estado.productos.find((p) => p.id === id) || null;
  }

  /* ----------------------------------------------------------
     Navegación
     ---------------------------------------------------------- */
  const TITULOS = {
    resumen: ["Resumen general", "Así va tu heladería hoy."],
    pedidos: ["Registro de ventas", "Pedidos, clientes y estados de entrega."],
    inventario: ["Inventario", "Stock, entradas, mermas y movimientos."],
    productos: ["Productos", "Catálogo, precios, fotos y disponibilidad."],
    gastos: ["Gastos", "Costos operativos para calcular tu ganancia real."]
  };

  function configurarNavegacion() {
    UI.qsa("[data-view]").forEach((boton) => {
      boton.addEventListener("click", () => cambiarVista(boton.dataset.view));
    });

    UI.qsa("[data-goto]").forEach((boton) => {
      boton.addEventListener("click", () => cambiarVista(boton.dataset.goto));
    });

    if (refs.adminMenuBtn) {
      refs.adminMenuBtn.addEventListener("click", () => {
        refs.adminSidebar.classList.add("open");
        refs.adminScrim.hidden = false;
      });
    }
    if (refs.adminScrim) {
      refs.adminScrim.addEventListener("click", cerrarSidebar);
    }
    if (refs.btnRefrescar) {
      refs.btnRefrescar.addEventListener("click", () => cargarDatos(true));
    }

    document.addEventListener("keydown", (evento) => {
      if (evento.key === "Escape") cerrarSidebar();
    });
  }

  function cerrarSidebar() {
    if (refs.adminSidebar) refs.adminSidebar.classList.remove("open");
    if (refs.adminScrim) refs.adminScrim.hidden = true;
  }

  function cambiarVista(vista) {
    estado.vista = vista;
    UI.qsa(".admin-nav [data-view]").forEach((boton) => {
      boton.classList.toggle("is-active", boton.dataset.view === vista);
    });
    UI.qsa("[data-panel]").forEach((panel) => {
      panel.hidden = panel.dataset.panel !== vista;
    });
    const [titulo, subtitulo] = TITULOS[vista] || ["Panel", ""];
    if (refs.viewTitle) refs.viewTitle.textContent = titulo;
    if (refs.viewSubtitle) refs.viewSubtitle.textContent = subtitulo;
    cerrarSidebar();
    renderVista();
  }

  function renderVista() {
    if (estado.vista === "resumen") renderResumen();
    else if (estado.vista === "pedidos") renderPedidos();
    else if (estado.vista === "inventario") renderInventario();
    else if (estado.vista === "productos") renderProductos();
    else if (estado.vista === "gastos") renderGastos();
  }

  /* ----------------------------------------------------------
     Resumen / estadísticas
     ---------------------------------------------------------- */
  function calcularMetricas() {
    const ahora = new Date();
    const inicioMes = new Date(ahora.getFullYear(), ahora.getMonth(), 1);
    const claveHoy = UI.fechaInput(ahora);

    const validos = estado.pedidos.filter((p) => p.estado !== "cancelado");
    const deHoy = validos.filter((p) => UI.fechaInput(p.creado_en) === claveHoy);
    const delMes = validos.filter((p) => {
      const f = UI.aFecha(p.creado_en);
      return f && f >= inicioMes;
    });

    const ingresos = delMes.reduce((total, p) => total + Number(p.total || 0), 0);
    const ventasHoy = deHoy.reduce((total, p) => total + Number(p.total || 0), 0);
    const costo = delMes.reduce((total, p) => {
      return (
        total +
        (p.items || []).reduce(
          (sub, item) =>
            sub + Number(item.costo_unitario || 0) * Number(item.cantidad || 0),
          0
        )
      );
    }, 0);

    const gastosMes = estado.gastos
      .filter((g) => {
        const f = UI.aFecha(g.fecha);
        return f && f >= inicioMes;
      })
      .reduce((total, g) => total + Number(g.monto || 0), 0);

    const mermasMes = estado.movimientos
      .filter((m) => {
        const f = UI.aFecha(m.creado_en);
        return m.tipo === "merma" && f && f >= inicioMes;
      })
      .reduce(
        (total, m) =>
          total +
          Number(m.cantidad || 0) *
            Number(
              m.costo_unitario != null
                ? m.costo_unitario
                : (productoPorId(m.producto_id) || {}).costo || 0
            ),
        0
      );

    const gananciaBruta = ingresos - costo;
    const perdidas = gastosMes + mermasMes;
    const gananciaNeta = gananciaBruta - perdidas;
    const unidadesInventario = estado.productos
      .filter((p) => p.activo)
      .reduce((total, p) => total + Number(p.stock || 0), 0);
    const valorInventario = estado.productos
      .filter((p) => p.activo)
      .reduce((total, p) => total + Number(p.stock || 0) * Number(p.costo || 0), 0);

    return {
      ahora,
      inicioMes,
      deHoy,
      delMes,
      ingresos,
      ventasHoy,
      costo,
      gastosMes,
      mermasMes,
      gananciaBruta,
      perdidas,
      gananciaNeta,
      ticketPromedio: delMes.length ? ingresos / delMes.length : 0,
      margen: ingresos ? (gananciaNeta / ingresos) * 100 : 0,
      unidadesInventario,
      valorInventario
    };
  }

  function renderResumen() {
    const m = calcularMetricas();

    if (refs.statVentasHoy) refs.statVentasHoy.textContent = UI.dinero(m.ventasHoy);
    if (refs.statPedidosHoy) {
      refs.statPedidosHoy.textContent =
        m.deHoy.length + (m.deHoy.length === 1 ? " pedido hoy" : " pedidos hoy");
    }
    if (refs.statIngresos) refs.statIngresos.textContent = UI.dinero(m.ingresos);
    if (refs.statIngresosDetalle) {
      refs.statIngresosDetalle.textContent = `${m.delMes.length} pedidos este mes`;
    }
    if (refs.statCosto) refs.statCosto.textContent = UI.dinero(m.costo);
    if (refs.statCostoDetalle) {
      refs.statCostoDetalle.textContent = m.ingresos
        ? `${Math.round((m.costo / m.ingresos) * 100)}% de los ingresos`
        : "Sin ventas este mes";
    }
    if (refs.statGanancia) refs.statGanancia.textContent = UI.dinero(m.gananciaBruta);
    if (refs.statGananciaDetalle) {
      refs.statGananciaDetalle.textContent = "Ingresos menos costo de productos";
    }
    if (refs.statPerdidas) refs.statPerdidas.textContent = UI.dinero(m.perdidas);
    if (refs.statPerdidasDetalle) {
      refs.statPerdidasDetalle.textContent = `Gastos ${UI.dinero(m.gastosMes)} · Mermas ${UI.dinero(m.mermasMes)}`;
    }
    if (refs.statNeta) {
      refs.statNeta.textContent = UI.dinero(m.gananciaNeta);
      refs.statNeta.classList.toggle("is-negative", m.gananciaNeta < 0);
    }
    if (refs.statNetaDetalle) {
      refs.statNetaDetalle.textContent =
        "Margen neto " + (m.ingresos ? m.margen.toFixed(1) : "0") + "%";
    }
    if (refs.statInventario) refs.statInventario.textContent = UI.dinero(m.valorInventario);
    if (refs.statInventarioDetalle) {
      refs.statInventarioDetalle.textContent = `${UI.cantidad(m.unidadesInventario)} unidades en stock`;
    }

    renderChart(m);
    renderResumenMes(m);
    renderStockBajo();
    renderTopProductos(m);
    renderUltimosPedidos();
  }

  function renderChart(metricas) {
    if (!refs.chartVentas) return;
    const dias = [];
    for (let i = 6; i >= 0; i--) {
      const fecha = new Date();
      fecha.setDate(fecha.getDate() - i);
      fecha.setHours(0, 0, 0, 0);
      const siguiente = new Date(fecha);
      siguiente.setDate(siguiente.getDate() + 1);
      const total = metricas.delMes.length
        ? estado.pedidos
            .filter((p) => p.estado !== "cancelado")
            .filter((p) => {
              const f = UI.aFecha(p.creado_en);
              return f && f >= fecha && f < siguiente;
            })
            .reduce((suma, p) => suma + Number(p.total || 0), 0)
        : estado.pedidos
            .filter((p) => p.estado !== "cancelado")
            .filter((p) => {
              const f = UI.aFecha(p.creado_en);
              return f && f >= fecha && f < siguiente;
            })
            .reduce((suma, p) => suma + Number(p.total || 0), 0);
      dias.push({ fecha, total });
    }

    const maximo = Math.max(...dias.map((d) => d.total), 1);

    refs.chartVentas.innerHTML = dias
      .map((dia) => {
        const altura = Math.max(3, (dia.total / maximo) * 100);
        const etiqueta = `${UI.fechaDia(dia.fecha)} ${dia.fecha.getDate()}`;
        return `
          <div class="chart-col" title="${etiqueta}: ${UI.dinero(dia.total)}">
            <span class="chart-value">${dia.total ? Math.round(dia.total) : ""}</span>
            <div class="chart-bar-wrap">
              <div class="chart-bar ${dia.total ? "" : "is-zero"}" style="height:${altura}%"></div>
            </div>
            <span class="chart-label">${UI.escapar(etiqueta)}</span>
          </div>`;
      })
      .join("");
  }

  function renderResumenMes(m) {
    if (!refs.resumenMes) return;
    refs.resumenMes.innerHTML = `
      <li><span>Ingresos por ventas</span><strong>${UI.dinero(m.ingresos)}</strong></li>
      <li><span>Costo de productos</span><strong class="neg">− ${UI.dinero(m.costo)}</strong></li>
      <li class="sub"><span>Ganancia bruta</span><strong>${UI.dinero(m.gananciaBruta)}</strong></li>
      <li><span>Gastos operativos</span><strong class="neg">− ${UI.dinero(m.gastosMes)}</strong></li>
      <li><span>Pérdidas por merma</span><strong class="neg">− ${UI.dinero(m.mermasMes)}</strong></li>
      <li class="total ${m.gananciaNeta < 0 ? "neg" : ""}">
        <span>Ganancia neta</span><strong>${UI.dinero(m.gananciaNeta)}</strong>
      </li>
      <li class="muted">Ticket promedio: ${UI.dinero(m.ticketPromedio)}</li>
    `;
  }

  function renderStockBajo() {
    if (!refs.stockBajo) return;
    const bajos = estado.productos
      .filter((p) => p.activo && Number(p.stock) <= Number(p.stock_minimo || 0))
      .sort((a, b) => Number(a.stock) - Number(b.stock))
      .slice(0, 5);

    if (!bajos.length) {
      refs.stockBajo.innerHTML = `<div class="empty-mini"><span>✓</span> Todo el inventario está por encima del mínimo.</div>`;
      return;
    }

    refs.stockBajo.innerHTML = bajos
      .map(
        (p) => `
        <div class="mini-row">
          <div class="mini-main">
            <span class="mini-emoji">${UI.escapar(p.emoji || "🍦")}</span>
            <div>
              <strong>${UI.escapar(p.nombre)}</strong>
              <small>Mínimo ${p.stock_minimo} · ${UI.dinero(p.precio)}</small>
            </div>
          </div>
          <span class="badge ${p.stock <= 0 ? "badge-cancelado" : "badge-pendiente"}">${p.stock} en stock</span>
          <button type="button" class="btn btn-tiny" data-stock-id="${UI.escapar(p.id)}" data-stock-tipo="entrada">Reponer</button>
        </div>`
      )
      .join("");

    refs.stockBajo.querySelectorAll("[data-stock-id]").forEach((boton) => {
      boton.addEventListener("click", () =>
        abrirStockModal(boton.dataset.stockId, "entrada")
      );
    });
  }

  function renderTopProductos(metricas) {
    if (!refs.topProductos) return;
    const mapa = new Map();
    metricas.delMes.forEach((pedido) => {
      (pedido.items || []).forEach((item) => {
        const clave = item.nombre_producto;
        const actual = mapa.get(clave) || { nombre: clave, cantidad: 0, ingresos: 0 };
        actual.cantidad += Number(item.cantidad || 0);
        actual.ingresos +=
          Number(item.precio_unitario || 0) * Number(item.cantidad || 0);
        mapa.set(clave, actual);
      });
    });

    const lista = Array.from(mapa.values())
      .sort((a, b) => b.cantidad - a.cantidad)
      .slice(0, 5);

    if (!lista.length) {
      refs.topProductos.innerHTML = `<div class="empty-mini">Aún no hay ventas este mes.</div>`;
      return;
    }

    const max = lista[0].cantidad || 1;
    refs.topProductos.innerHTML = lista
      .map(
        (item, indice) => `
        <div class="top-item">
          <span class="top-rank">${indice + 1}</span>
          <div class="top-info">
            <div class="top-line">
              <strong>${UI.escapar(item.nombre)}</strong>
              <span>${item.cantidad} vendidos</span>
            </div>
            <div class="top-bar"><span style="width:${(item.cantidad / max) * 100}%"></span></div>
          </div>
          <strong class="top-money">${UI.dinero(item.ingresos)}</strong>
        </div>`
      )
      .join("");
  }

  function renderUltimosPedidos() {
    if (!refs.ultimosPedidos) return;
    const pedidos = estado.pedidos.slice(0, 5);
    if (!pedidos.length) {
      refs.ultimosPedidos.innerHTML = `<div class="empty-mini">Todavía no hay pedidos.</div>`;
      return;
    }
    refs.ultimosPedidos.innerHTML = pedidos
      .map(
        (p) => `
        <button type="button" class="mini-row mini-button" data-pedido-id="${UI.escapar(p.id)}">
          <div class="mini-main">
            <span class="mini-emoji">🧾</span>
            <div>
              <strong>${UI.codigoPedido(p.id)}</strong>
              <small>${UI.escapar(p.cliente_nombre)} · ${UI.fechaCorta(p.creado_en)}</small>
            </div>
          </div>
          ${UI.badgeEstado(p.estado)}
          <strong>${UI.dinero(p.total)}</strong>
        </button>`
      )
      .join("");

    refs.ultimosPedidos.querySelectorAll("[data-pedido-id]").forEach((boton) => {
      boton.addEventListener("click", () =>
        abrirPedidoDetalle(boton.dataset.pedidoId)
      );
    });
  }

  /* ----------------------------------------------------------
     Pedidos
     ---------------------------------------------------------- */
  function configurarPedidos() {
    [refs.filtroPedido, refs.filtroEstado, refs.filtroDesde, refs.filtroHasta].forEach(
      (campo) => {
        if (!campo) return;
        campo.addEventListener("input", () => {
          estado.filtros.q = refs.filtroPedido ? refs.filtroPedido.value.trim() : "";
          estado.filtros.estado = refs.filtroEstado ? refs.filtroEstado.value : "todos";
          estado.filtros.desde = refs.filtroDesde ? refs.filtroDesde.value : "";
          estado.filtros.hasta = refs.filtroHasta ? refs.filtroHasta.value : "";
          renderPedidos();
        });
        campo.addEventListener("change", () => {
          estado.filtros.q = refs.filtroPedido ? refs.filtroPedido.value.trim() : "";
          estado.filtros.estado = refs.filtroEstado ? refs.filtroEstado.value : "todos";
          estado.filtros.desde = refs.filtroDesde ? refs.filtroDesde.value : "";
          estado.filtros.hasta = refs.filtroHasta ? refs.filtroHasta.value : "";
          renderPedidos();
        });
      }
    );

    if (refs.btnLimpiarFiltros) {
      refs.btnLimpiarFiltros.addEventListener("click", () => {
        if (refs.filtroPedido) refs.filtroPedido.value = "";
        if (refs.filtroEstado) refs.filtroEstado.value = "todos";
        if (refs.filtroDesde) refs.filtroDesde.value = "";
        if (refs.filtroHasta) refs.filtroHasta.value = "";
        estado.filtros = { q: "", estado: "todos", desde: "", hasta: "" };
        renderPedidos();
      });
    }

    if (refs.btnExportar) {
      refs.btnExportar.addEventListener("click", exportarPedidos);
    }
  }

  function pedidosFiltrados() {
    const { q, estado: filtroEstado, desde, hasta } = estado.filtros;
    const texto = q.toLowerCase();
    const desdeFecha = desde ? new Date(desde + "T00:00:00") : null;
    const hastaFecha = hasta ? new Date(hasta + "T23:59:59") : null;

    return estado.pedidos.filter((p) => {
      if (filtroEstado !== "todos" && p.estado !== filtroEstado) return false;
      if (desdeFecha || hastaFecha) {
        const f = UI.aFecha(p.creado_en);
        if (desdeFecha && f < desdeFecha) return false;
        if (hastaFecha && f > hastaFecha) return false;
      }
      if (texto) {
        const contenido = [
          UI.codigoPedido(p.id),
          p.cliente_nombre,
          p.cliente_email,
          p.cliente_telefono
        ]
          .join(" ")
          .toLowerCase();
        if (!contenido.includes(texto)) return false;
      }
      return true;
    });
  }

  function renderPedidos() {
    if (!refs.tablaPedidos) return;
    const pedidos = pedidosFiltrados();
    if (refs.pedidosCount) {
      refs.pedidosCount.textContent =
        pedidos.length + (pedidos.length === 1 ? " pedido" : " pedidos");
    }

    if (!pedidos.length) {
      refs.tablaPedidos.innerHTML = `<div class="empty-table">No hay pedidos que coincidan con los filtros.</div>`;
      return;
    }

    refs.tablaPedidos.innerHTML = `
      <table class="tabla">
        <thead>
          <tr>
            <th>Pedido</th>
            <th>Fecha</th>
            <th>Cliente</th>
            <th>Entrega</th>
            <th>Pago</th>
            <th class="num">Total</th>
            <th>Estado</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          ${pedidos
            .map(
              (p) => `
              <tr>
                <td><strong class="mono">${UI.codigoPedido(p.id)}</strong></td>
                <td>${UI.fecha(p.creado_en)}</td>
                <td>
                  <div class="cell-stack">
                    <span>${UI.escapar(p.cliente_nombre)}</span>
                    <small>${UI.escapar(p.cliente_email || "")}</small>
                  </div>
                </td>
                <td>${UI.iconoEntrega(p.metodo_entrega)}</td>
                <td>${UI.iconoPago(p.metodo_pago)}</td>
                <td class="num">${UI.dinero(p.total)}</td>
                <td>${UI.badgeEstado(p.estado)}</td>
                <td class="actions-cell">
                  <button type="button" class="btn btn-tiny" data-pedido-id="${UI.escapar(p.id)}">Ver</button>
                </td>
              </tr>`
            )
            .join("")}
        </tbody>
      </table>`;

    refs.tablaPedidos.querySelectorAll("[data-pedido-id]").forEach((boton) => {
      boton.addEventListener("click", () =>
        abrirPedidoDetalle(boton.dataset.pedidoId)
      );
    });
  }

  function abrirPedidoDetalle(id) {
    const pedido = estado.pedidos.find((p) => p.id === id);
    if (!pedido || !refs.pedidoDetalle) return;

    const items = pedido.items || [];
    const ganancia = items.reduce(
      (total, item) =>
        total +
        (Number(item.precio_unitario || 0) - Number(item.costo_unitario || 0)) *
          Number(item.cantidad || 0),
      0
    );

    refs.pedidoDetalle.innerHTML = `
      <button type="button" class="close-btn" data-close aria-label="Cerrar">×</button>
      <div class="pedido-detalle-head">
        <div>
          <span class="eyebrow">Pedido</span>
          <h2>${UI.codigoPedido(pedido.id)}</h2>
          <p class="hint">${UI.fecha(pedido.creado_en)}</p>
        </div>
        ${UI.badgeEstado(pedido.estado)}
      </div>

      <div class="detalle-grid">
        <div class="detalle-box">
          <h3>Cliente</h3>
          <p><strong>${UI.escapar(pedido.cliente_nombre)}</strong></p>
          <p>${UI.escapar(pedido.cliente_email || "Sin correo")}</p>
          <p>${UI.escapar(pedido.cliente_telefono || "Sin teléfono")}</p>
        </div>
        <div class="detalle-box">
          <h3>Entrega y pago</h3>
          <p>${UI.iconoEntrega(pedido.metodo_entrega)}</p>
          <p>${UI.escapar(pedido.direccion || "Recojo en tienda")}</p>
          <p>Pago: ${UI.iconoPago(pedido.metodo_pago)}</p>
        </div>
      </div>

      <h3 class="detalle-subtitle">Productos</h3>
      <div class="table-wrap">
        <table class="tabla tabla-compacta">
          <thead><tr><th>Cant.</th><th>Producto</th><th class="num">Precio</th><th class="num">Subtotal</th></tr></thead>
          <tbody>
            ${items
              .map(
                (item) => `
                <tr>
                  <td>${item.cantidad}</td>
                  <td>${UI.escapar(item.nombre_producto)}</td>
                  <td class="num">${UI.dinero(item.precio_unitario)}</td>
                  <td class="num">${UI.dinero(item.precio_unitario * item.cantidad)}</td>
                </tr>`
              )
              .join("")}
          </tbody>
        </table>
      </div>

      <div class="detalle-totales">
        <div><span>Subtotal</span><strong>${UI.dinero(pedido.subtotal)}</strong></div>
        <div><span>Envío</span><strong>${Number(pedido.costo_envio) ? UI.dinero(pedido.costo_envio) : "Gratis"}</strong></div>
        <div class="total"><span>Total</span><strong>${UI.dinero(pedido.total)}</strong></div>
        <div class="ganancia"><span>Ganancia estimada</span><strong>${UI.dinero(ganancia)}</strong></div>
      </div>

      ${pedido.notas ? `<div class="detalle-nota"><strong>Nota del cliente:</strong> ${UI.escapar(pedido.notas)}</div>` : ""}

      <div class="estado-editor">
        <label>Cambiar estado
          <select id="detalleEstado">
            <option value="pendiente" ${pedido.estado === "pendiente" ? "selected" : ""}>Pendiente</option>
            <option value="preparando" ${pedido.estado === "preparando" ? "selected" : ""}>Preparando</option>
            <option value="entregado" ${pedido.estado === "entregado" ? "selected" : ""}>Entregado</option>
            <option value="cancelado" ${pedido.estado === "cancelado" ? "selected" : ""}>Cancelado</option>
          </select>
        </label>
        <button type="button" class="btn btn-primary" id="btnGuardarEstado">Actualizar estado</button>
      </div>
      <p class="hint">Al cancelar un pedido, el stock de sus productos se devuelve automáticamente.</p>
      <p class="form-error" id="detalleError"></p>
    `;

    UI.abrirModal("pedidoModal");

    const boton = document.getElementById("btnGuardarEstado");
    if (boton) {
      boton.addEventListener("click", async () => {
        const select = document.getElementById("detalleEstado");
        const error = document.getElementById("detalleError");
        const nuevo = select.value;
        if (nuevo === pedido.estado) {
          UI.toast("El pedido ya tiene ese estado.", "info");
          return;
        }
        if (nuevo === "cancelado") {
          const confirmar = await UI.confirmar(
            "Se devolverá el stock de todos los productos de este pedido. ¿Cancelar de todas formas?",
            { titulo: "Cancelar pedido", aceptar: "Sí, cancelar" }
          );
          if (!confirmar) return;
        }
        textoBoton(boton, true, "Guardando…");
        try {
          await API.cambiarEstadoPedido(pedido.id, nuevo);
          UI.cerrarModal("pedidoModal");
          UI.toast("Estado del pedido actualizado.", "ok");
          await cargarDatos();
        } catch (err) {
          if (error) error.textContent = UI.traducirError(err);
          UI.toast(UI.traducirError(err), "error");
        } finally {
          textoBoton(boton, false);
        }
      });
    }
  }

  function exportarPedidos() {
    const pedidos = pedidosFiltrados();
    if (!pedidos.length) {
      UI.toast("No hay pedidos para exportar.", "info");
      return;
    }
    const filas = [
      [
        "Código", "Fecha", "Cliente", "Email", "Teléfono", "Entrega",
        "Dirección", "Pago", "Estado", "Productos", "Subtotal", "Envío", "Total"
      ]
    ];
    pedidos.forEach((p) => {
      const productos = (p.items || [])
        .map((i) => `${i.cantidad}x ${i.nombre_producto}`)
        .join(" | ");
      filas.push([
        UI.codigoPedido(p.id),
        UI.fecha(p.creado_en),
        p.cliente_nombre,
        p.cliente_email || "",
        p.cliente_telefono || "",
        p.metodo_entrega === "delivery" ? "Delivery" : "Recojo en tienda",
        p.direccion || "",
        UI.iconoPago(p.metodo_pago),
        UI.estadoInfo(p.estado).texto,
        productos,
        Number(p.subtotal || 0).toFixed(2),
        Number(p.costo_envio || 0).toFixed(2),
        Number(p.total || 0).toFixed(2)
      ]);
    });

    const csv =
      "\uFEFF" +
      filas
        .map((fila) =>
          fila
            .map((celda) => `"${String(celda == null ? "" : celda).replace(/"/g, '""')}"`)
            .join(";")
        )
        .join("\r\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = `ventas-cremosa-${UI.fechaInput(new Date())}.csv`;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    URL.revokeObjectURL(url);
    UI.toast("Registro de ventas exportado.", "ok");
  }

  /* ----------------------------------------------------------
     Inventario
     ---------------------------------------------------------- */
  function configurarInventario() {
    if (refs.btnMovimiento) {
      refs.btnMovimiento.addEventListener("click", () => abrirStockModal(null, "entrada"));
    }
    if (refs.tablaInventario) {
      refs.tablaInventario.addEventListener("click", (evento) => {
        const boton = evento.target.closest("[data-stock-id]");
        if (!boton) return;
        abrirStockModal(boton.dataset.stockId, boton.dataset.stockTipo || "entrada");
      });
    }
    if (refs.stockForm) {
      refs.stockForm.addEventListener("submit", enviarStock);
    }
    if (refs.stockTipo) {
      refs.stockTipo.addEventListener("change", actualizarAyudaStock);
    }
  }

  function renderInventario() {
    if (!refs.tablaInventario) return;

    if (!estado.productos.length) {
      refs.tablaInventario.innerHTML = `<div class="empty-table">Aún no hay productos en el catálogo.</div>`;
    } else {
      const productos = [...estado.productos].sort((a, b) => {
        if (a.activo !== b.activo) return a.activo ? -1 : 1;
        return Number(a.stock) - Number(b.stock);
      });

      refs.tablaInventario.innerHTML = `
        <table class="tabla">
          <thead>
            <tr>
              <th>Producto</th>
              <th>Categoría</th>
              <th class="num">Stock</th>
              <th class="num">Mínimo</th>
              <th class="num">Costo</th>
              <th class="num">Valor</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            ${productos
              .map((p) => {
                const bajo = Number(p.stock) <= Number(p.stock_minimo || 0);
                const agotado = Number(p.stock) <= 0;
                return `
                  <tr class="${p.activo ? "" : "row-inactive"}">
                    <td>
                      <div class="cell-producto">
                        <span class="thumb">${
                          p.imagen_url
                            ? `<img src="${UI.escapar(p.imagen_url)}" alt="" onerror="this.style.display='none'">`
                            : UI.escapar(p.emoji || "🍦")
                        }</span>
                        <div class="cell-stack">
                          <span>${UI.escapar(p.nombre)}</span>
                          <small>${UI.dinero(p.precio)} venta</small>
                        </div>
                      </div>
                    </td>
                    <td>${UI.escapar(p.categoria)}</td>
                    <td class="num">
                      <span class="badge ${agotado ? "badge-cancelado" : bajo ? "badge-pendiente" : "badge-entregado"}">${p.stock}</span>
                    </td>
                    <td class="num">${p.stock_minimo}</td>
                    <td class="num">${UI.dinero(p.costo)}</td>
                    <td class="num">${UI.dinero(Number(p.stock) * Number(p.costo))}</td>
                    <td class="actions-cell">
                      <button type="button" class="btn btn-tiny" data-stock-id="${UI.escapar(p.id)}" data-stock-tipo="entrada">Entrada</button>
                      <button type="button" class="btn btn-tiny btn-ghost" data-stock-id="${UI.escapar(p.id)}" data-stock-tipo="merma">Merma</button>
                    </td>
                  </tr>`;
              })
              .join("")}
          </tbody>
        </table>`;
    }

    if (refs.tablaMovimientos) {
      const movimientos = estado.movimientos.slice(0, 80);
      if (!movimientos.length) {
        refs.tablaMovimientos.innerHTML = `<div class="empty-table">Sin movimientos registrados.</div>`;
      } else {
        const etiquetas = {
          entrada: ["Entrada", "entregado"],
          venta: ["Venta", "preparando"],
          merma: ["Merma", "cancelado"],
          ajuste: ["Ajuste", "neutro"]
        };
        refs.tablaMovimientos.innerHTML = `
          <table class="tabla tabla-compacta">
            <thead><tr><th>Fecha</th><th>Producto</th><th>Tipo</th><th class="num">Cantidad</th><th>Motivo</th></tr></thead>
            <tbody>
              ${movimientos
                .map((m) => {
                  const info = etiquetas[m.tipo] || [m.tipo, "neutro"];
                  const signo = m.tipo === "entrada" ? "+" : "−";
                  return `
                    <tr>
                      <td>${UI.fecha(m.creado_en)}</td>
                      <td>${UI.escapar(m.producto_nombre || "Producto")}</td>
                      <td><span class="badge badge-${info[1]}">${info[0]}</span></td>
                      <td class="num">${signo}${m.cantidad}</td>
                      <td>${UI.escapar(m.motivo || "—")}</td>
                    </tr>`;
                })
                .join("")}
            </tbody>
          </table>`;
      }
    }
  }

  function abrirStockModal(productoId, tipo) {
    if (!refs.stockForm) return;
    refs.stockForm.reset();
    if (refs.stockError) refs.stockError.textContent = "";

    if (refs.stockProducto) {
      refs.stockProducto.innerHTML = estado.productos
        .filter((p) => p.activo)
        .map(
          (p) =>
            `<option value="${UI.escapar(p.id)}">${UI.escapar(p.nombre)} · stock ${p.stock}</option>`
        )
        .join("");
      if (productoId) refs.stockProducto.value = productoId;
    }
    if (refs.stockTipo) refs.stockTipo.value = tipo || "entrada";
    if (refs.stockCantidad) refs.stockCantidad.value = 1;
    if (refs.stockModalTitle) {
      refs.stockModalTitle.textContent = "Movimiento de inventario";
    }
    actualizarAyudaStock();
    UI.abrirModal("stockModal");
  }

  function actualizarAyudaStock() {
    if (!refs.stockAyuda || !refs.stockTipo) return;
    const producto = refs.stockProducto
      ? productoPorId(refs.stockProducto.value)
      : null;
    const tipo = refs.stockTipo.value;
    const stock = producto ? producto.stock : "—";
    if (tipo === "entrada") {
      refs.stockAyuda.textContent = `La cantidad se sumará al stock actual (${stock}).`;
    } else if (tipo === "merma") {
      refs.stockAyuda.textContent = `La cantidad se restará por pérdida o producto dañado (stock actual: ${stock}).`;
    } else {
      refs.stockAyuda.textContent = `La cantidad se restará como ajuste manual (stock actual: ${stock}).`;
    }
  }

  async function enviarStock(evento) {
    evento.preventDefault();
    if (refs.stockError) refs.stockError.textContent = "";
    textoBoton(refs.stockGuardar, true, "Guardando…");
    try {
      await API.ajustarStock(
        refs.stockProducto.value,
        refs.stockTipo.value,
        Number(refs.stockCantidad.value),
        refs.stockMotivo.value.trim()
      );
      UI.cerrarModal("stockModal");
      UI.toast("Inventario actualizado.", "ok");
      await cargarDatos();
    } catch (error) {
      if (refs.stockError) refs.stockError.textContent = UI.traducirError(error);
      UI.toast(UI.traducirError(error), "error");
    } finally {
      textoBoton(refs.stockGuardar, false);
    }
  }

  /* ----------------------------------------------------------
     Productos
     ---------------------------------------------------------- */
  function configurarProductos() {
    if (refs.btnNuevoProducto) {
      refs.btnNuevoProducto.addEventListener("click", () => abrirProductoModal(null));
    }
    if (refs.tablaProductos) {
      refs.tablaProductos.addEventListener("click", (evento) => {
        const editar = evento.target.closest("[data-editar-producto]");
        if (editar) {
          abrirProductoModal(editar.dataset.editarProducto);
          return;
        }
        const alternar = evento.target.closest("[data-toggle-producto]");
        if (alternar) {
          alternarProducto(alternar.dataset.toggleProducto, alternar.dataset.activo === "1");
        }
      });
    }
    if (refs.productoForm) {
      refs.productoForm.addEventListener("submit", guardarProducto);
    }
    if (refs.prodImagen) {
      refs.prodImagen.addEventListener("change", async () => {
        const archivo = refs.prodImagen.files && refs.prodImagen.files[0];
        if (!archivo) return;
        try {
          const blob = await UI.comprimirImagen(archivo);
          estado.imagenBlob = blob;
          estado.imagenQuitada = false;
          const url = URL.createObjectURL(blob);
          if (refs.prodPreview) {
            refs.prodPreview.innerHTML = `<img src="${url}" alt="Vista previa">`;
          }
        } catch (error) {
          UI.toast(UI.traducirError(error), "error");
        }
      });
    }
    if (refs.prodQuitarImagen) {
      refs.prodQuitarImagen.addEventListener("click", () => {
        estado.imagenBlob = null;
        estado.imagenActual = null;
        estado.imagenQuitada = true;
        if (refs.prodImagen) refs.prodImagen.value = "";
        if (refs.prodPreview) {
          refs.prodPreview.innerHTML = `<span>${UI.escapar(refs.prodEmoji.value || "🍦")}</span>`;
        }
      });
    }
    if (refs.prodEmoji) {
      refs.prodEmoji.addEventListener("input", () => {
        if (estado.imagenBlob || (estado.imagenActual && !estado.imagenQuitada)) return;
        if (refs.prodPreview) {
          refs.prodPreview.innerHTML = `<span>${UI.escapar(refs.prodEmoji.value || "🍦")}</span>`;
        }
      });
    }
  }

  function poblarCategorias() {
    if (!refs.prodCategoria) return;
    const categorias = [...CFG.CATEGORIAS];
    estado.productos.forEach((p) => {
      if (p.categoria && !categorias.includes(p.categoria)) categorias.push(p.categoria);
    });
    refs.prodCategoria.innerHTML = categorias
      .map((c) => `<option value="${UI.escapar(c)}">${UI.escapar(c)}</option>`)
      .join("");
  }

  function renderProductos() {
    if (!refs.tablaProductos) return;
    if (!estado.productos.length) {
      refs.tablaProductos.innerHTML = `<div class="empty-table">No hay productos. Crea el primero con “Nuevo producto”.</div>`;
      return;
    }

    refs.tablaProductos.innerHTML = `
      <table class="tabla">
        <thead>
          <tr>
            <th>Producto</th>
            <th>Categoría</th>
            <th class="num">Precio</th>
            <th class="num">Costo</th>
            <th class="num">Stock</th>
            <th>Estado</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          ${estado.productos
            .map(
              (p) => `
              <tr class="${p.activo ? "" : "row-inactive"}">
                <td>
                  <div class="cell-producto">
                    <span class="thumb">${
                      p.imagen_url
                        ? `<img src="${UI.escapar(p.imagen_url)}" alt="" onerror="this.style.display='none'">`
                        : UI.escapar(p.emoji || "🍦")
                    }</span>
                    <div class="cell-stack">
                      <span>${UI.escapar(p.nombre)}</span>
                      <small>${UI.escapar((p.descripcion || "").slice(0, 60))}</small>
                    </div>
                  </div>
                </td>
                <td>${UI.escapar(p.categoria)}</td>
                <td class="num">${UI.dinero(p.precio)}</td>
                <td class="num">${UI.dinero(p.costo)}</td>
                <td class="num">${p.stock}</td>
                <td>
                  <span class="badge ${p.activo ? "badge-entregado" : "badge-neutro"}">
                    ${p.activo ? "Visible" : "Oculto"}
                  </span>
                </td>
                <td class="actions-cell">
                  <button type="button" class="btn btn-tiny" data-editar-producto="${UI.escapar(p.id)}">Editar</button>
                  <button type="button" class="btn btn-tiny btn-ghost" data-toggle-producto="${UI.escapar(p.id)}" data-activo="${p.activo ? "1" : "0"}">
                    ${p.activo ? "Ocultar" : "Activar"}
                  </button>
                </td>
              </tr>`
            )
            .join("")}
        </tbody>
      </table>`;
  }

  function abrirProductoModal(id) {
    if (!refs.productoForm) return;
    refs.productoForm.reset();
    estado.editando = id || null;
    estado.imagenBlob = null;
    estado.imagenActual = null;
    estado.imagenQuitada = false;
    if (refs.prodError) refs.prodError.textContent = "";
    if (refs.prodImagen) refs.prodImagen.value = "";
    if (refs.prodId) refs.prodId.value = id || "";

    poblarCategorias();

    const producto = id ? productoPorId(id) : null;

    if (producto) {
      if (refs.productoModalTitle) refs.productoModalTitle.textContent = "Editar producto";
      if (refs.prodNombre) refs.prodNombre.value = producto.nombre;
      if (refs.prodCategoria) refs.prodCategoria.value = producto.categoria;
      if (refs.prodDescripcion) refs.prodDescripcion.value = producto.descripcion || "";
      if (refs.prodIngredientes) refs.prodIngredientes.value = producto.ingredientes || "";
      if (refs.prodPrecio) refs.prodPrecio.value = producto.precio;
      if (refs.prodCosto) refs.prodCosto.value = producto.costo;
      if (refs.prodStock) refs.prodStock.value = producto.stock;
      if (refs.prodStockMin) refs.prodStockMin.value = producto.stock_minimo;
      if (refs.prodEmoji) refs.prodEmoji.value = producto.emoji || "🍦";
      if (refs.prodActivo) refs.prodActivo.checked = producto.activo !== false;
      estado.imagenActual = producto.imagen_url || null;
      if (refs.prodImagenUrl) refs.prodImagenUrl.value = producto.imagen_url || "";
      if (refs.prodPreview) {
        refs.prodPreview.innerHTML = producto.imagen_url
          ? `<img src="${UI.escapar(producto.imagen_url)}" alt="">`
          : `<span>${UI.escapar(producto.emoji || "🍦")}</span>`;
      }
    } else {
      if (refs.productoModalTitle) refs.productoModalTitle.textContent = "Nuevo producto";
      if (refs.prodActivo) refs.prodActivo.checked = true;
      if (refs.prodStock) refs.prodStock.value = 0;
      if (refs.prodStockMin) refs.prodStockMin.value = 5;
      if (refs.prodEmoji) refs.prodEmoji.value = "🍦";
      if (refs.prodCategoria) refs.prodCategoria.value = CFG.CATEGORIAS[0];
      if (refs.prodImagenUrl) refs.prodImagenUrl.value = "";
      if (refs.prodPreview) refs.prodPreview.innerHTML = `<span>🍦</span>`;
    }

    UI.abrirModal("productoModal");
  }

  async function guardarProducto(evento) {
    evento.preventDefault();
    if (refs.prodError) refs.prodError.textContent = "";
    if (!refs.productoForm.reportValidity()) return;

    textoBoton(refs.prodGuardar, true, "Guardando…");
    try {
      let imagenUrl = estado.imagenQuitada ? null : estado.imagenActual;

      if (estado.imagenBlob) {
        const nombreArchivo =
          (refs.prodNombre.value.trim() || "producto") + ".jpg";
        imagenUrl = await API.subirImagen(estado.imagenBlob, nombreArchivo);
      }

      await API.guardarProducto({
        id: estado.editando,
        nombre: refs.prodNombre.value.trim(),
        categoria: refs.prodCategoria.value,
        descripcion: refs.prodDescripcion.value.trim(),
        ingredientes: refs.prodIngredientes.value.trim(),
        precio: Number(refs.prodPrecio.value),
        costo: Number(refs.prodCosto.value),
        stock: Number(refs.prodStock.value),
        stock_minimo: Number(refs.prodStockMin.value),
        emoji: refs.prodEmoji.value.trim() || "🍦",
        imagen_url: imagenUrl,
        activo: refs.prodActivo.checked
      });

      UI.cerrarModal("productoModal");
      UI.toast(
        estado.editando ? "Producto actualizado." : "Producto creado.",
        "ok"
      );
      await cargarDatos();
      poblarCategorias();
    } catch (error) {
      const mensaje = UI.traducirError(error);
      if (refs.prodError) refs.prodError.textContent = mensaje;
      UI.toast(mensaje, "error");
    } finally {
      textoBoton(refs.prodGuardar, false);
    }
  }

  async function alternarProducto(id, activo) {
    const producto = productoPorId(id);
    if (!producto) return;

    if (activo) {
      const confirmar = await UI.confirmar(
        `“${producto.nombre}” dejará de mostrarse en la tienda. Puedes volver a activarlo cuando quieras.`,
        { titulo: "Ocultar producto", aceptar: "Sí, ocultar", peligro: false }
      );
      if (!confirmar) return;
    }

    try {
      await API.guardarProducto({ ...producto, activo: !activo });
      UI.toast(activo ? "Producto oculto." : "Producto activado.", "ok");
      await cargarDatos();
    } catch (error) {
      UI.toast(UI.traducirError(error), "error");
    }
  }

  /* ----------------------------------------------------------
     Gastos
     ---------------------------------------------------------- */
  function configurarGastos() {
    if (refs.btnNuevoGasto) {
      refs.btnNuevoGasto.addEventListener("click", abrirGastoModal);
    }
    if (refs.gastoForm) {
      refs.gastoForm.addEventListener("submit", guardarGasto);
    }
    if (refs.tablaGastos) {
      refs.tablaGastos.addEventListener("click", (evento) => {
        const boton = evento.target.closest("[data-eliminar-gasto]");
        if (boton) eliminarGasto(boton.dataset.eliminarGasto);
      });
    }
  }

  function renderGastos() {
    if (!refs.tablaGastos) return;
    const ahora = new Date();
    const inicioMes = new Date(ahora.getFullYear(), ahora.getMonth(), 1);
    const delMes = estado.gastos.filter((g) => {
      const f = UI.aFecha(g.fecha);
      return f && f >= inicioMes;
    });
    const totalMes = delMes.reduce((total, g) => total + Number(g.monto || 0), 0);

    if (refs.gastosResumen) {
      refs.gastosResumen.innerHTML = `
        <div><span>Gastos de este mes</span><strong>${UI.dinero(totalMes)}</strong></div>
        <div><span>Registros</span><strong>${delMes.length}</strong></div>
        <div><span>Promedio</span><strong>${UI.dinero(delMes.length ? totalMes / delMes.length : 0)}</strong></div>
      `;
    }

    if (!estado.gastos.length) {
      refs.tablaGastos.innerHTML = `<div class="empty-table">Aún no registraste gastos.</div>`;
      return;
    }

    refs.tablaGastos.innerHTML = `
      <table class="tabla">
        <thead>
          <tr><th>Fecha</th><th>Descripción</th><th>Categoría</th><th class="num">Monto</th><th></th></tr>
        </thead>
        <tbody>
          ${estado.gastos
            .map(
              (g) => `
              <tr>
                <td>${UI.fechaCorta(g.fecha)}</td>
                <td>${UI.escapar(g.descripcion)}</td>
                <td><span class="badge badge-neutro">${UI.escapar(g.categoria)}</span></td>
                <td class="num">${UI.dinero(g.monto)}</td>
                <td class="actions-cell">
                  <button type="button" class="btn btn-tiny btn-ghost" data-eliminar-gasto="${UI.escapar(g.id)}">Eliminar</button>
                </td>
              </tr>`
            )
            .join("")}
        </tbody>
      </table>`;
  }

  function abrirGastoModal() {
    if (!refs.gastoForm) return;
    refs.gastoForm.reset();
    if (refs.gastoFecha) refs.gastoFecha.value = UI.fechaInput(new Date());
    if (refs.gastoError) refs.gastoError.textContent = "";
    UI.abrirModal("gastoModal");
  }

  async function guardarGasto(evento) {
    evento.preventDefault();
    if (refs.gastoError) refs.gastoError.textContent = "";
    textoBoton(refs.gastoGuardar, true, "Guardando…");
    try {
      await API.guardarGasto({
        descripcion: refs.gastoDescripcion.value.trim(),
        monto: Number(refs.gastoMonto.value),
        categoria: refs.gastoCategoria.value,
        fecha: refs.gastoFecha.value
      });
      UI.cerrarModal("gastoModal");
      UI.toast("Gasto registrado.", "ok");
      await cargarDatos();
    } catch (error) {
      if (refs.gastoError) refs.gastoError.textContent = UI.traducirError(error);
      UI.toast(UI.traducirError(error), "error");
    } finally {
      textoBoton(refs.gastoGuardar, false);
    }
  }

  async function eliminarGasto(id) {
    const gasto = estado.gastos.find((g) => String(g.id) === String(id));
    const confirmar = await UI.confirmar(
      gasto
        ? `Se eliminará “${gasto.descripcion}” por ${UI.dinero(gasto.monto)}.`
        : "Se eliminará este gasto.",
      { titulo: "Eliminar gasto", aceptar: "Sí, eliminar" }
    );
    if (!confirmar) return;

    try {
      await API.eliminarGasto(id);
      UI.toast("Gasto eliminado.", "ok");
      await cargarDatos();
    } catch (error) {
      UI.toast(UI.traducirError(error), "error");
    }
  }

  /* ----------------------------------------------------------
     Utilidades
     ---------------------------------------------------------- */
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
})();
