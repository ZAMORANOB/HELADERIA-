-- ============================================================
--  HELADERÍA CREMOSA · Esquema de base de datos (PostgreSQL / Supabase)
--  Ejecuta este archivo completo en: Supabase > SQL Editor > New query
--  Después ejecuta seed.sql para cargar el catálogo de ejemplo.
-- ============================================================

-- ------------------------------------------------------------
-- 1. PERFILES DE USUARIO (rol cliente / admin)
-- ------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text not null default '',
  email text,
  telefono text,
  rol text not null default 'cliente' check (rol in ('cliente', 'admin')),
  creado_en timestamptz not null default now()
);

-- Crea el perfil automáticamente cuando alguien se registra.
-- Nota: si el proyecto de Supabase también aloja otras aplicaciones, este
-- trigger convive con ellas: usa un nombre propio y nunca bloquea un registro
-- de usuario aunque falle la creación del perfil.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, nombre, email, telefono)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'nombre', split_part(new.email, '@', 1)),
    new.email,
    new.raw_user_meta_data ->> 'telefono'
  )
  on conflict (id) do nothing;
  return new;
exception
  when others then
    return new;
end;
$$;

drop trigger if exists heladeria_on_auth_user_created on auth.users;
create trigger heladeria_on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------
-- 2. PRODUCTOS
-- ------------------------------------------------------------
create table if not exists public.productos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  descripcion text,
  ingredientes text,
  categoria text not null default 'Clásicos',
  precio numeric(10,2) not null check (precio >= 0),
  costo numeric(10,2) not null default 0 check (costo >= 0),
  stock integer not null default 0 check (stock >= 0),
  stock_minimo integer not null default 5 check (stock_minimo >= 0),
  imagen_url text,
  emoji text default '🍦',
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);

create index if not exists idx_productos_activo on public.productos (activo);

-- ------------------------------------------------------------
-- 3. PEDIDOS Y DETALLE
-- ------------------------------------------------------------
create table if not exists public.pedidos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid references auth.users(id) on delete set null,
  cliente_nombre text not null,
  cliente_email text,
  cliente_telefono text,
  direccion text,
  metodo_entrega text not null default 'delivery'
    check (metodo_entrega in ('delivery', 'pickup')),
  metodo_pago text not null default 'efectivo'
    check (metodo_pago in ('efectivo', 'qr', 'tarjeta')),
  estado text not null default 'pendiente'
    check (estado in ('pendiente', 'preparando', 'entregado', 'cancelado')),
  subtotal numeric(10,2) not null default 0,
  costo_envio numeric(10,2) not null default 0,
  total numeric(10,2) not null default 0,
  notas text,
  creado_en timestamptz not null default now()
);

create index if not exists idx_pedidos_cliente on public.pedidos (cliente_id);
create index if not exists idx_pedidos_fecha on public.pedidos (creado_en desc);

create table if not exists public.pedido_items (
  id bigserial primary key,
  pedido_id uuid not null references public.pedidos(id) on delete cascade,
  producto_id uuid references public.productos(id) on delete set null,
  nombre_producto text not null,
  precio_unitario numeric(10,2) not null,
  costo_unitario numeric(10,2) not null default 0,
  cantidad integer not null check (cantidad > 0)
);

create index if not exists idx_items_pedido on public.pedido_items (pedido_id);

-- ------------------------------------------------------------
-- 4. MOVIMIENTOS DE INVENTARIO (entradas, ventas, mermas, ajustes)
-- ------------------------------------------------------------
create table if not exists public.movimientos_inventario (
  id bigserial primary key,
  producto_id uuid references public.productos(id) on delete cascade,
  tipo text not null check (tipo in ('entrada', 'venta', 'merma', 'ajuste')),
  cantidad integer not null check (cantidad > 0),
  motivo text,
  usuario_id uuid references auth.users(id) on delete set null,
  creado_en timestamptz not null default now()
);

create index if not exists idx_movimientos_fecha on public.movimientos_inventario (creado_en desc);

-- ------------------------------------------------------------
-- 5. GASTOS OPERATIVOS
-- ------------------------------------------------------------
create table if not exists public.gastos (
  id bigserial primary key,
  descripcion text not null,
  categoria text not null default 'Insumos',
  monto numeric(10,2) not null check (monto >= 0),
  fecha date not null default current_date,
  creado_en timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 6. FUNCIÓN AUXILIAR: ¿el usuario es administrador?
-- ------------------------------------------------------------
create or replace function public.es_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and rol = 'admin'
  );
$$;

-- ------------------------------------------------------------
-- 7. CREAR PEDIDO (valida stock, precios reales y descuenta inventario)
--    El cliente solo envía producto_id + cantidad; los precios
--    y costos se toman de la base de datos (no se pueden manipular).
-- ------------------------------------------------------------
create or replace function public.crear_pedido(
  p_items jsonb,
  p_cliente_nombre text,
  p_cliente_telefono text,
  p_cliente_email text,
  p_direccion text,
  p_metodo_entrega text,
  p_metodo_pago text,
  p_notas text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_item record;
  v_prod record;
  v_subtotal numeric(10,2) := 0;
  v_envio numeric(10,2) := 0;
  v_pedido_id uuid;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión para completar el pedido';
  end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'El carrito está vacío';
  end if;
  if p_metodo_entrega not in ('delivery', 'pickup') then
    raise exception 'Método de entrega inválido';
  end if;
  if p_metodo_pago not in ('efectivo', 'qr', 'tarjeta') then
    raise exception 'Método de pago inválido';
  end if;

  -- Costo de envío fijo para delivery (cámbialo aquí y en js/config.js)
  v_envio := case when p_metodo_entrega = 'delivery' then 5 else 0 end;

  insert into public.pedidos (
    cliente_id, cliente_nombre, cliente_email, cliente_telefono,
    direccion, metodo_entrega, metodo_pago, notas, subtotal, costo_envio, total
  ) values (
    v_uid,
    coalesce(nullif(trim(p_cliente_nombre), ''), 'Cliente'),
    p_cliente_email,
    p_cliente_telefono,
    p_direccion,
    p_metodo_entrega,
    p_metodo_pago,
    p_notas,
    0, v_envio, 0
  )
  returning id into v_pedido_id;

  for v_item in
    select * from jsonb_to_recordset(p_items) as x(producto_id uuid, cantidad integer)
  loop
    if v_item.cantidad is null or v_item.cantidad <= 0 then
      raise exception 'Cantidad inválida en el carrito';
    end if;

    select * into v_prod
    from public.productos
    where id = v_item.producto_id and activo = true
    for update;

    if not found then
      raise exception 'Un producto de tu carrito ya no está disponible';
    end if;
    if v_prod.stock < v_item.cantidad then
      raise exception 'Stock insuficiente de "%" (quedan %)', v_prod.nombre, v_prod.stock;
    end if;

    insert into public.pedido_items (
      pedido_id, producto_id, nombre_producto, precio_unitario, costo_unitario, cantidad
    ) values (
      v_pedido_id, v_prod.id, v_prod.nombre, v_prod.precio, v_prod.costo, v_item.cantidad
    );

    update public.productos
    set stock = stock - v_item.cantidad
    where id = v_prod.id;

    insert into public.movimientos_inventario (producto_id, tipo, cantidad, motivo, usuario_id)
    values (v_prod.id, 'venta', v_item.cantidad, 'Pedido ' || v_pedido_id, v_uid);

    v_subtotal := v_subtotal + (v_prod.precio * v_item.cantidad);
  end loop;

  update public.pedidos
  set subtotal = v_subtotal,
      total = v_subtotal + v_envio
  where id = v_pedido_id;

  return jsonb_build_object(
    'pedido_id', v_pedido_id,
    'subtotal', v_subtotal,
    'costo_envio', v_envio,
    'total', v_subtotal + v_envio
  );
end;
$$;

-- ------------------------------------------------------------
-- 8. CAMBIAR ESTADO DE UN PEDIDO (devuelve stock si se cancela)
-- ------------------------------------------------------------
create or replace function public.cambiar_estado_pedido(p_pedido_id uuid, p_estado text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pedido public.pedidos%rowtype;
  v_item record;
  v_prod public.productos%rowtype;
begin
  if not public.es_admin() then
    raise exception 'Solo un administrador puede cambiar el estado';
  end if;
  if p_estado not in ('pendiente', 'preparando', 'entregado', 'cancelado') then
    raise exception 'Estado inválido';
  end if;

  select * into v_pedido from public.pedidos where id = p_pedido_id for update;
  if not found then
    raise exception 'Pedido no encontrado';
  end if;
  if v_pedido.estado = p_estado then
    return;
  end if;

  if p_estado = 'cancelado' and v_pedido.estado <> 'cancelado' then
    -- Devolver stock
    for v_item in select * from public.pedido_items where pedido_id = p_pedido_id loop
      if v_item.producto_id is not null then
        update public.productos
        set stock = stock + v_item.cantidad
        where id = v_item.producto_id;

        insert into public.movimientos_inventario (producto_id, tipo, cantidad, motivo, usuario_id)
        values (v_item.producto_id, 'ajuste', v_item.cantidad,
                'Cancelación de pedido ' || p_pedido_id, auth.uid());
      end if;
    end loop;
  elsif v_pedido.estado = 'cancelado' and p_estado <> 'cancelado' then
    -- Reactivar: volver a descontar stock
    for v_item in select * from public.pedido_items where pedido_id = p_pedido_id loop
      if v_item.producto_id is not null then
        select * into v_prod from public.productos where id = v_item.producto_id for update;
        if found then
          if v_prod.stock < v_item.cantidad then
            raise exception 'Stock insuficiente para reactivar el pedido';
          end if;
          update public.productos
          set stock = stock - v_item.cantidad
          where id = v_item.producto_id;

          insert into public.movimientos_inventario (producto_id, tipo, cantidad, motivo, usuario_id)
          values (v_item.producto_id, 'venta', v_item.cantidad,
                  'Reactivación de pedido ' || p_pedido_id, auth.uid());
        end if;
      end if;
    end loop;
  end if;

  update public.pedidos set estado = p_estado where id = p_pedido_id;
end;
$$;

-- ------------------------------------------------------------
-- 9. AJUSTAR INVENTARIO (entrada / merma / salida)
-- ------------------------------------------------------------
create or replace function public.ajustar_stock(
  p_producto_id uuid,
  p_tipo text,
  p_cantidad integer,
  p_motivo text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prod public.productos%rowtype;
  v_nuevo integer;
begin
  if not public.es_admin() then
    raise exception 'Solo un administrador puede ajustar el inventario';
  end if;
  if p_tipo not in ('entrada', 'merma', 'ajuste') then
    raise exception 'Tipo de movimiento inválido';
  end if;
  if p_cantidad is null or p_cantidad <= 0 then
    raise exception 'La cantidad debe ser mayor a 0';
  end if;

  select * into v_prod from public.productos where id = p_producto_id for update;
  if not found then
    raise exception 'Producto no encontrado';
  end if;

  if p_tipo = 'entrada' then
    v_nuevo := v_prod.stock + p_cantidad;
  else
    v_nuevo := v_prod.stock - p_cantidad;
  end if;

  if v_nuevo < 0 then
    raise exception 'El stock no puede quedar negativo (stock actual: %)', v_prod.stock;
  end if;

  update public.productos set stock = v_nuevo where id = p_producto_id;

  insert into public.movimientos_inventario (producto_id, tipo, cantidad, motivo, usuario_id)
  values (p_producto_id, p_tipo, p_cantidad, p_motivo, auth.uid());
end;
$$;

-- ------------------------------------------------------------
-- 10. SEGURIDAD A NIVEL DE FILA (RLS)
-- ------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.productos enable row level security;
alter table public.pedidos enable row level security;
alter table public.pedido_items enable row level security;
alter table public.movimientos_inventario enable row level security;
alter table public.gastos enable row level security;

-- Perfiles
drop policy if exists "perfiles_ver_propio_o_admin" on public.profiles;
create policy "perfiles_ver_propio_o_admin"
  on public.profiles for select
  using (id = auth.uid() or public.es_admin());

drop policy if exists "perfiles_admin_edita" on public.profiles;
create policy "perfiles_admin_edita"
  on public.profiles for update
  using (public.es_admin())
  with check (public.es_admin());

-- Productos: todos ven los activos, el admin ve y edita todo
drop policy if exists "productos_lectura" on public.productos;
create policy "productos_lectura"
  on public.productos for select
  using (activo = true or public.es_admin());

drop policy if exists "productos_admin" on public.productos;
create policy "productos_admin"
  on public.productos for all
  using (public.es_admin())
  with check (public.es_admin());

-- Pedidos: el cliente ve los suyos, el admin ve todos
drop policy if exists "pedidos_lectura" on public.pedidos;
create policy "pedidos_lectura"
  on public.pedidos for select
  using (cliente_id = auth.uid() or public.es_admin());

drop policy if exists "pedidos_admin_actualiza" on public.pedidos;
create policy "pedidos_admin_actualiza"
  on public.pedidos for update
  using (public.es_admin())
  with check (public.es_admin());

-- Detalle de pedidos
drop policy if exists "items_lectura" on public.pedido_items;
create policy "items_lectura"
  on public.pedido_items for select
  using (
    exists (
      select 1 from public.pedidos p
      where p.id = pedido_id
        and (p.cliente_id = auth.uid() or public.es_admin())
    )
  );

-- Movimientos de inventario: solo admin
drop policy if exists "movimientos_admin" on public.movimientos_inventario;
create policy "movimientos_admin"
  on public.movimientos_inventario for all
  using (public.es_admin())
  with check (public.es_admin());

-- Gastos: solo admin
drop policy if exists "gastos_admin" on public.gastos;
create policy "gastos_admin"
  on public.gastos for all
  using (public.es_admin())
  with check (public.es_admin());

-- ------------------------------------------------------------
-- 11. STORAGE: bucket público para fotos de productos
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('productos', 'productos', true)
on conflict (id) do nothing;

drop policy if exists "productos_fotos_lectura" on storage.objects;
create policy "productos_fotos_lectura"
  on storage.objects for select
  using (bucket_id = 'productos');

drop policy if exists "productos_fotos_admin_insert" on storage.objects;
create policy "productos_fotos_admin_insert"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'productos' and public.es_admin());

drop policy if exists "productos_fotos_admin_update" on storage.objects;
create policy "productos_fotos_admin_update"
  on storage.objects for update to authenticated
  using (bucket_id = 'productos' and public.es_admin());

drop policy if exists "productos_fotos_admin_delete" on storage.objects;
create policy "productos_fotos_admin_delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'productos' and public.es_admin());

-- ------------------------------------------------------------
-- 12. PERMISOS DE EJECUCIÓN DE FUNCIONES
-- ------------------------------------------------------------
grant execute on function public.crear_pedido(jsonb, text, text, text, text, text, text, text) to authenticated;
grant execute on function public.cambiar_estado_pedido(uuid, text) to authenticated;
grant execute on function public.ajustar_stock(uuid, text, integer, text) to authenticated;

-- Listo. Ahora ejecuta seed.sql y crea tu usuario administrador (ver README).
