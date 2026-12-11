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
  SUPABASE_URL: "https://mukhwiqkdhrvmdyzndnz.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im11a2h3aXFrZGhydm1keXpuZG56Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk3NDA1ODMsImV4cCI6MjEwNTMxNjU4M30.CpW3F-50APOQaRKnnRLBZWsPFR4SZNEh0xpcjzBapYA",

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
