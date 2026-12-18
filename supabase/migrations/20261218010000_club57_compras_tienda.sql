-- =====================================================================
-- Club 57 · Compras en tienda (SICAR)
-- =====================================================================
-- Las ventas de mostrador se registran en SICAR. Cada semana el
-- administrador u Operaciones suben dos reportes de SICAR del mismo
-- periodo (Reporte de Ventas + Ventas por cliente); la app los lee,
-- cruza y cuadra (lib/club57/tienda) y aquí se asignan los puntos.
--
--   club57_sicar_cargas    cada carga semanal o del catálogo mensual
--   club57_sicar_clientes  catálogo de clientes de SICAR (carga mensual)
--   club57_sicar_vinculos  clave de SICAR -> cuenta de Club 57
--   club57_sicar_ventas    una fila por documento de SICAR (folio único)
--   club57_sicar_tickets   tickets que registra el propio miembro
--
-- Puntos: tipo nuevo 'compra_tienda' en club57_points_ledger, ligado a la
-- venta (sicar_venta_id). Las reversiones (venta cancelada, devolución,
-- carga deshecha, anulación del admin) usan 'cancelacion_compra' con
-- anula_a, igual que las correcciones de compras en tienda.
--
-- Todo lo que asigna o revierte puntos vive en funciones security
-- definer: una sola transacción por operación. Las tablas solo se leen
-- desde la app (RLS); nunca se escriben directo.
--
-- Se puede correr más de una vez.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) Tablas
-- ---------------------------------------------------------------------
create table if not exists public.club57_sicar_cargas (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('semanal', 'catalogo')),
  periodo_inicio date,
  periodo_fin date,
  es_recarga boolean not null default false,
  estado text not null default 'confirmada' check (estado in ('confirmada', 'deshecha')),
  -- Huella (sha-256) de cada archivo: los originales no se guardan.
  huella_ventas text,
  huella_clientes text,
  resumen jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  deshecha_por uuid references auth.users (id) on delete set null,
  deshecha_at timestamptz,
  check (
    (tipo = 'catalogo' and periodo_inicio is null and periodo_fin is null)
    or (tipo = 'semanal' and periodo_inicio is not null and periodo_fin is not null and periodo_fin >= periodo_inicio)
  )
);

create index if not exists club57_sicar_cargas_periodo_idx
  on public.club57_sicar_cargas (periodo_inicio, periodo_fin) where tipo = 'semanal';

create table if not exists public.club57_sicar_clientes (
  clave text primary key check (btrim(clave) <> ''),
  nombre text not null,
  nombre_norm text not null,
  telefono text,
  telefono_2 text,
  correo text,
  rfc text,
  razon_social text,
  carga_id uuid references public.club57_sicar_cargas (id) on delete set null,
  updated_at timestamptz not null default now()
);

create index if not exists club57_sicar_clientes_nombre_norm_idx on public.club57_sicar_clientes (nombre_norm);

create table if not exists public.club57_sicar_vinculos (
  clave text primary key check (btrim(clave) <> ''),
  member_id uuid not null references public.club57_members (id) on delete cascade,
  vinculado_por uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists club57_sicar_vinculos_member_idx on public.club57_sicar_vinculos (member_id);

create table if not exists public.club57_sicar_ventas (
  id uuid primary key default gen_random_uuid(),
  tipo_doc text not null check (tipo_doc in ('venta', 'devolucion')),
  serie text not null default '',
  folio bigint not null check (folio > 0),
  fecha timestamptz not null,
  estado text not null check (estado in ('vigente', 'por_pagar', 'cancelada', 'otro')),
  -- Nombre del cliente tal como viene en SICAR y su clave (del reporte
  -- Ventas por cliente). No se guardan cajero, vendedor ni formas de pago.
  nombre text not null,
  clave text,
  -- Venta: monto de la venta. Devolución: monto devuelto (positivo).
  total numeric(12, 2) not null check (total >= 0),
  -- Devolución: folio de la venta original («VENTA 8872» -> 8872).
  doc_origen_folio bigint,
  carga_id uuid not null references public.club57_sicar_cargas (id) on delete cascade,
  resultado text not null check (resultado in ('asignada', 'sin_cuenta', 'excluida', 'cancelada', 'revertida')),
  motivo_exclusion text check (
    motivo_exclusion is null
    or motivo_exclusion in ('publico_general', 'cuenta_interna', 'sin_clave', 'no_vigente', 'devolucion')
  ),
  member_id uuid references public.club57_members (id) on delete set null,
  puntos integer,
  origen_asignacion text check (origen_asignacion is null or origen_asignacion in ('carga', 'retroactivo', 'ticket')),
  asignada_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tipo_doc, serie, folio)
);

create index if not exists club57_sicar_ventas_clave_idx on public.club57_sicar_ventas (clave) where clave is not null;
create index if not exists club57_sicar_ventas_carga_idx on public.club57_sicar_ventas (carga_id);
create index if not exists club57_sicar_ventas_member_idx on public.club57_sicar_ventas (member_id) where member_id is not null;
create index if not exists club57_sicar_ventas_folio_idx on public.club57_sicar_ventas (folio);
create index if not exists club57_sicar_ventas_fecha_idx on public.club57_sicar_ventas (fecha);

-- Movimiento de puntos ligado a la venta de SICAR.
alter table public.club57_points_ledger
  add column if not exists sicar_venta_id uuid references public.club57_sicar_ventas (id) on delete set null;

create index if not exists club57_points_ledger_sicar_venta_idx
  on public.club57_points_ledger (sicar_venta_id) where sicar_venta_id is not null;

-- Movimiento vigente de la venta (el último que no está anulado).
alter table public.club57_sicar_ventas
  add column if not exists ledger_id uuid references public.club57_points_ledger (id) on delete set null;

create table if not exists public.club57_sicar_tickets (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.club57_members (id) on delete cascade,
  folio bigint not null check (folio > 0),
  fecha date not null,
  total numeric(12, 2) not null check (total > 0),
  estado text not null default 'en_revision' check (estado in ('en_revision', 'aprobado', 'rechazado')),
  motivo text,
  venta_id uuid references public.club57_sicar_ventas (id) on delete set null,
  puntos integer,
  resuelto_por uuid references auth.users (id) on delete set null,
  resuelto_at timestamptz,
  created_at timestamptz not null default now()
);

-- Un folio solo puede estar en revisión o aprobado en una cuenta a la vez.
create unique index if not exists club57_sicar_tickets_folio_activo_key
  on public.club57_sicar_tickets (folio) where estado in ('en_revision', 'aprobado');
create index if not exists club57_sicar_tickets_member_idx on public.club57_sicar_tickets (member_id, created_at desc);
create index if not exists club57_sicar_tickets_estado_idx on public.club57_sicar_tickets (estado, created_at desc);

-- ---------------------------------------------------------------------
-- 2) Tipo de movimiento nuevo
-- ---------------------------------------------------------------------
alter table public.club57_points_ledger
  drop constraint if exists club57_points_ledger_tipo_check;
alter table public.club57_points_ledger
  add constraint club57_points_ledger_tipo_check check (
    tipo in (
      'compra_online', 'compra_manual', 'referido_bono', 'reversion_cancelacion', 'canje',
      'cancelacion_compra', 'cortesia', 'anulacion_cortesia', 'compra_tienda'
    )
  );

-- La primera compra en tienda (SICAR) también activa el bono de referido.
create or replace function public.grant_club57_referral_bonus(p_member_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_referred_by uuid;
  v_ya_tiene_bono boolean;
  v_num_compras integer;
  v_puntos_referidor integer;
  v_puntos_referido integer;
begin
  select referred_by into v_referred_by from public.club57_members where id = p_member_id;
  if v_referred_by is null then
    return;
  end if;

  select exists (
    select 1 from public.club57_points_ledger
    where member_id = p_member_id and tipo = 'referido_bono'
  ) into v_ya_tiene_bono;
  if v_ya_tiene_bono then
    return;
  end if;

  select count(*) into v_num_compras
  from public.club57_points_ledger
  where member_id = p_member_id and tipo in ('compra_online', 'compra_manual', 'compra_tienda');
  if v_num_compras <> 1 then
    return;
  end if;

  select puntos_referidor, puntos_referido into v_puntos_referidor, v_puntos_referido
  from public.club57_config
  limit 1;

  insert into public.club57_points_ledger (member_id, cantidad, tipo, estado, referencia)
  values (v_referred_by, v_puntos_referidor, 'referido_bono', 'disponible', 'Bono por referir — primera compra de tu referido');

  insert into public.club57_points_ledger (member_id, cantidad, tipo, estado, referencia)
  values (p_member_id, v_puntos_referido, 'referido_bono', 'disponible', 'Bono de bienvenida por referido');
end;
$$;

-- ---------------------------------------------------------------------
-- 3) Origen del alta «sucursal» (registro desde el QR de la tienda)
-- ---------------------------------------------------------------------
alter table public.club57_members
  drop constraint if exists club57_members_origen_alta_check;
alter table public.club57_members
  add constraint club57_members_origen_alta_check
  check (origen_alta in ('vendedor', 'autoregistro', 'backfill', 'sucursal'));

-- Mismo trigger de 20260929010000, solo cambia origen_alta: el registro
-- que llega desde el QR de la sucursal trae origen_alta = 'sucursal' en
-- los metadatos. Cualquier otro valor se ignora (queda 'autoregistro').
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_referral_code text;
  v_referred_by_code text;
  v_referred_by_id uuid;
  v_origen text;
begin
  insert into public.profiles (id, full_name, referral_code)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    public.generate_referral_code()
  )
  returning referral_code into v_referral_code;

  v_referred_by_code := nullif(trim(new.raw_user_meta_data ->> 'referred_by_code'), '');
  if v_referred_by_code is not null then
    select id into v_referred_by_id
    from public.club57_members
    where upper(referral_code) = upper(v_referred_by_code);

    if v_referred_by_id = new.id then
      v_referred_by_id := null;
    end if;
  end if;

  v_origen := case when new.raw_user_meta_data ->> 'origen_alta' = 'sucursal' then 'sucursal' else 'autoregistro' end;

  insert into public.club57_members (id, full_name, email, phone, referral_code, referred_by, origen_alta)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), new.email),
    new.email,
    null,
    v_referral_code,
    v_referred_by_id,
    v_origen
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 4) Acceso (solo lectura desde la app)
-- ---------------------------------------------------------------------
alter table public.club57_sicar_cargas enable row level security;
alter table public.club57_sicar_clientes enable row level security;
alter table public.club57_sicar_vinculos enable row level security;
alter table public.club57_sicar_ventas enable row level security;
alter table public.club57_sicar_tickets enable row level security;

drop policy if exists "Admin y operaciones leen las cargas de SICAR" on public.club57_sicar_cargas;
create policy "Admin y operaciones leen las cargas de SICAR"
  on public.club57_sicar_cargas for select using (public.is_admin());

-- El vendedor busca en el catálogo para vincular al dar de alta.
drop policy if exists "El personal lee el catálogo de SICAR" on public.club57_sicar_clientes;
create policy "El personal lee el catálogo de SICAR"
  on public.club57_sicar_clientes for select using (public.is_admin() or public.is_vendedor());

drop policy if exists "El personal lee los vínculos de SICAR" on public.club57_sicar_vinculos;
create policy "El personal lee los vínculos de SICAR"
  on public.club57_sicar_vinculos for select using (
    public.is_admin()
    or (
      public.is_vendedor()
      and exists (
        select 1 from public.club57_members m
        where m.id = member_id and m.creado_por_vendedor_id = auth.uid()
      )
    )
  );

drop policy if exists "Admin y operaciones leen las ventas de SICAR" on public.club57_sicar_ventas;
create policy "Admin y operaciones leen las ventas de SICAR"
  on public.club57_sicar_ventas for select using (public.is_admin());

drop policy if exists "Cada miembro ve sus tickets y el admin todos" on public.club57_sicar_tickets;
create policy "Cada miembro ve sus tickets y el admin todos"
  on public.club57_sicar_tickets for select using (member_id = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------------
-- 5) Funciones internas (no se exponen a la app)
-- ---------------------------------------------------------------------
create or replace function public.club57_sicar_fecha_local(p timestamptz)
returns date
language sql
immutable
as $$
  select (p at time zone 'America/Mexico_City')::date;
$$;

-- Asigna los puntos de una venta a un miembro. Devuelve los puntos (0 si
-- el total no alcanza para un punto: la venta queda asignada sin
-- movimiento). Si ya estaba asignada no hace nada.
create or replace function public.club57_sicar_asignar_venta(p_venta_id uuid, p_member_id uuid, p_origen text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_venta public.club57_sicar_ventas;
  v_mpp numeric;
  v_dias integer;
  v_puntos integer;
  v_ledger_id uuid;
begin
  select * into v_venta from public.club57_sicar_ventas where id = p_venta_id for update;
  if not found or v_venta.resultado = 'asignada' then
    return 0;
  end if;

  select monto_por_punto, dias_espera_pendiente into v_mpp, v_dias from public.club57_config limit 1;
  v_puntos := floor(v_venta.total / v_mpp);

  if v_puntos > 0 then
    insert into public.club57_points_ledger (
      member_id, cantidad, tipo, estado, fecha_disponible, referencia, monto, sicar_venta_id
    )
    values (
      p_member_id,
      v_puntos,
      'compra_tienda',
      'pendiente',
      public.today_in_queretaro() + v_dias,
      'Folio ' || v_venta.folio || ' · ' || to_char(public.club57_sicar_fecha_local(v_venta.fecha), 'DD/MM/YYYY'),
      v_venta.total,
      v_venta.id
    )
    returning id into v_ledger_id;
    perform public.grant_club57_referral_bonus(p_member_id);
  end if;

  update public.club57_sicar_ventas
  set member_id = p_member_id,
      ledger_id = v_ledger_id,
      puntos = v_puntos,
      resultado = 'asignada',
      motivo_exclusion = null,
      origen_asignacion = p_origen,
      asignada_at = now(),
      updated_at = now()
  where id = p_venta_id;

  -- Si la venta ya tiene una devolución cargada (por ejemplo, se asigna
  -- por retroactivo o por ticket después), se descuenta de una vez.
  if v_ledger_id is not null and exists (
    select 1 from public.club57_sicar_ventas
    where tipo_doc = 'devolucion' and doc_origen_folio = v_venta.folio and estado in ('vigente', 'por_pagar')
  ) then
    v_puntos := v_puntos - public.club57_sicar_aplicar_devolucion(v_venta.folio);
  end if;

  return v_puntos;
end;
$$;

-- Anula un movimiento de compra en tienda: mismos puntos en negativo, en
-- el mismo estado y fecha que el original (si seguía pendiente, los dos
-- se liberan juntos y el saldo disponible no se mueve). Devuelve los
-- puntos anulados (0 si ya estaba anulado).
create or replace function public.club57_sicar_anular_movimiento(p_ledger_id uuid, p_referencia text, p_nota text default null)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mov public.club57_points_ledger;
begin
  select * into v_mov from public.club57_points_ledger where id = p_ledger_id for update;
  if not found or exists (select 1 from public.club57_points_ledger where anula_a = p_ledger_id) then
    return 0;
  end if;

  insert into public.club57_points_ledger (
    member_id, cantidad, tipo, estado, fecha_disponible, referencia, monto, anula_a, sicar_venta_id, motivo, motivo_nota
  )
  values (
    v_mov.member_id,
    -v_mov.cantidad,
    'cancelacion_compra',
    v_mov.estado,
    v_mov.fecha_disponible,
    p_referencia,
    v_mov.monto,
    v_mov.id,
    v_mov.sicar_venta_id,
    case when p_nota is null then null else 'otro' end,
    p_nota
  );
  return v_mov.cantidad;
end;
$$;

-- Aplica una devolución de SICAR a la venta original: recalcula los
-- puntos con lo que queda de la venta (nunca más de los que ya tenía).
-- Devuelve los puntos descontados.
create or replace function public.club57_sicar_aplicar_devolucion(p_folio_venta bigint)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_venta public.club57_sicar_ventas;
  v_mov public.club57_points_ledger;
  v_devuelto numeric;
  v_mpp numeric;
  v_nuevos integer;
  v_nuevo_id uuid;
begin
  select * into v_venta
  from public.club57_sicar_ventas
  where tipo_doc = 'venta' and folio = p_folio_venta
  order by created_at
  limit 1
  for update;
  if not found or v_venta.ledger_id is null then
    return 0;
  end if;

  select * into v_mov from public.club57_points_ledger where id = v_venta.ledger_id;
  select coalesce(sum(total), 0) into v_devuelto
  from public.club57_sicar_ventas
  where tipo_doc = 'devolucion' and doc_origen_folio = p_folio_venta;

  select monto_por_punto into v_mpp from public.club57_config limit 1;
  v_nuevos := least(v_mov.cantidad, floor(greatest(v_venta.total - v_devuelto, 0) / v_mpp)::integer);
  if v_nuevos >= v_mov.cantidad then
    return 0;
  end if;

  perform public.club57_sicar_anular_movimiento(
    v_mov.id,
    case when v_nuevos > 0 then 'Devolución en tienda · Folio ' || v_venta.folio else 'Compra en tienda devuelta · Folio ' || v_venta.folio end
  );

  if v_nuevos > 0 then
    insert into public.club57_points_ledger (
      member_id, cantidad, tipo, estado, fecha_disponible, referencia, monto, corrige_a, sicar_venta_id
    )
    values (
      v_mov.member_id,
      v_nuevos,
      'compra_tienda',
      v_mov.estado,
      v_mov.fecha_disponible,
      v_mov.referencia,
      greatest(round(v_venta.total - v_devuelto, 2), 0.01),
      v_mov.id,
      v_venta.id
    )
    returning id into v_nuevo_id;
  end if;

  update public.club57_sicar_ventas
  set ledger_id = v_nuevo_id, puntos = v_nuevos, updated_at = now()
  where id = v_venta.id;

  return v_mov.cantidad - v_nuevos;
end;
$$;

-- Intenta resolver un ticket en revisión contra las ventas cargadas.
-- p_forzar (admin): omite la comparación de fecha y total y permite
-- ventas a nombre de un cliente. Devuelve el estado final.
create or replace function public.club57_sicar_resolver_ticket(p_ticket_id uuid, p_forzar boolean default false)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ticket public.club57_sicar_tickets;
  v_venta public.club57_sicar_ventas;
  v_coincidencias integer;
  v_cubierta boolean;
  v_motivo text;
  v_puntos integer;
begin
  select * into v_ticket from public.club57_sicar_tickets where id = p_ticket_id for update;
  if not found or v_ticket.estado <> 'en_revision' then
    return coalesce(v_ticket.estado, 'rechazado');
  end if;

  select count(*) into v_coincidencias
  from public.club57_sicar_ventas
  where tipo_doc = 'venta' and folio = v_ticket.folio;

  if v_coincidencias = 0 then
    select exists (
      select 1 from public.club57_sicar_cargas
      where tipo = 'semanal' and estado = 'confirmada'
        and v_ticket.fecha between periodo_inicio and periodo_fin
    ) into v_cubierta;
    if not v_cubierta then
      return 'en_revision';
    end if;
    v_motivo := 'No encontramos una venta con ese folio. Revisa el folio y la fecha de tu ticket.';
  elsif v_coincidencias > 1 then
    -- Mismo folio en dos series: lo revisa una persona.
    return 'en_revision';
  else
    select * into v_venta
    from public.club57_sicar_ventas
    where tipo_doc = 'venta' and folio = v_ticket.folio
    for update;

    if not p_forzar and public.club57_sicar_fecha_local(v_venta.fecha) <> v_ticket.fecha then
      v_motivo := 'La fecha no coincide con la de la venta. Revisa la fecha de tu ticket.';
    elsif not p_forzar and v_venta.total <> v_ticket.total then
      v_motivo := 'El total no coincide con el de la venta. Escríbelo tal como aparece en tu ticket.';
    elsif v_venta.estado not in ('vigente', 'por_pagar') then
      v_motivo := 'Esa venta fue cancelada en tienda.';
    elsif v_venta.resultado = 'asignada' then
      v_motivo := 'Esa compra ya sumó puntos.';
    elsif not p_forzar and coalesce(v_venta.motivo_exclusion, '') <> 'publico_general' then
      v_motivo := 'Esta compra está a nombre de un cliente: pide en tienda que vinculen tu cuenta.';
    end if;
  end if;

  if v_motivo is not null then
    update public.club57_sicar_tickets
    set estado = 'rechazado',
        motivo = v_motivo,
        venta_id = v_venta.id,
        resuelto_por = case when p_forzar then auth.uid() else null end,
        resuelto_at = now()
    where id = p_ticket_id;
    return 'rechazado';
  end if;

  v_puntos := public.club57_sicar_asignar_venta(v_venta.id, v_ticket.member_id, 'ticket');
  update public.club57_sicar_tickets
  set estado = 'aprobado',
      motivo = null,
      venta_id = v_venta.id,
      puntos = v_puntos,
      resuelto_por = case when p_forzar then auth.uid() else null end,
      resuelto_at = now()
  where id = p_ticket_id;
  return 'aprobado';
end;
$$;

revoke execute on function public.club57_sicar_asignar_venta(uuid, uuid, text) from public, anon, authenticated;
revoke execute on function public.club57_sicar_anular_movimiento(uuid, text, text) from public, anon, authenticated;
revoke execute on function public.club57_sicar_aplicar_devolucion(bigint) from public, anon, authenticated;
revoke execute on function public.club57_sicar_resolver_ticket(uuid, boolean) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 6) Carga del catálogo de clientes (mensual)
-- ---------------------------------------------------------------------
-- p_clientes: [{clave, nombre, nombre_norm, telefono, telefono_2, correo,
-- rfc, razon_social}]. Actualiza por clave; los clientes que ya no vienen
-- en el archivo se conservan (pueden tener vínculos y ventas).
create or replace function public.club57_sicar_cargar_catalogo(p_huella text, p_clientes jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_carga_id uuid;
  v_total integer;
  v_nuevos integer;
begin
  if not public.is_admin() then
    raise exception 'No autorizado.';
  end if;
  if p_clientes is null or jsonb_typeof(p_clientes) <> 'array' or jsonb_array_length(p_clientes) = 0 then
    raise exception 'El archivo no trae clientes.';
  end if;

  insert into public.club57_sicar_cargas (tipo, huella_clientes, created_by)
  values ('catalogo', p_huella, auth.uid())
  returning id into v_carga_id;

  with entrada as (
    select distinct on (btrim(c ->> 'clave'))
      btrim(c ->> 'clave') as clave,
      btrim(c ->> 'nombre') as nombre,
      coalesce(nullif(btrim(c ->> 'nombre_norm'), ''), lower(btrim(c ->> 'nombre'))) as nombre_norm,
      nullif(btrim(c ->> 'telefono'), '') as telefono,
      nullif(btrim(c ->> 'telefono_2'), '') as telefono_2,
      nullif(lower(btrim(c ->> 'correo')), '') as correo,
      nullif(upper(btrim(c ->> 'rfc')), '') as rfc,
      nullif(btrim(c ->> 'razon_social'), '') as razon_social
    from jsonb_array_elements(p_clientes) c
    where nullif(btrim(c ->> 'clave'), '') is not null and nullif(btrim(c ->> 'nombre'), '') is not null
  )
  select count(*), count(*) filter (where not exists (select 1 from public.club57_sicar_clientes x where x.clave = entrada.clave))
  into v_total, v_nuevos
  from entrada;

  insert into public.club57_sicar_clientes (clave, nombre, nombre_norm, telefono, telefono_2, correo, rfc, razon_social, carga_id, updated_at)
  select distinct on (btrim(c ->> 'clave'))
    btrim(c ->> 'clave'),
    btrim(c ->> 'nombre'),
    coalesce(nullif(btrim(c ->> 'nombre_norm'), ''), lower(btrim(c ->> 'nombre'))),
    nullif(btrim(c ->> 'telefono'), ''),
    nullif(btrim(c ->> 'telefono_2'), ''),
    nullif(lower(btrim(c ->> 'correo')), ''),
    nullif(upper(btrim(c ->> 'rfc')), ''),
    nullif(btrim(c ->> 'razon_social'), ''),
    v_carga_id,
    now()
  from jsonb_array_elements(p_clientes) c
  where nullif(btrim(c ->> 'clave'), '') is not null and nullif(btrim(c ->> 'nombre'), '') is not null
  on conflict (clave) do update
  set nombre = excluded.nombre,
      nombre_norm = excluded.nombre_norm,
      telefono = excluded.telefono,
      telefono_2 = excluded.telefono_2,
      correo = excluded.correo,
      rfc = excluded.rfc,
      razon_social = excluded.razon_social,
      carga_id = excluded.carga_id,
      updated_at = now();

  update public.club57_sicar_cargas
  set resumen = jsonb_build_object('clientes', v_total, 'nuevos', v_nuevos, 'actualizados', v_total - v_nuevos)
  where id = v_carga_id;

  return jsonb_build_object('carga_id', v_carga_id, 'clientes', v_total, 'nuevos', v_nuevos, 'actualizados', v_total - v_nuevos);
end;
$$;

-- ---------------------------------------------------------------------
-- 7) Confirmar una carga semanal
-- ---------------------------------------------------------------------
-- p_carga: {periodo_inicio, periodo_fin, huella_ventas, huella_clientes,
-- resumen}. p_ventas: un elemento por documento ya leído, limpiado y
-- cruzado por la app: {tipo_doc, serie, folio, fecha, estado, nombre,
-- clave, total, doc_origen_folio, motivo_exclusion}.
--
-- Folio nuevo: se guarda; si es una venta vigente con clave vinculada se
-- asignan sus puntos. Folio ya cargado: solo cuenta si ahora viene
-- cancelado (se revierten sus puntos); lo demás no se toca. Devolución
-- nueva: descuenta los puntos de la venta original.
create or replace function public.club57_sicar_confirmar_carga(p_carga jsonb, p_ventas jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inicio date := (p_carga ->> 'periodo_inicio')::date;
  v_fin date := (p_carga ->> 'periodo_fin')::date;
  v_carga_id uuid;
  v_es_recarga boolean := false;
  v_choque record;
  v_item jsonb;
  v_existente public.club57_sicar_ventas;
  v_venta_id uuid;
  v_tipo text;
  v_estado text;
  v_clave text;
  v_motivo text;
  v_member uuid;
  v_puntos integer;
  v_fecha timestamptz;
  v_nuevas integer := 0;
  v_asignadas integer := 0;
  v_puntos_total integer := 0;
  v_canceladas integer := 0;
  v_puntos_revertidos integer := 0;
  v_ticket record;
  v_tickets jsonb := '[]'::jsonb;
  v_estado_ticket text;
  v_acum jsonb := '{}'::jsonb;
  v_miembros jsonb;
begin
  if not public.is_admin() then
    raise exception 'No autorizado.';
  end if;
  if v_inicio is null or v_fin is null or v_fin < v_inicio then
    raise exception 'Periodo inválido.';
  end if;
  if v_fin - v_inicio > 30 then
    raise exception 'El periodo no puede ser mayor a 31 días.';
  end if;
  if v_fin > public.today_in_queretaro() then
    raise exception 'El periodo no puede terminar después de hoy.';
  end if;
  if p_ventas is null or jsonb_typeof(p_ventas) <> 'array' or jsonb_array_length(p_ventas) = 0 then
    raise exception 'El reporte no trae ventas.';
  end if;

  -- Una carga a la vez.
  perform pg_advisory_xact_lock(hashtext('club57_sicar_carga'));

  -- Encimes: solo se permite recargar exactamente la misma semana.
  for v_choque in
    select periodo_inicio, periodo_fin
    from public.club57_sicar_cargas
    where tipo = 'semanal' and estado = 'confirmada'
      and periodo_inicio <= v_fin and periodo_fin >= v_inicio
  loop
    if v_choque.periodo_inicio = v_inicio and v_choque.periodo_fin = v_fin then
      v_es_recarga := true;
    else
      raise exception 'El periodo se encima con la carga del % al %. Elige exactamente esa semana para recargarla o un periodo que no se encime.',
        to_char(v_choque.periodo_inicio, 'DD/MM/YYYY'), to_char(v_choque.periodo_fin, 'DD/MM/YYYY')
        using errcode = 'F57SE';
    end if;
  end loop;

  insert into public.club57_sicar_cargas (tipo, periodo_inicio, periodo_fin, es_recarga, huella_ventas, huella_clientes, resumen, created_by)
  values (
    'semanal', v_inicio, v_fin, v_es_recarga,
    p_carga ->> 'huella_ventas', p_carga ->> 'huella_clientes',
    coalesce(p_carga -> 'resumen', '{}'::jsonb), auth.uid()
  )
  returning id into v_carga_id;

  -- Ventas primero y devoluciones al final (necesitan su venta original).
  for v_item in
    select e from jsonb_array_elements(p_ventas) e
    order by case when e ->> 'tipo_doc' = 'devolucion' then 1 else 0 end, (e ->> 'fecha')
  loop
    v_tipo := v_item ->> 'tipo_doc';
    v_estado := v_item ->> 'estado';
    v_fecha := (v_item ->> 'fecha')::timestamptz;
    v_clave := nullif(btrim(coalesce(v_item ->> 'clave', '')), '');
    v_motivo := nullif(v_item ->> 'motivo_exclusion', '');

    if v_tipo not in ('venta', 'devolucion') then
      raise exception 'Tipo de documento inválido: %', v_tipo;
    end if;
    if public.club57_sicar_fecha_local(v_fecha) not between v_inicio and v_fin then
      raise exception 'El folio % (%) está fuera del periodo elegido.', v_item ->> 'folio', to_char(public.club57_sicar_fecha_local(v_fecha), 'DD/MM/YYYY')
        using errcode = 'F57FR';
    end if;

    select * into v_existente
    from public.club57_sicar_ventas
    where tipo_doc = v_tipo and serie = coalesce(v_item ->> 'serie', '') and folio = (v_item ->> 'folio')::bigint
    for update;

    if found then
      -- Folio ya cargado: solo importa si ahora viene cancelado.
      if v_tipo = 'venta' and v_estado = 'cancelada' and v_existente.estado <> 'cancelada' then
        if v_existente.ledger_id is not null then
          v_puntos := public.club57_sicar_anular_movimiento(
            v_existente.ledger_id, 'Compra en tienda cancelada · Folio ' || v_existente.folio
          );
          v_puntos_revertidos := v_puntos_revertidos + v_puntos;
        end if;
        update public.club57_sicar_ventas
        set estado = 'cancelada', resultado = 'cancelada', ledger_id = null, updated_at = now()
        where id = v_existente.id;
        v_canceladas := v_canceladas + 1;
      end if;
      continue;
    end if;

    if v_motivo is null and v_tipo = 'devolucion' then
      v_motivo := 'devolucion';
    end if;
    if v_motivo is null and v_estado not in ('vigente', 'por_pagar') then
      v_motivo := case when v_estado = 'cancelada' then null else 'no_vigente' end;
    end if;
    if v_motivo is null and v_clave is null and v_estado <> 'cancelada' then
      v_motivo := 'sin_clave';
    end if;

    insert into public.club57_sicar_ventas (
      tipo_doc, serie, folio, fecha, estado, nombre, clave, total, doc_origen_folio, carga_id, resultado, motivo_exclusion
    )
    values (
      v_tipo,
      coalesce(v_item ->> 'serie', ''),
      (v_item ->> 'folio')::bigint,
      v_fecha,
      v_estado,
      btrim(v_item ->> 'nombre'),
      v_clave,
      round(abs((v_item ->> 'total')::numeric), 2),
      nullif(v_item ->> 'doc_origen_folio', '')::bigint,
      v_carga_id,
      case
        when v_estado = 'cancelada' and v_tipo = 'venta' then 'cancelada'
        when v_motivo is not null then 'excluida'
        else 'sin_cuenta'
      end,
      v_motivo
    )
    returning id into v_venta_id;
    v_nuevas := v_nuevas + 1;

    if v_tipo = 'devolucion' then
      if v_estado in ('vigente', 'por_pagar') and (v_item ->> 'doc_origen_folio') is not null then
        v_puntos_revertidos := v_puntos_revertidos
          + public.club57_sicar_aplicar_devolucion((v_item ->> 'doc_origen_folio')::bigint);
      end if;
      continue;
    end if;

    if v_motivo is null and v_estado in ('vigente', 'por_pagar') then
      select member_id into v_member from public.club57_sicar_vinculos where clave = v_clave;
      if v_member is not null then
        v_puntos := public.club57_sicar_asignar_venta(v_venta_id, v_member, 'carga');
        v_asignadas := v_asignadas + 1;
        v_puntos_total := v_puntos_total + v_puntos;
        v_acum := jsonb_set(
          v_acum,
          array[v_member::text],
          jsonb_build_object(
            'puntos', coalesce((v_acum -> v_member::text ->> 'puntos')::integer, 0) + v_puntos,
            'ventas', coalesce((v_acum -> v_member::text ->> 'ventas')::integer, 0) + 1
          )
        );
      end if;
    end if;
  end loop;

  -- Tickets en revisión: los que ya tienen su venta se resuelven.
  for v_ticket in
    select id, member_id from public.club57_sicar_tickets where estado = 'en_revision' order by created_at
  loop
    v_estado_ticket := public.club57_sicar_resolver_ticket(v_ticket.id, false);
    if v_estado_ticket <> 'en_revision' then
      v_tickets := v_tickets || jsonb_build_array(jsonb_build_object('ticket_id', v_ticket.id, 'estado', v_estado_ticket));
    end if;
  end loop;

  select coalesce(jsonb_agg(jsonb_build_object('member_id', key, 'puntos', (value ->> 'puntos')::integer, 'ventas', (value ->> 'ventas')::integer)), '[]'::jsonb)
  into v_miembros
  from jsonb_each(v_acum);

  update public.club57_sicar_cargas
  set resumen = resumen || jsonb_build_object(
    'ventas_nuevas', v_nuevas,
    'asignadas', v_asignadas,
    'puntos', v_puntos_total,
    'miembros', jsonb_array_length(v_miembros),
    'canceladas', v_canceladas,
    'puntos_revertidos', v_puntos_revertidos,
    'tickets_resueltos', jsonb_array_length(v_tickets)
  )
  where id = v_carga_id;

  return jsonb_build_object(
    'carga_id', v_carga_id,
    'es_recarga', v_es_recarga,
    'ventas_nuevas', v_nuevas,
    'asignadas', v_asignadas,
    'puntos', v_puntos_total,
    'canceladas', v_canceladas,
    'puntos_revertidos', v_puntos_revertidos,
    'miembros', v_miembros,
    'tickets', v_tickets
  );
end;
$$;

-- ---------------------------------------------------------------------
-- 8) Deshacer una carga semanal
-- ---------------------------------------------------------------------
-- Solo mientras sus puntos sigan pendientes. Revierte los puntos de las
-- ventas que entraron con esta carga (también las asignadas después por
-- ticket o retroactivo), borra esas ventas y libera la semana. Las
-- cancelaciones y devoluciones que esta carga aplicó a semanas anteriores
-- no se deshacen: reflejan lo que de verdad pasó en SICAR.
create or replace function public.club57_sicar_deshacer_carga(p_carga_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_carga public.club57_sicar_cargas;
  v_venta record;
  v_revertidos integer := 0;
  v_ventas integer := 0;
begin
  if not public.is_admin() then
    raise exception 'No autorizado.';
  end if;

  perform pg_advisory_xact_lock(hashtext('club57_sicar_carga'));

  select * into v_carga from public.club57_sicar_cargas where id = p_carga_id for update;
  if not found or v_carga.tipo <> 'semanal' then
    raise exception 'Carga no encontrada.';
  end if;
  if v_carga.estado <> 'confirmada' then
    raise exception 'Esta carga ya se deshizo.';
  end if;

  if exists (
    select 1
    from public.club57_sicar_ventas v
    join public.club57_points_ledger l on l.id = v.ledger_id
    where v.carga_id = p_carga_id
      and (l.estado = 'disponible' or l.fecha_disponible <= public.today_in_queretaro())
  ) then
    raise exception 'Algunos puntos de esta carga ya están disponibles para los clientes y no se puede deshacer. Si una venta se canceló en SICAR, recarga esa semana.'
      using errcode = 'F57DH';
  end if;

  for v_venta in
    select id, ledger_id from public.club57_sicar_ventas where carga_id = p_carga_id for update
  loop
    if v_venta.ledger_id is not null then
      v_revertidos := v_revertidos
        + public.club57_sicar_anular_movimiento(v_venta.ledger_id, 'Ajuste: carga de compras en tienda deshecha');
    end if;
    v_ventas := v_ventas + 1;
  end loop;

  -- Los tickets aprobados con estas ventas vuelven a revisión: se
  -- resuelven solos cuando la semana se vuelva a cargar.
  update public.club57_sicar_tickets
  set estado = 'en_revision', venta_id = null, puntos = null, motivo = null, resuelto_por = null, resuelto_at = null
  where estado = 'aprobado'
    and venta_id in (select id from public.club57_sicar_ventas where carga_id = p_carga_id);

  delete from public.club57_sicar_ventas where carga_id = p_carga_id;

  update public.club57_sicar_cargas
  set estado = 'deshecha', deshecha_por = auth.uid(), deshecha_at = now()
  where id = p_carga_id;

  return jsonb_build_object('ventas', v_ventas, 'puntos_revertidos', v_revertidos);
end;
$$;

-- ---------------------------------------------------------------------
-- 9) Vincular / desvincular una clave de SICAR
-- ---------------------------------------------------------------------
-- Al vincular se asignan las compras de esa clave de hasta 7 días antes
-- (puntos retroactivos), si ya están cargadas y no han sumado.
create or replace function public.club57_sicar_vincular(p_clave text, p_member_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clave text := btrim(coalesce(p_clave, ''));
  v_vendedor uuid;
  v_actual uuid;
  v_actual_nombre text;
  v_venta record;
  v_ventas integer := 0;
  v_puntos integer := 0;
begin
  select creado_por_vendedor_id into v_vendedor from public.club57_members where id = p_member_id;
  if not found then
    raise exception 'Cliente no encontrado.';
  end if;
  if not public.is_admin() and not (public.is_vendedor() and v_vendedor = auth.uid()) then
    raise exception 'No autorizado.';
  end if;
  if v_clave = '' then
    raise exception 'Elige un cliente de SICAR.';
  end if;
  if not exists (select 1 from public.club57_sicar_clientes where clave = v_clave)
     and not exists (select 1 from public.club57_sicar_ventas where clave = v_clave) then
    raise exception 'Esa clave no está en el catálogo de clientes de SICAR.';
  end if;

  perform pg_advisory_xact_lock(hashtext('club57_sicar_vinculo:' || v_clave));

  select member_id into v_actual from public.club57_sicar_vinculos where clave = v_clave;
  if v_actual = p_member_id then
    return jsonb_build_object('ventas', 0, 'puntos', 0, 'ya_vinculada', true);
  end if;
  if v_actual is not null then
    if public.is_admin() then
      select full_name into v_actual_nombre from public.club57_members where id = v_actual;
    end if;
    raise exception 'La clave % ya está vinculada a %.', v_clave, coalesce('la cuenta de ' || v_actual_nombre, 'otra cuenta de Club 57')
      using errcode = 'F57VD';
  end if;

  insert into public.club57_sicar_vinculos (clave, member_id, vinculado_por)
  values (v_clave, p_member_id, auth.uid());

  for v_venta in
    select id
    from public.club57_sicar_ventas
    where clave = v_clave
      and tipo_doc = 'venta'
      and resultado = 'sin_cuenta'
      and estado in ('vigente', 'por_pagar')
      and public.club57_sicar_fecha_local(fecha) >= public.today_in_queretaro() - 7
    order by fecha
  loop
    v_puntos := v_puntos + public.club57_sicar_asignar_venta(v_venta.id, p_member_id, 'retroactivo');
    v_ventas := v_ventas + 1;
  end loop;

  return jsonb_build_object('ventas', v_ventas, 'puntos', v_puntos, 'ya_vinculada', false);
end;
$$;

-- Quitar un vínculo no toca los puntos ya asignados.
create or replace function public.club57_sicar_desvincular(p_clave text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'No autorizado.';
  end if;
  delete from public.club57_sicar_vinculos where clave = btrim(coalesce(p_clave, ''));
end;
$$;

-- ---------------------------------------------------------------------
-- 10) Tickets
-- ---------------------------------------------------------------------
-- El miembro registra el folio, la fecha y el total de su ticket. Plazo
-- de 30 días desde la compra y máximo 10 tickets por cuenta en 7 días.
create or replace function public.club57_sicar_registrar_ticket(p_folio bigint, p_fecha date, p_total numeric)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_hoy date := public.today_in_queretaro();
  v_mpp numeric;
  v_recientes integer;
  v_duenio uuid;
  v_id uuid;
  v_estado text;
  v_ticket public.club57_sicar_tickets;
begin
  if v_uid is null or not exists (select 1 from public.club57_members where id = v_uid) then
    raise exception 'Inicia sesión con tu cuenta de Club 57.';
  end if;
  if p_folio is null or p_folio <= 0 then
    raise exception 'Escribe el folio de tu ticket.';
  end if;
  if p_fecha is null or p_fecha > v_hoy then
    raise exception 'Revisa la fecha de tu ticket.';
  end if;
  if p_fecha < v_hoy - 30 then
    raise exception 'Solo se pueden registrar tickets de los últimos 30 días.';
  end if;
  if p_total is null or p_total <= 0 then
    raise exception 'Escribe el total de tu ticket.';
  end if;

  select monto_por_punto into v_mpp from public.club57_config limit 1;
  if floor(round(p_total, 2) / v_mpp) < 1 then
    raise exception 'Ese total no alcanza para 1 punto (se necesitan al menos $% MXN por punto).', v_mpp;
  end if;

  perform pg_advisory_xact_lock(hashtext('club57_sicar_ticket:' || p_folio));

  select count(*) into v_recientes
  from public.club57_sicar_tickets
  where member_id = v_uid and created_at >= now() - interval '7 days';
  if v_recientes >= 10 then
    raise exception 'Llegaste al límite de 10 tickets por semana. Intenta de nuevo en unos días.';
  end if;

  select member_id into v_duenio
  from public.club57_sicar_tickets
  where folio = p_folio and estado in ('en_revision', 'aprobado');
  if v_duenio = v_uid then
    raise exception 'Ya registraste ese ticket.';
  elsif v_duenio is not null then
    raise exception 'Ese folio ya fue registrado.';
  end if;

  insert into public.club57_sicar_tickets (member_id, folio, fecha, total)
  values (v_uid, p_folio, p_fecha, round(p_total, 2))
  returning id into v_id;

  v_estado := public.club57_sicar_resolver_ticket(v_id, false);
  select * into v_ticket from public.club57_sicar_tickets where id = v_id;

  return jsonb_build_object('id', v_id, 'estado', v_estado, 'motivo', v_ticket.motivo, 'puntos', v_ticket.puntos);
end;
$$;

-- Admin u Operaciones: aprobar un caso especial (con la venta ya
-- cargada) o rechazar con motivo.
create or replace function public.club57_sicar_revisar_ticket(p_ticket_id uuid, p_accion text, p_motivo text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ticket public.club57_sicar_tickets;
  v_motivo text := nullif(btrim(coalesce(p_motivo, '')), '');
  v_estado text;
begin
  if not public.is_admin() then
    raise exception 'No autorizado.';
  end if;
  select * into v_ticket from public.club57_sicar_tickets where id = p_ticket_id for update;
  if not found then
    raise exception 'Ticket no encontrado.';
  end if;
  if v_ticket.estado <> 'en_revision' then
    raise exception 'Este ticket ya se resolvió — actualiza la página.';
  end if;

  if p_accion = 'rechazar' then
    if v_motivo is null or length(v_motivo) < 5 then
      raise exception 'Escribe el motivo para el cliente.';
    end if;
    if length(v_motivo) > 300 then
      raise exception 'El motivo es muy largo (máximo 300 caracteres).';
    end if;
    update public.club57_sicar_tickets
    set estado = 'rechazado', motivo = v_motivo, resuelto_por = auth.uid(), resuelto_at = now()
    where id = p_ticket_id;
    v_estado := 'rechazado';
  elsif p_accion = 'aprobar' then
    if not exists (select 1 from public.club57_sicar_ventas where tipo_doc = 'venta' and folio = v_ticket.folio) then
      raise exception 'Todavía no hay una venta cargada con ese folio. Se resolverá sola cuando se cargue su semana.';
    end if;
    if (select count(*) from public.club57_sicar_ventas where tipo_doc = 'venta' and folio = v_ticket.folio) > 1 then
      raise exception 'Hay más de una venta con ese folio en distintas series; revisa en SICAR.';
    end if;
    v_estado := public.club57_sicar_resolver_ticket(p_ticket_id, true);
  else
    raise exception 'Acción inválida.';
  end if;

  select * into v_ticket from public.club57_sicar_tickets where id = p_ticket_id;
  return jsonb_build_object('estado', v_estado, 'motivo', v_ticket.motivo, 'puntos', v_ticket.puntos, 'member_id', v_ticket.member_id);
end;
$$;

-- ---------------------------------------------------------------------
-- 11) Anular los puntos de una venta (caso especial del admin)
-- ---------------------------------------------------------------------
create or replace function public.club57_sicar_anular_venta(p_venta_id uuid, p_nota text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_venta public.club57_sicar_ventas;
  v_nota text := nullif(btrim(coalesce(p_nota, '')), '');
  v_puntos integer := 0;
begin
  if not public.is_admin() then
    raise exception 'No autorizado.';
  end if;
  if v_nota is null or length(v_nota) < 10 then
    raise exception 'Escribe el motivo (mínimo 10 caracteres).';
  end if;
  if length(v_nota) > 300 then
    raise exception 'El motivo es muy largo (máximo 300 caracteres).';
  end if;

  select * into v_venta from public.club57_sicar_ventas where id = p_venta_id for update;
  if not found then
    raise exception 'Venta no encontrada.';
  end if;
  if v_venta.resultado <> 'asignada' then
    raise exception 'Esta venta no tiene puntos asignados.';
  end if;

  if v_venta.ledger_id is not null then
    v_puntos := public.club57_sicar_anular_movimiento(v_venta.ledger_id, 'Compra en tienda anulada · Folio ' || v_venta.folio, v_nota);
  end if;

  update public.club57_sicar_ventas
  set resultado = 'revertida', ledger_id = null, updated_at = now()
  where id = p_venta_id;

  return v_puntos;
end;
$$;

-- ---------------------------------------------------------------------
-- 12) Lecturas agregadas del panel
-- ---------------------------------------------------------------------
-- Indicadores por semana cargada: qué parte de las ventas de piso se hizo
-- a miembros, altas desde la sucursal, tickets y oportunidades afiliadas.
create or replace function public.club57_sicar_indicadores(p_limite integer default 8)
returns table (
  periodo_inicio date,
  periodo_fin date,
  ventas integer,
  monto numeric,
  ventas_miembros integer,
  monto_miembros numeric,
  ventas_publico integer,
  altas_sucursal integer,
  altas_caja integer,
  tickets integer,
  tickets_aprobados integer,
  oportunidades_afiliadas integer
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'No autorizado.';
  end if;
  return query
  with semanas as (
    select distinct c.periodo_inicio as ini, c.periodo_fin as fin
    from public.club57_sicar_cargas c
    where c.tipo = 'semanal' and c.estado = 'confirmada'
    order by c.periodo_inicio desc
    limit greatest(1, least(coalesce(p_limite, 8), 52))
  )
  select
    s.ini,
    s.fin,
    (select count(*)::integer from public.club57_sicar_ventas v
      where v.tipo_doc = 'venta' and v.estado in ('vigente', 'por_pagar')
        and public.club57_sicar_fecha_local(v.fecha) between s.ini and s.fin
        and coalesce(v.motivo_exclusion, '') <> 'cuenta_interna'),
    (select coalesce(sum(v.total), 0) from public.club57_sicar_ventas v
      where v.tipo_doc = 'venta' and v.estado in ('vigente', 'por_pagar')
        and public.club57_sicar_fecha_local(v.fecha) between s.ini and s.fin
        and coalesce(v.motivo_exclusion, '') <> 'cuenta_interna'),
    (select count(*)::integer from public.club57_sicar_ventas v
      where v.tipo_doc = 'venta' and v.estado in ('vigente', 'por_pagar') and v.resultado = 'asignada'
        and public.club57_sicar_fecha_local(v.fecha) between s.ini and s.fin),
    (select coalesce(sum(v.total), 0) from public.club57_sicar_ventas v
      where v.tipo_doc = 'venta' and v.estado in ('vigente', 'por_pagar') and v.resultado = 'asignada'
        and public.club57_sicar_fecha_local(v.fecha) between s.ini and s.fin),
    (select count(*)::integer from public.club57_sicar_ventas v
      where v.tipo_doc = 'venta' and v.estado in ('vigente', 'por_pagar') and v.motivo_exclusion = 'publico_general'
        and public.club57_sicar_fecha_local(v.fecha) between s.ini and s.fin),
    (select count(*)::integer from public.club57_members m
      where m.origen_alta = 'sucursal' and public.club57_sicar_fecha_local(m.created_at) between s.ini and s.fin),
    (select count(*)::integer from public.club57_members m
      where m.origen_alta = 'vendedor' and public.club57_sicar_fecha_local(m.created_at) between s.ini and s.fin),
    (select count(*)::integer from public.club57_sicar_tickets t
      where public.club57_sicar_fecha_local(t.created_at) between s.ini and s.fin),
    (select count(*)::integer from public.club57_sicar_tickets t
      where t.estado = 'aprobado' and public.club57_sicar_fecha_local(t.created_at) between s.ini and s.fin),
    (select count(*)::integer from public.club57_sicar_vinculos k
      where public.club57_sicar_fecha_local(k.created_at) between s.ini and s.fin
        and exists (
          select 1 from public.club57_sicar_ventas v
          where v.clave = k.clave and v.tipo_doc = 'venta' and v.fecha < k.created_at
        ))
  from semanas s
  order by s.ini desc;
end;
$$;

-- Clientes de SICAR que compraron y no están en Club 57, para invitarlos.
create or replace function public.club57_sicar_oportunidades(p_desde date default null)
returns table (
  clave text,
  nombre text,
  compras integer,
  monto numeric,
  ultima_compra timestamptz,
  telefono text,
  correo text
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'No autorizado.';
  end if;
  return query
  select
    v.clave,
    coalesce(max(c.nombre), max(v.nombre)),
    count(*)::integer,
    sum(v.total),
    max(v.fecha),
    max(c.telefono),
    max(c.correo)
  from public.club57_sicar_ventas v
  left join public.club57_sicar_clientes c on c.clave = v.clave
  where v.clave is not null
    and v.tipo_doc = 'venta'
    and v.estado in ('vigente', 'por_pagar')
    and v.resultado = 'sin_cuenta'
    and (p_desde is null or public.club57_sicar_fecha_local(v.fecha) >= p_desde)
    and not exists (select 1 from public.club57_sicar_vinculos k where k.clave = v.clave)
  group by v.clave
  order by sum(v.total) desc;
end;
$$;

revoke execute on function public.club57_sicar_indicadores(integer) from public, anon;
revoke execute on function public.club57_sicar_oportunidades(date) from public, anon;
grant execute on function public.club57_sicar_indicadores(integer) to authenticated;
grant execute on function public.club57_sicar_oportunidades(date) to authenticated;

-- Solo usuarios con sesión; cada función revisa además el rol.
revoke execute on function public.club57_sicar_cargar_catalogo(text, jsonb) from public, anon;
revoke execute on function public.club57_sicar_confirmar_carga(jsonb, jsonb) from public, anon;
revoke execute on function public.club57_sicar_deshacer_carga(uuid) from public, anon;
revoke execute on function public.club57_sicar_vincular(text, uuid) from public, anon;
revoke execute on function public.club57_sicar_desvincular(text) from public, anon;
revoke execute on function public.club57_sicar_registrar_ticket(bigint, date, numeric) from public, anon;
revoke execute on function public.club57_sicar_revisar_ticket(uuid, text, text) from public, anon;
revoke execute on function public.club57_sicar_anular_venta(uuid, text) from public, anon;

grant execute on function public.club57_sicar_cargar_catalogo(text, jsonb) to authenticated;
grant execute on function public.club57_sicar_confirmar_carga(jsonb, jsonb) to authenticated;
grant execute on function public.club57_sicar_deshacer_carga(uuid) to authenticated;
grant execute on function public.club57_sicar_vincular(text, uuid) to authenticated;
grant execute on function public.club57_sicar_desvincular(text) to authenticated;
grant execute on function public.club57_sicar_registrar_ticket(bigint, date, numeric) to authenticated;
grant execute on function public.club57_sicar_revisar_ticket(uuid, text, text) to authenticated;
grant execute on function public.club57_sicar_anular_venta(uuid, text) to authenticated;
