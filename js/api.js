/* ============================================================
   CAPA DE DATOS
   Usa Supabase si está configurado; si no, funciona en modo demo
   con localStorage para que puedas probar todo sin conexión.
   ============================================================ */

(function () {
  "use strict";

  const CFG = window.HC_CONFIG;
  const DEMO = window.HC_DEMO;
  const STORAGE_KEY = "cremosa_demo_v3";

  const configurado =
    typeof CFG.SUPABASE_URL === "string" &&
    /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(CFG.SUPABASE_URL.trim()) &&
    typeof CFG.SUPABASE_ANON_KEY === "string" &&
    CFG.SUPABASE_ANON_KEY.length > 40 &&
    !/TU_|AQUI/i.test(CFG.SUPABASE_ANON_KEY);

  let sb = null;
  if (configurado) {
    if (window.supabase && typeof window.supabase.createClient === "function") {
      sb = window.supabase.createClient(
        CFG.SUPABASE_URL.trim(),
        CFG.SUPABASE_ANON_KEY.trim()
      );
    } else {
      console.error("No se pudo cargar el SDK de Supabase (revisa tu conexión).");
    }
  }

  const modo = sb ? "supabase" : "demo";

  /* ----------------------------------------------------------
     Utilidades
     ---------------------------------------------------------- */
  function uid() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return "id-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
  }

  function clonar(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function ahora() {
    return new Date().toISOString();
  }

  function fechaHaceDias(dias, hora, minuto) {
    const d = new Date();
    d.setDate(d.getDate() - dias);
    d.setHours(hora, minuto || 0, 0, 0);
    return d;
  }

  function fechaLocalISO(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const dia = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${dia}`;
  }

  function limpiarNombreArchivo(nombre) {
    return String(nombre || "foto")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9._-]/g, "-")
      .slice(-60);
  }

  function blobADataURL(blob) {
    return new Promise((resolve, reject) => {
      const lector = new FileReader();
      lector.onload = () => resolve(lector.result);
      lector.onerror = () => reject(new Error("No se pudo leer la imagen"));
      lector.readAsDataURL(blob);
    });
  }

  /* ----------------------------------------------------------
     ESTADO DEMO (localStorage)
     ---------------------------------------------------------- */
  function crearEstadoDemo() {
    const productos = clonar(DEMO.productos);
    const usuarios = clonar(DEMO.usuarios);
    const pedidos = [];
    const movimientos = [];
    const gastos = [];
    let movId = 1;

    DEMO.ventas.forEach((venta, indice) => {
      const items = [];
      let subtotal = 0;

      venta.items.forEach(([productoId, cantidad], posicion) => {
        const prod = productos.find((p) => p.id === productoId);
        if (!prod) return;

        items.push({
          id: `item-${indice}-${posicion}`,
          producto_id: prod.id,
          nombre_producto: prod.nombre,
          precio_unitario: prod.precio,
          costo_unitario: prod.costo,
          cantidad
        });
        subtotal += prod.precio * cantidad;

        if (venta.estado !== "cancelado" && prod.stock >= cantidad) {
          prod.stock -= cantidad;
          movimientos.push({
            id: movId++,
            producto_id: prod.id,
            tipo: "venta",
            cantidad,
            motivo: `Pedido demo ${indice + 1}`,
            usuario_id: null,
            creado_en: fechaHaceDias(venta.diasAtras, 13, 20 + (indice % 30)).toISOString()
          });
        }
      });

      const envio = venta.entrega === "delivery" ? CFG.DELIVERY : 0;
      const fecha = fechaHaceDias(venta.diasAtras, 11 + (indice % 9), 15 + ((indice * 7) % 40));
      const esClienteDemo = indice === 0;

      pedidos.push({
        id: `ped-${String(indice + 1).padStart(3, "0")}`,
        cliente_id: esClienteDemo ? "demo-cliente" : `demo-c${indice}`,
        cliente_nombre: esClienteDemo ? "Cliente Demo" : venta.cliente,
        cliente_email: esClienteDemo
          ? "cliente@demo.com"
          : `${venta.cliente.toLowerCase().replace(/[^a-z]+/g, ".")}@demo.com`,
        cliente_telefono: "+591 7" + String(1000000 + indice * 12345).slice(0, 7),
        direccion: venta.direccion || null,
        metodo_entrega: venta.entrega,
        metodo_pago: venta.pago,
        estado: venta.estado,
        subtotal,
        costo_envio: envio,
        total: subtotal + envio,
        notas: null,
        creado_en: fecha.toISOString(),
        items
      });
    });

    DEMO.mermas.forEach((merma, indice) => {
      const prod = productos.find((p) => p.id === merma.producto_id);
      if (!prod) return;
      if (prod.stock >= merma.cantidad) prod.stock -= merma.cantidad;
      movimientos.push({
        id: movId++,
        producto_id: prod.id,
        tipo: "merma",
        cantidad: merma.cantidad,
        motivo: merma.motivo,
        usuario_id: "demo-admin",
        creado_en: fechaHaceDias(merma.diasAtras, 17, 30 + indice * 10).toISOString()
      });
    });

    DEMO.gastos.forEach((gasto) => {
      const fecha = fechaHaceDias(gasto.diasAtras, 10, 0);
      gastos.push({
        id: `gasto-${gastos.length + 1}`,
        descripcion: gasto.descripcion,
        categoria: gasto.categoria,
        monto: gasto.monto,
        fecha: fechaLocalISO(fecha),
        creado_en: fecha.toISOString()
      });
    });

    pedidos.sort((a, b) => new Date(b.creado_en) - new Date(a.creado_en));
    movimientos.sort((a, b) => new Date(b.creado_en) - new Date(a.creado_en));

    return {
      version: 3,
      usuarios,
      productos,
      pedidos,
      movimientos,
      gastos,
      sesion: null
    };
  }

  function cargarEstado() {
    try {
      const crudo = localStorage.getItem(STORAGE_KEY);
      if (crudo) {
        const estado = JSON.parse(crudo);
        if (estado && estado.version === 3) return estado;
      }
    } catch (error) {
      console.warn("No se pudo leer el estado demo:", error);
    }
    const nuevo = crearEstadoDemo();
    guardarEstado(nuevo);
    return nuevo;
  }

  function guardarEstado(estado) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(estado));
    } catch (error) {
      console.error(error);
      throw new Error(
        "No hay espacio en el navegador para guardar los datos. " +
        "Usa fotos más livianas o conecta Supabase."
      );
    }
  }

  function usuarioDemoActual(estado) {
    if (!estado.sesion) return null;
    return estado.usuarios.find((u) => u.id === estado.sesion) || null;
  }

  function publico(usuario) {
    if (!usuario) return null;
    const { password, ...resto } = usuario;
    return resto;
  }

  function normalizarPedido(pedido) {
    const items = pedido.pedido_items || pedido.items || [];
    const copia = { ...pedido, items };
    delete copia.pedido_items;
    return copia;
  }

  /* ----------------------------------------------------------
     AUTENTICACIÓN
     ---------------------------------------------------------- */
  async function registrar({ email, password, nombre, telefono }) {
    if (modo === "supabase") {
      const { data, error } = await sb.auth.signUp({
        email,
        password,
        options: { data: { nombre, telefono } }
      });
      if (error) throw error;
      return {
        user: data.user,
        needsConfirmation: !data.session
      };
    }

    const estado = cargarEstado();
    const existe = estado.usuarios.some(
      (u) => u.email.toLowerCase() === email.toLowerCase()
    );
    if (existe) {
      throw new Error("Ya existe una cuenta con ese correo. Inicia sesión.");
    }

    const usuario = {
      id: uid(),
      email,
      password,
      nombre,
      telefono: telefono || "",
      rol: "cliente",
      creado_en: ahora()
    };
    estado.usuarios.push(usuario);
    estado.sesion = usuario.id;
    guardarEstado(estado);

    return { user: { id: usuario.id, email: usuario.email }, needsConfirmation: false };
  }

  async function ingresar(email, password) {
    if (modo === "supabase") {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
      return { user: data.user };
    }

    const estado = cargarEstado();
    const usuario = estado.usuarios.find(
      (u) =>
        u.email.toLowerCase() === email.toLowerCase() &&
        u.password === password
    );
    if (!usuario) {
      throw new Error("Correo o contraseña incorrectos.");
    }
    estado.sesion = usuario.id;
    guardarEstado(estado);
    return { user: { id: usuario.id, email: usuario.email } };
  }

  async function cerrarSesion() {
    if (modo === "supabase") {
      const { error } = await sb.auth.signOut();
      if (error) throw error;
      return;
    }
    const estado = cargarEstado();
    estado.sesion = null;
    guardarEstado(estado);
  }

  async function getSession() {
    if (modo === "supabase") {
      const { data, error } = await sb.auth.getSession();
      if (error) throw error;
      return data.session;
    }
    const estado = cargarEstado();
    const usuario = usuarioDemoActual(estado);
    if (!usuario) return null;
    return { user: { id: usuario.id, email: usuario.email } };
  }

  async function getPerfil() {
    if (modo === "supabase") {
      const { data, error } = await sb.auth.getUser();
      if (error || !data.user) return null;
      const respuesta = await sb
        .from("profiles")
        .select("*")
        .eq("id", data.user.id)
        .maybeSingle();
      if (respuesta.error) throw respuesta.error;
      return (
        respuesta.data || {
          id: data.user.id,
          nombre: data.user.user_metadata?.nombre || "",
          email: data.user.email,
          telefono: data.user.user_metadata?.telefono || "",
          rol: "cliente"
        }
      );
    }

    const estado = cargarEstado();
    return publico(usuarioDemoActual(estado));
  }

  function onAuthChange(callback) {
    if (modo === "supabase") {
      const { data } = sb.auth.onAuthStateChange((_evento, sesion) => {
        callback(sesion);
      });
      return () => data.subscription.unsubscribe();
    }
    return () => {};
  }

  async function getUserId() {
    const sesion = await getSession();
    return sesion && sesion.user ? sesion.user.id : null;
  }

  /* ----------------------------------------------------------
     PRODUCTOS
     ---------------------------------------------------------- */
  async function getProductos({ soloActivos = true } = {}) {
    if (modo === "supabase") {
      let consulta = sb
        .from("productos")
        .select("*")
        .order("categoria", { ascending: true })
        .order("nombre", { ascending: true });
      if (soloActivos) consulta = consulta.eq("activo", true);
      const { data, error } = await consulta;
      if (error) throw error;
      return data || [];
    }

    const estado = cargarEstado();
    return estado.productos
      .filter((p) => !soloActivos || p.activo)
      .sort((a, b) =>
        a.categoria === b.categoria
          ? a.nombre.localeCompare(b.nombre)
          : a.categoria.localeCompare(b.categoria)
      );
  }

  async function guardarProducto(producto) {
    const campos = {
      nombre: String(producto.nombre || "").trim(),
      categoria: producto.categoria || "Clásicos",
      descripcion: producto.descripcion || null,
      ingredientes: producto.ingredientes || null,
      precio: Number(producto.precio) || 0,
      costo: Number(producto.costo) || 0,
      stock: Math.max(0, parseInt(producto.stock, 10) || 0),
      stock_minimo: Math.max(0, parseInt(producto.stock_minimo, 10) || 0),
      emoji: producto.emoji || "🍦",
      imagen_url: producto.imagen_url || null,
      activo: producto.activo !== false
    };

    if (!campos.nombre) throw new Error("El nombre del producto es obligatorio.");

    if (modo === "supabase") {
      if (producto.id) {
        const { data, error } = await sb
          .from("productos")
          .update(campos)
          .eq("id", producto.id)
          .select()
          .single();
        if (error) throw error;
        return data;
      }
      const { data, error } = await sb
        .from("productos")
        .insert(campos)
        .select()
        .single();
      if (error) throw error;
      return data;
    }

    const estado = cargarEstado();
    if (producto.id) {
      const indice = estado.productos.findIndex((p) => p.id === producto.id);
      if (indice === -1) throw new Error("Producto no encontrado.");
      estado.productos[indice] = { ...estado.productos[indice], ...campos };
      guardarEstado(estado);
      return estado.productos[indice];
    }

    const nuevo = { id: uid(), ...campos, creado_en: ahora() };
    estado.productos.push(nuevo);
    guardarEstado(estado);
    return nuevo;
  }

  async function cambiarActivoProducto(id, activo) {
    return guardarProducto({ ...(await obtenerProducto(id)), activo });
  }

  async function obtenerProducto(id) {
    const productos = await getProductos({ soloActivos: false });
    const producto = productos.find((p) => p.id === id);
    if (!producto) throw new Error("Producto no encontrado.");
    return producto;
  }

  async function subirImagen(blob, nombre) {
    if (modo === "supabase") {
      const ruta = `${Date.now()}-${limpiarNombreArchivo(nombre)}`;
      const { error } = await sb.storage
        .from("productos")
        .upload(ruta, blob, {
          cacheControl: "31536000",
          upsert: false,
          contentType: blob.type || "image/jpeg"
        });
      if (error) throw error;
      const { data } = sb.storage.from("productos").getPublicUrl(ruta);
      return data.publicUrl;
    }
    return blobADataURL(blob);
  }

  /* ----------------------------------------------------------
     PEDIDOS
     ---------------------------------------------------------- */
  async function crearPedido(items, datos) {
    if (!items || !items.length) throw new Error("El carrito está vacío.");

    if (modo === "supabase") {
      const { data, error } = await sb.rpc("crear_pedido", {
        p_items: items.map((item) => ({
          producto_id: item.producto_id,
          cantidad: item.cantidad
        })),
        p_cliente_nombre: datos.nombre,
        p_cliente_telefono: datos.telefono,
        p_cliente_email: datos.email,
        p_direccion: datos.direccion || null,
        p_metodo_entrega: datos.metodo_entrega,
        p_metodo_pago: datos.metodo_pago,
        p_notas: datos.notas || null
      });
      if (error) throw error;
      return data;
    }

    const estado = cargarEstado();
    const usuario = usuarioDemoActual(estado);
    if (!usuario) throw new Error("Debes iniciar sesión para completar el pedido.");

    const detalle = [];
    let subtotal = 0;

    // Primero validamos todo (para no descontar stock a medias)
    for (const item of items) {
      const producto = estado.productos.find((p) => p.id === item.producto_id);
      if (!producto || !producto.activo) {
        throw new Error("Un producto de tu carrito ya no está disponible.");
      }
      if (producto.stock < item.cantidad) {
        throw new Error(
          `Stock insuficiente de "${producto.nombre}" (quedan ${producto.stock}).`
        );
      }
      detalle.push({
        producto,
        cantidad: item.cantidad
      });
      subtotal += producto.precio * item.cantidad;
    }

    const envio = datos.metodo_entrega === "delivery" ? CFG.DELIVERY : 0;
    const id = "ped-" + String(Date.now()).slice(-8);
    const pedido = {
      id,
      cliente_id: usuario.id,
      cliente_nombre: datos.nombre,
      cliente_email: datos.email,
      cliente_telefono: datos.telefono,
      direccion: datos.direccion || null,
      metodo_entrega: datos.metodo_entrega,
      metodo_pago: datos.metodo_pago,
      estado: "pendiente",
      subtotal,
      costo_envio: envio,
      total: subtotal + envio,
      notas: datos.notas || null,
      creado_en: ahora(),
      items: []
    };

    detalle.forEach(({ producto, cantidad }, indice) => {
      producto.stock -= cantidad;
      pedido.items.push({
        id: `${id}-${indice}`,
        producto_id: producto.id,
        nombre_producto: producto.nombre,
        precio_unitario: producto.precio,
        costo_unitario: producto.costo,
        cantidad
      });
      estado.movimientos.unshift({
        id: "mov-" + Date.now() + "-" + indice,
        producto_id: producto.id,
        tipo: "venta",
        cantidad,
        motivo: `Pedido ${id}`,
        usuario_id: usuario.id,
        creado_en: ahora()
      });
    });

    estado.pedidos.unshift(pedido);
    guardarEstado(estado);

    return { pedido_id: id, subtotal, costo_envio: envio, total: pedido.total };
  }

  async function getPedidos({ soloMios = false } = {}) {
    if (modo === "supabase") {
      let consulta = sb
        .from("pedidos")
        .select("*, pedido_items(*)")
        .order("creado_en", { ascending: false })
        .limit(1000);
      if (soloMios) {
        const uidActual = await getUserId();
        if (!uidActual) return [];
        consulta = consulta.eq("cliente_id", uidActual);
      }
      const { data, error } = await consulta;
      if (error) throw error;
      return (data || []).map(normalizarPedido);
    }

    const estado = cargarEstado();
    const pedidos = soloMios
      ? estado.pedidos.filter((p) => p.cliente_id === estado.sesion)
      : estado.pedidos;
    return clonar(pedidos).sort(
      (a, b) => new Date(b.creado_en) - new Date(a.creado_en)
    );
  }

  async function cambiarEstadoPedido(id, nuevoEstado) {
    if (modo === "supabase") {
      const { error } = await sb.rpc("cambiar_estado_pedido", {
        p_pedido_id: id,
        p_estado: nuevoEstado
      });
      if (error) throw error;
      return;
    }

    const estado = cargarEstado();
    const usuario = usuarioDemoActual(estado);
    if (!usuario || usuario.rol !== "admin") {
      throw new Error("Solo un administrador puede cambiar el estado del pedido.");
    }

    const pedido = estado.pedidos.find((p) => p.id === id);
    if (!pedido) throw new Error("Pedido no encontrado.");
    if (pedido.estado === nuevoEstado) return;

    if (nuevoEstado === "cancelado" && pedido.estado !== "cancelado") {
      pedido.items.forEach((item) => {
        const producto = estado.productos.find((p) => p.id === item.producto_id);
        if (!producto) return;
        producto.stock += item.cantidad;
        estado.movimientos.unshift({
          id: "mov-" + Date.now() + Math.random().toString(36).slice(2, 6),
          producto_id: producto.id,
          tipo: "ajuste",
          cantidad: item.cantidad,
          motivo: `Cancelación de pedido ${id}`,
          usuario_id: usuario.id,
          creado_en: ahora()
        });
      });
    } else if (pedido.estado === "cancelado" && nuevoEstado !== "cancelado") {
      pedido.items.forEach((item) => {
        const producto = estado.productos.find((p) => p.id === item.producto_id);
        if (!producto) return;
        if (producto.stock < item.cantidad) {
          throw new Error("Stock insuficiente para reactivar este pedido.");
        }
        producto.stock -= item.cantidad;
        estado.movimientos.unshift({
          id: "mov-" + Date.now() + Math.random().toString(36).slice(2, 6),
          producto_id: producto.id,
          tipo: "venta",
          cantidad: item.cantidad,
          motivo: `Reactivación de pedido ${id}`,
          usuario_id: usuario.id,
          creado_en: ahora()
        });
      });
    }

    pedido.estado = nuevoEstado;
    guardarEstado(estado);
  }

  /* ----------------------------------------------------------
     INVENTARIO
     ---------------------------------------------------------- */
  async function getMovimientos() {
    if (modo === "supabase") {
      const { data, error } = await sb
        .from("movimientos_inventario")
        .select("*, productos(nombre, costo)")
        .order("creado_en", { ascending: false })
        .limit(300);
      if (error) throw error;
      return (data || []).map((m) => ({
        ...m,
        producto_nombre: m.productos ? m.productos.nombre : "Producto eliminado",
        costo_unitario: m.productos ? Number(m.productos.costo) : 0
      }));
    }

    const estado = cargarEstado();
    return clonar(estado.movimientos)
      .sort((a, b) => new Date(b.creado_en) - new Date(a.creado_en))
      .map((m) => {
        const producto = estado.productos.find((p) => p.id === m.producto_id);
        return {
          ...m,
          producto_nombre: producto ? producto.nombre : "Producto eliminado",
          costo_unitario: producto ? producto.costo : 0
        };
      });
  }

  async function ajustarStock(productoId, tipo, cantidad, motivo) {
    if (modo === "supabase") {
      const { error } = await sb.rpc("ajustar_stock", {
        p_producto_id: productoId,
        p_tipo: tipo,
        p_cantidad: Number(cantidad),
        p_motivo: motivo || null
      });
      if (error) throw error;
      return;
    }

    const estado = cargarEstado();
    const usuario = usuarioDemoActual(estado);
    if (!usuario || usuario.rol !== "admin") {
      throw new Error("Solo un administrador puede ajustar el inventario.");
    }
    const producto = estado.productos.find((p) => p.id === productoId);
    if (!producto) throw new Error("Producto no encontrado.");
    const cantidadNum = Number(cantidad);
    if (!cantidadNum || cantidadNum <= 0) {
      throw new Error("La cantidad debe ser mayor a 0.");
    }

    const nuevoStock =
      tipo === "entrada" ? producto.stock + cantidadNum : producto.stock - cantidadNum;
    if (nuevoStock < 0) {
      throw new Error(`El stock no puede quedar negativo (actual: ${producto.stock}).`);
    }

    producto.stock = nuevoStock;
    estado.movimientos.unshift({
      id: "mov-" + Date.now(),
      producto_id: productoId,
      tipo,
      cantidad: cantidadNum,
      motivo: motivo || null,
      usuario_id: usuario.id,
      creado_en: ahora()
    });
    guardarEstado(estado);
  }

  /* ----------------------------------------------------------
     GASTOS
     ---------------------------------------------------------- */
  async function getGastos() {
    if (modo === "supabase") {
      const { data, error } = await sb
        .from("gastos")
        .select("*")
        .order("fecha", { ascending: false })
        .order("id", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data || [];
    }
    const estado = cargarEstado();
    return clonar(estado.gastos).sort((a, b) =>
      a.fecha === b.fecha ? Number(b.id) - Number(a.id) : b.fecha.localeCompare(a.fecha)
    );
  }

  async function guardarGasto(gasto) {
    const campos = {
      descripcion: String(gasto.descripcion || "").trim(),
      categoria: gasto.categoria || "Insumos",
      monto: Number(gasto.monto) || 0,
      fecha: gasto.fecha || fechaLocalISO(new Date())
    };
    if (!campos.descripcion) throw new Error("Describe el gasto.");
    if (campos.monto <= 0) throw new Error("El monto debe ser mayor a 0.");

    if (modo === "supabase") {
      const { data, error } = await sb
        .from("gastos")
        .insert(campos)
        .select()
        .single();
      if (error) throw error;
      return data;
    }

    const estado = cargarEstado();
    const nuevo = { id: "gasto-" + Date.now(), ...campos, creado_en: ahora() };
    estado.gastos.unshift(nuevo);
    guardarEstado(estado);
    return nuevo;
  }

  async function eliminarGasto(id) {
    if (modo === "supabase") {
      const { error } = await sb.from("gastos").delete().eq("id", id);
      if (error) throw error;
      return;
    }
    const estado = cargarEstado();
    estado.gastos = estado.gastos.filter((g) => String(g.id) !== String(id));
    guardarEstado(estado);
  }

  /* ----------------------------------------------------------
     API PÚBLICA
     ---------------------------------------------------------- */
  window.HC_API = {
    modo,
    config: CFG,

    // autenticación
    registrar,
    ingresar,
    cerrarSesion,
    getSession,
    getPerfil,
    getUserId,
    onAuthChange,

    // catálogo / productos
    getProductos,
    obtenerProducto,
    guardarProducto,
    cambiarActivoProducto,
    subirImagen,

    // pedidos
    crearPedido,
    getPedidos,
    cambiarEstadoPedido,

    // inventario
    getMovimientos,
    ajustarStock,

    // gastos
    getGastos,
    guardarGasto,
    eliminarGasto
  };
})();
