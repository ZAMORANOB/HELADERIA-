/* ============================================================
   CONFIGURACIÓN DEL NEGOCIO
   Edita este archivo antes de publicar tu tienda.
   ============================================================ */

window.HC_CONFIG = {
  /* --- Conexión a Supabase ---------------------------------
     1. Crea un proyecto en https://supabase.com
     2. Ve a Project Settings > API
     3. Copia "Project URL" y "anon public key" aquí.
     Mientras estos valores sigan siendo los de ejemplo, la web
     funciona en MODO DEMO (los datos se guardan en tu navegador). */
  SUPABASE_URL: "https://TU-PROYECTO.supabase.co",
  SUPABASE_ANON_KEY: "TU_ANON_KEY",

  /* --- Datos del negocio ----------------------------------- */
  NEGOCIO: {
    nombre: "Heladería Cremosa",
    eslogan: "Helado artesanal, hecho con cariño",
    telefono: "+591 700 00000",
    whatsapp: "59170000000",           // solo números, con código de país
    email: "hola@heladeriacremosa.com",
    direccion: "Av. Principal #123, Santa Cruz",
    horario: "Lun a dom · 12:00 a 22:00",
    instagram: "https://instagram.com/",
    facebook: "https://facebook.com/"
  },

  /* --- Moneda y delivery ----------------------------------- */
  MONEDA: "Bs",
  DELIVERY: 5,        // costo de envío en la moneda local (cámbialo también en supabase/schema.sql)

  /* --- Categorías del menú -------------------------------- */
  CATEGORIAS: ["Clásicos", "Copas", "Especiales", "Bebidas"]
};
