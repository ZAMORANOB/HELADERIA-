# 🍦 Heladería Cremosa

Tienda de helados completa, lista para vender: catálogo con fotos, carrito, registro de clientes al finalizar el pedido y un panel de administración con ventas, inventario y estadísticas de ganancias y pérdidas.

Ya está **conectada a Supabase** (PostgreSQL + Auth + Storage): los pedidos, el stock y las estadísticas se comparten entre todos los dispositivos. También incluye un modo demostración automático por si algún día quitas la configuración. El sitio se publica gratis con **GitHub Pages**.

🔗 **Tienda en vivo:** <https://zamoranob.github.io/HELADERIA-/>
🔐 **Panel de administración:** <https://zamoranob.github.io/HELADERIA-/admin.html>

---

## ✨ Qué incluye

### Tienda (pública)
- Catálogo por categorías con búsqueda visual, precio, descripción, ingredientes (“Lleva:”) y stock disponible.
- Fotos reales de los productos o emoji como respaldo.
- Carrito lateral con cantidades, subtotal, costo de delivery y recojo en tienda.
- El cliente puede mirar el menú sin cuenta; **solo se registra o inicia sesión al confirmar el pedido**.
- Checkout con nombre, teléfono, correo, dirección, método de pago y notas.
- Historial “Mis pedidos” con estado (pendiente, preparando, entregado, cancelado).
- Diseño mobile-first, menú hamburguesa, modales y avisos táctiles.
- Aviso automático de “modo demostración” cuando Supabase no está configurado.

### Panel de administración (`admin.html`)
- **Resumen:** ventas de hoy, ingresos del mes, costo de productos, ganancia bruta, gastos, mermas, ganancia neta, margen, valor del inventario, gráfico de los últimos 7 días, top de productos y últimos pedidos.
- **Registro de ventas:** búsqueda por código/cliente/correo, filtros por estado y fechas, detalle del pedido con ganancia estimada, cambio de estado y **exportación a CSV** (abre en Excel).
- **Inventario:** stock actual, alertas de stock bajo, entradas, mermas, ajustes e historial de movimientos.
- **Productos:** alta, edición, precio, costo, stock, stock mínimo, categoría, descripción, ingredientes, emoji, foto y visibilidad en la tienda.
- **Gastos:** registro y eliminación de gastos operativos para calcular la ganancia real.

---

## 🚀 Pruébalo ahora

La tienda publicada ya usa **Supabase**, así que cualquier pedido hecho desde un celular aparece en el panel desde la computadora.

| Acceso | Correo | Contraseña |
|---|---|---|
| Panel de administración | `admin@heladeriacremosa.com` | Entregada aparte por seguridad |
| Cliente | Se registra al confirmar su primer pedido | — |

> La contraseña del administrador se comparte fuera de este repositorio. Puedes cambiarla cuando quieras en **Supabase → Authentication → Users**.
>
> Los datos de demostración (productos, pedidos y usuarios de prueba) siguen disponibles si `js/config.js` vuelve a tener los valores de ejemplo.

> Para probar con un servidor local (recomendado):
>
> ```bash
> cd heladeria-cremosa
> python -m http.server 5500
> ```
>
> Luego abre `http://localhost:5500` y `http://localhost:5500/admin.html`.

---

## 🗄️ Base de datos recomendada: Supabase

GitHub Pages solo sirve archivos estáticos: no puede ejecutar un backend ni guardar datos por sí solo. Por eso la opción recomendada es **Supabase**, que entrega en un solo servicio:

- **PostgreSQL** (base de datos relacional real).
- **Auth** con correo y contraseña.
- **Storage** para las fotos de los productos.
- **RLS** (Row Level Security) para que cada cliente solo vea sus pedidos y solo el administrador modifique precios, stock y gastos.
- **Funciones RPC** para crear pedidos y mover inventario de forma segura y atómica.

Todo el esquema ya está escrito en `supabase/schema.sql`; no tienes que diseñar tablas.

### Tablas creadas
| Tabla | Para qué sirve |
|---|---|
| `profiles` | Nombre, correo, teléfono y rol (`cliente` / `admin`). |
| `productos` | Catálogo, precios, costos, stock, foto y visibilidad. |
| `pedidos` | Cabecera de cada venta: cliente, entrega, pago, total y estado. |
| `pedido_items` | Detalle de productos, cantidades y precios históricos. |
| `movimientos_inventario` | Entradas, ventas, mermas y ajustes. |
| `gastos` | Costos operativos para la ganancia neta. |

### Puesta en marcha paso a paso

1. **Crea el proyecto**
   - Entra a <https://supabase.com>, crea una cuenta y un proyecto nuevo.
   - Guarda la contraseña de la base de datos que te pida.

2. **Crea las tablas**
   - En el panel de Supabase abre **SQL Editor → New query**.
   - Copia y pega todo el contenido de `supabase/schema.sql` y pulsa **Run**.
   - (Opcional) Repite con `supabase/seed.sql` para cargar 12 productos de ejemplo.
   - Si usas el seed, los productos se crean con IDs aleatorios; la tienda los mostrará igual.

3. **Desactiva la confirmación de correo** (para que el cliente pueda comprar al instante)
   - Ve a **Authentication → Sign In / Providers → Email** y desactiva **Confirm email**.
   - Si la dejas activada, el cliente tendrá que confirmar el correo antes de entrar (la web ya muestra ese aviso).

4. **Configura la URL del sitio**
   - En **Authentication → URL Configuration**:
     - **Site URL:** la dirección final de tu web (por ejemplo `https://tuusuario.github.io/heladeria-cremosa/`).
     - **Redirect URLs:** agrega la misma dirección y `http://localhost:5500` si pruebas en local.

5. **Conecta la web**
   - En **Project Settings → API** copia **Project URL** y **anon public key**.
   - Abre `js/config.js` y reemplaza:
     ```js
     SUPABASE_URL: "https://TU-PROYECTO.supabase.co",
     SUPABASE_ANON_KEY: "TU_ANON_KEY",
     ```
   - Guarda. Al recargar, el aviso de modo demo desaparece y el panel mostrará “Supabase conectado”.

6. **Crea tu cuenta de administrador**
   - Abre la tienda y regístrate normalmente con el correo que será admin.
   - En **SQL Editor** ejecuta:
     ```sql
     update public.profiles
     set rol = 'admin'
     where email = 'tu-correo@ejemplo.com';
     ```
   - Cierra sesión y entra a `admin.html` con esa cuenta. Listo.

> 💡 También puedes crear el usuario desde **Authentication → Users → Add user**, pero el registro desde la tienda es más rápido porque el perfil se crea automáticamente.

---

## 🌐 Publicar en GitHub Pages

### Opción A: con GitHub Actions (recomendada)

El repositorio ya incluye `.github/workflows/pages.yml`.

1. Crea un repositorio en GitHub (público o privado con Pages habilitado).
2. Sube el proyecto:
   ```bash
   git init
   git add .
   git commit -m "Heladería Cremosa"
   git branch -M main
   git remote add origin https://github.com/TU-USUARIO/heladeria-cremosa.git
   git push -u origin main
   ```
3. En GitHub ve a **Settings → Pages → Build and deployment** y elige **GitHub Actions**.
4. Cada `push` a `main` publicará la web. La dirección será:
   `https://TU-USUARIO.github.io/heladeria-cremosa/`
5. Vuelve a Supabase y actualiza **Site URL** con esa dirección.

### Opción B: sin Actions

1. Sube el proyecto a GitHub.
2. **Settings → Pages → Deploy from a branch** → rama `main` → carpeta `/ (root)`.
3. Guarda y espera un minuto.

El archivo `.nojekyll` ya está incluido para que GitHub Pages sirva todos los archivos tal cual.

> ⚠️ Si al publicar el CSS o los scripts no cargan, revisa que las rutas sean relativas (`./css/styles.css`, `./js/config.js`). Ya lo son, así que funciona tanto en la raíz como en una subcarpeta de GitHub Pages.

---

## 📁 Estructura del proyecto

```
heladeria-cremosa/
├── index.html                 Tienda pública
├── admin.html                 Panel de administración
├── css/
│   └── styles.css             Estilos de tienda y panel
├── js/
│   ├── config.js              Datos del negocio, moneda y credenciales Supabase
│   ├── demo-data.js           Semilla del modo demostración
│   ├── api.js                 Capa de datos (Supabase o localStorage)
│   ├── ui.js                  Utilidades: formato, toasts, modales, imágenes
│   ├── store.js               Lógica de la tienda
│   └── admin.js               Lógica del panel
├── supabase/
│   ├── schema.sql             Tablas, RLS, funciones y bucket de fotos
│   └── seed.sql               Catálogo de ejemplo
├── .github/workflows/pages.yml  Publicación automática en GitHub Pages
├── .nojekyll                  Evita el procesamiento de Jekyll
├── .gitignore
└── README.md
```

---

## 🛠️ Personalización rápida

### Nombre, teléfono y redes
Edita `js/config.js` → `NEGOCIO`. La tienda actualiza automáticamente el encabezado, pie de página, enlaces de WhatsApp, Instagram y Facebook.

### Moneda y delivery
- `js/config.js`: `MONEDA` y `DELIVERY`.
- `supabase/schema.sql`: el valor fijo del delivery está en la función `crear_pedido` (`v_envio := ... then 5 ...`). Si cambias el precio, cambia los dos lugares y vuelve a ejecutar la función.

### Categorías
Edita `CATEGORIAS` en `js/config.js`. Las categorías nuevas creadas desde el panel también aparecen automáticamente.

### Fotos de productos
Desde **Productos → Editar → Subir foto**. La imagen se comprime a JPEG (máximo 900 px) en el navegador y se guarda en el bucket público `productos` de Supabase. En modo demo se guarda como Data URL en `localStorage` (usa fotos livianas).

### Colores y tipografía
Todo está en `css/styles.css`, dentro de `:root` (`--rosa`, `--menta`, `--chocolate`, `--crema`, etc.).

---

## 🔐 Seguridad y buenas prácticas

- La **anon key** de Supabase es pública por diseño; la protección real está en las políticas RLS del `schema.sql`.
- **Nunca** publiques la `service_role key` ni la contraseña de la base de datos en el repositorio.
- Solo las cuentas con `rol = 'admin'` pueden editar productos, stock, pedidos y gastos; los clientes solo ven lo suyo.
- Los precios y costos se leen de la base de datos al crear el pedido, no del navegador, así que no se pueden manipular desde el frontend.
- Si un pedido se cancela, la función `cambiar_estado_pedido` devuelve el stock automáticamente.
- Usa contraseñas fuertes para la cuenta administradora y no compartas el acceso.

---

## 🧪 Problemas frecuentes

| Síntoma | Causa y solución |
|---|---|
| Sale “Modo demostración” aunque configuré Supabase | Revisa que `SUPABASE_URL` termine en `.supabase.co` y que la anon key esté completa en `js/config.js`. Recarga con `Ctrl + F5`. |
| “Debes confirmar tu correo antes de ingresar” | Desactiva **Confirm email** en Supabase o confirma el correo del usuario. |
| “No tienes permisos para realizar esta acción” | El usuario no tiene `rol = 'admin'`. Ejecuta el `update` del README. |
| “Falta configurar la base de datos” | No se ejecutó `schema.sql` en el SQL Editor. |
| La cuenta admin entra pero ve la tienda | Verifica el rol en `profiles` y vuelve a iniciar sesión. |
| El CSV muestra caracteres raros en Excel | El archivo se exporta con BOM UTF-8 y separador `;`; ábrelo con “Datos → Desde texto” si tu Excel usa otro separador. |
| Los cambios no se ven en GitHub Pages | Espera la acción de Pages o fuerza la recarga; confirma que el workflow terminó en verde. |

---

## 🧭 Flujo de una venta

1. El cliente elige productos y cantidades (sin cuenta).
2. Pulsa **Finalizar pedido** → se le pide crear cuenta o ingresar.
3. Completa entrega, pago y dirección.
4. La función `crear_pedido` valida stock, toma precios reales, descuenta inventario, registra el movimiento y devuelve el total.
5. El pedido aparece en **Registro de ventas** del panel.
6. El administrador cambia el estado a *preparando* → *entregado* (o *cancelado*, que devuelve stock).
7. En **Resumen** se actualizan ventas, costos, gastos, mermas y ganancia neta.

---

## 📌 Pendientes opcionales

- Notificaciones por WhatsApp o correo al confirmar un pedido.
- Cupones de descuento.
- Múltiples sucursales.
- Pasarela de pago en línea (QR dinámico o tarjeta).

---

Hecho con 🍦 y mucho cariño. ¡Que vendas muchos helados!
