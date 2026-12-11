/* ============================================================
   DATOS DE DEMOSTRACIÓN
   Se usan solo cuando Supabase no está configurado.
   Se guardan en localStorage de este navegador.
   ============================================================ */

window.HC_DEMO = {
  usuarios: [
    {
      id: "demo-admin",
      email: "admin@cremosa.demo",
      password: "admin123",
      nombre: "Administrador",
      telefono: "+591 700 00000",
      rol: "admin"
    },
    {
      id: "demo-cliente",
      email: "cliente@demo.com",
      password: "cliente123",
      nombre: "Cliente Demo",
      telefono: "+591 711 11111",
      rol: "cliente"
    }
  ],

  productos: [
    {
      id: "p01", nombre: "Cono Vainilla", categoria: "Clásicos",
      descripcion: "Nuestra receta más pedida: cremosa, suave y con un aroma inconfundible.",
      ingredientes: "Leche entera, crema, vainilla de Madagascar, azúcar y cono artesanal.",
      precio: 12, costo: 4.5, stock: 40, stock_minimo: 8, emoji: "🍦", imagen_url: null, activo: true
    },
    {
      id: "p02", nombre: "Cono Chocolate", categoria: "Clásicos",
      descripcion: "Chocolate belga derretido en una base extra cremosa. Para los amantes del cacao.",
      ingredientes: "Leche, crema, cacao belga 70%, azúcar y cono artesanal.",
      precio: 12, costo: 4.8, stock: 36, stock_minimo: 8, emoji: "🍫", imagen_url: null, activo: true
    },
    {
      id: "p03", nombre: "Copa Fresa & Crema", categoria: "Copas",
      descripcion: "Fresas frescas de temporada con crema batida y nuestro helado de vainilla.",
      ingredientes: "Fresas frescas, leche, crema, azúcar, vainilla y sirope de fresa.",
      precio: 18, costo: 7, stock: 25, stock_minimo: 6, emoji: "🍓", imagen_url: null, activo: true
    },
    {
      id: "p04", nombre: "Copa Dulce de Leche", categoria: "Copas",
      descripcion: "Dulce de leche artesanal, nueces tostadas y una lluvia de chocolate.",
      ingredientes: "Leche, crema, dulce de leche, nueces, cacao y azúcar.",
      precio: 18, costo: 7.2, stock: 22, stock_minimo: 6, emoji: "🍮", imagen_url: null, activo: true
    },
    {
      id: "p05", nombre: "Limón & Menta", categoria: "Clásicos",
      descripcion: "Refrescante, cítrico y ligero. El favorito de los días calurosos.",
      ingredientes: "Leche, crema, jugo de limón, hojas de menta fresca y azúcar.",
      precio: 14, costo: 5, stock: 18, stock_minimo: 6, emoji: "🍋", imagen_url: null, activo: true
    },
    {
      id: "p06", nombre: "Brownie Explosión", categoria: "Especiales",
      descripcion: "Helado de chocolate con trozos de brownie, salsa caliente y chispas.",
      ingredientes: "Leche, crema, cacao, brownie de chocolate, chispas y salsa de chocolate.",
      precio: 24, costo: 10, stock: 15, stock_minimo: 4, emoji: "🧁", imagen_url: null, activo: true
    },
    {
      id: "p07", nombre: "Banana Split", categoria: "Especiales",
      descripcion: "Plátano, tres bolas de helado, crema, cereza y salsa de chocolate.",
      ingredientes: "Plátano, helado de vainilla, fresa y chocolate, crema, cereza y salsa.",
      precio: 26, costo: 11, stock: 12, stock_minimo: 4, emoji: "🍌", imagen_url: null, activo: true
    },
    {
      id: "p08", nombre: "Malteada de Oreo", categoria: "Bebidas",
      descripcion: "Batido espeso de vainilla con galletas Oreo y crema batida.",
      ingredientes: "Leche, helado de vainilla, galletas Oreo, crema batida y azúcar.",
      precio: 20, costo: 8, stock: 20, stock_minimo: 5, emoji: "🥤", imagen_url: null, activo: true
    },
    {
      id: "p09", nombre: "Affogato", categoria: "Bebidas",
      descripcion: "Una bola de vainilla ahogada en espresso caliente. Contraste perfecto.",
      ingredientes: "Helado de vainilla, espresso doble y cacao espolvoreado.",
      precio: 22, costo: 8.5, stock: 10, stock_minimo: 4, emoji: "☕", imagen_url: null, activo: true
    },
    {
      id: "p10", nombre: "Paleta Maracuyá", categoria: "Clásicos",
      descripcion: "Paleta de agua 100% fruta, ácida y refrescante. Sin lácteos.",
      ingredientes: "Pulpa de maracuyá, agua, azúcar y cáscara de limón.",
      precio: 8, costo: 3, stock: 50, stock_minimo: 10, emoji: "🍧", imagen_url: null, activo: true
    },
    {
      id: "p11", nombre: "Torta Helada (porción)", categoria: "Copas",
      descripcion: "Capas de bizcocho, helado de vainilla y fresa, cubierta de crema.",
      ingredientes: "Bizcocho, leche, crema, fresas, vainilla y azúcar.",
      precio: 19, costo: 7.5, stock: 10, stock_minimo: 4, emoji: "🍰", imagen_url: null, activo: true
    },
    {
      id: "p12", nombre: "Arcoíris Infantil", categoria: "Especiales",
      descripcion: "Tres bolas de colores, chispas y galleta. El favorito de los más pequeños.",
      ingredientes: "Leche, crema, colorantes naturales, chispas y galleta.",
      precio: 16, costo: 6, stock: 20, stock_minimo: 5, emoji: "🌈", imagen_url: null, activo: true
    }
  ],

  /* Ventas de ejemplo para que el panel de administración tenga datos */
  ventas: [
    { diasAtras: 0, cliente: "Lucía Fernández", items: [["p01", 2], ["p08", 1]], estado: "pendiente", entrega: "delivery", pago: "qr", direccion: "Barrio Lindo, calle 4 #12" },
    { diasAtras: 0, cliente: "Mateo Rojas", items: [["p06", 1], ["p10", 2]], estado: "preparando", entrega: "delivery", pago: "efectivo", direccion: "Av. Cañoto #250" },
    { diasAtras: 1, cliente: "Valentina Paz", items: [["p03", 2]], estado: "entregado", entrega: "delivery", pago: "efectivo", direccion: "Equipetrol, calle 7 #45" },
    { diasAtras: 1, cliente: "Diego Suárez", items: [["p01", 1], ["p02", 1]], estado: "entregado", entrega: "pickup", pago: "tarjeta", direccion: "" },
    { diasAtras: 2, cliente: "Camila Ortiz", items: [["p07", 1]], estado: "entregado", entrega: "delivery", pago: "qr", direccion: "Zona Norte, radial 12" },
    { diasAtras: 3, cliente: "Andrés Molina", items: [["p04", 1], ["p09", 1]], estado: "entregado", entrega: "pickup", pago: "efectivo", direccion: "" },
    { diasAtras: 4, cliente: "Lucía Fernández", items: [["p12", 2]], estado: "entregado", entrega: "delivery", pago: "efectivo", direccion: "Barrio Lindo, calle 4 #12" },
    { diasAtras: 5, cliente: "Mateo Rojas", items: [["p02", 3]], estado: "entregado", entrega: "pickup", pago: "tarjeta", direccion: "" },
    { diasAtras: 6, cliente: "Valentina Paz", items: [["p11", 2], ["p03", 1]], estado: "entregado", entrega: "delivery", pago: "qr", direccion: "Equipetrol, calle 7 #45" },
    { diasAtras: 8, cliente: "Diego Suárez", items: [["p05", 2]], estado: "entregado", entrega: "delivery", pago: "efectivo", direccion: "Av. Santos Dumont #310" },
    { diasAtras: 9, cliente: "Camila Ortiz", items: [["p08", 2]], estado: "cancelado", entrega: "delivery", pago: "tarjeta", direccion: "Zona Norte, radial 12" },
    { diasAtras: 10, cliente: "Andrés Molina", items: [["p06", 2]], estado: "entregado", entrega: "delivery", pago: "efectivo", direccion: "Plan 3000, calle 8" }
  ],

  mermas: [
    { producto_id: "p03", cantidad: 2, motivo: "Producto vencido", diasAtras: 3 },
    { producto_id: "p04", cantidad: 1, motivo: "Copa dañada en el traslado", diasAtras: 6 }
  ],

  gastos: [
    { descripcion: "Compra de leche, crema y azúcar", categoria: "Insumos", monto: 320, diasAtras: 2 },
    { descripcion: "Electricidad del local", categoria: "Servicios", monto: 180, diasAtras: 5 },
    { descripcion: "Publicidad en redes sociales", categoria: "Marketing", monto: 120, diasAtras: 9 }
  ]
};
