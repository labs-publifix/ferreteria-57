-- Descuentos por categoría con vigencia.
--
-- Ferretería 57 programa desde el panel un porcentaje de descuento para todos
-- los productos de una categoría (p. ej. 15 % en Herramienta) con fecha y hora
-- de inicio y de fin. No se toca product_variants.price (el precio de tienda
-- sigue siendo el de la lista configurada): el descuento se calcula al vuelo,
-- así que empieza y termina solo, a la hora exacta, sin tareas programadas, y
-- un cambio de precios o una importación durante el descuento no lo rompe.
--
-- Dónde se aplica:
--   - precio_vigente(product_variants): precio de tienda con el descuento
--     vigente. Es una columna calculada de PostgREST: el catálogo la pide como
--     product_variants(*, precio_vigente, descuento_pct, descuento_hasta).
--   - precio_para(): el precio que de verdad se cobra (cotizar_carrito y
--     create_order). Un miembro de Club 57 con lista paga el MENOR entre su
--     lista y el precio con descuento (no se suman).
--   - mis_precios_club57(), club57_precio_para_miembro() y search_products()
--     comparan y muestran contra el precio con descuento.
--
-- Reglas: entre 1 % y 90 %; fin posterior al inicio; una categoría no puede
-- tener dos descuentos (no cancelados) con fechas que se encimen.
--
-- Idempotente: se puede correr más de una vez.

-- ---------------------------------------------------------------------
-- 1) Tabla
-- ---------------------------------------------------------------------
create table if not exists public.category_discounts (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete cascade,
  nombre text check (nombre is null or length(btrim(nombre)) between 1 and 80),
  porcentaje numeric(5, 2) not null check (porcentaje >= 1 and porcentaje <= 90),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  cancelado_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint category_discounts_rango check (ends_at > starts_at)
);

create index if not exists category_discounts_categoria_idx
  on public.category_discounts (category_id, starts_at, ends_at)
  where cancelado_at is null;

-- Sin encimarse: dos descuentos activos de la misma categoría no pueden
-- cubrir el mismo instante (el fin es exclusivo: uno puede empezar justo
-- cuando termina el otro).
create or replace function public.category_discounts_validar()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  if new.cancelado_at is null and exists (
    select 1 from public.category_discounts d
    where d.category_id = new.category_id
      and d.id <> new.id
      and d.cancelado_at is null
      and d.starts_at < new.ends_at
      and new.starts_at < d.ends_at
  ) then
    raise exception 'Esta categoría ya tiene un descuento en esas fechas. Termina o cancela el otro, o elige otras fechas.'
      using errcode = '23P01';
  end if;
  return new;
end;
$$;

drop trigger if exists category_discounts_validar on public.category_discounts;
create trigger category_discounts_validar
  before insert or update on public.category_discounts
  for each row execute function public.category_discounts_validar();

alter table public.category_discounts enable row level security;

-- Solo el panel los administra. La tienda no lee la tabla: recibe el precio
-- ya calculado por las funciones de abajo.
drop policy if exists "Los admins administran descuentos por categoría" on public.category_discounts;
create policy "Los admins administran descuentos por categoría"
  on public.category_discounts
  for all
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------
-- 2) Descuento vigente y precio con descuento
-- ---------------------------------------------------------------------
create or replace function public.descuento_categoria_vigente(p_category_id uuid)
returns table (porcentaje numeric, ends_at timestamptz)
language sql
security definer
set search_path = public
stable
as $$
  select d.porcentaje, d.ends_at
  from public.category_discounts d
  where d.category_id = p_category_id
    and d.cancelado_at is null
    and d.starts_at <= now()
    and d.ends_at > now()
  order by d.porcentaje desc
  limit 1;
$$;

revoke all on function public.descuento_categoria_vigente(uuid) from public, anon, authenticated;

-- Porcentaje vigente para una presentación (0 si no hay descuento).
create or replace function public.descuento_pct(pv public.product_variants)
returns numeric
language sql
security definer
set search_path = public
stable
as $$
  select coalesce((
    select d.porcentaje
    from public.products p
    cross join lateral public.descuento_categoria_vigente(p.category_id) d
    where p.id = pv.product_id
  ), 0);
$$;

-- Hasta cuándo dura el descuento vigente (null si no hay).
create or replace function public.descuento_hasta(pv public.product_variants)
returns timestamptz
language sql
security definer
set search_path = public
stable
as $$
  select d.ends_at
  from public.products p
  cross join lateral public.descuento_categoria_vigente(p.category_id) d
  where p.id = pv.product_id;
$$;

-- Precio de tienda con el descuento vigente, redondeado a centavos.
create or replace function public.precio_vigente(pv public.product_variants)
returns numeric
language sql
security definer
set search_path = public
stable
as $$
  select round(pv.price * (1 - public.descuento_pct(pv) / 100), 2);
$$;

revoke all on function public.descuento_pct(public.product_variants) from public;
revoke all on function public.descuento_hasta(public.product_variants) from public;
revoke all on function public.precio_vigente(public.product_variants) from public;
grant execute on function public.descuento_pct(public.product_variants) to anon, authenticated;
grant execute on function public.descuento_hasta(public.product_variants) to anon, authenticated;
grant execute on function public.precio_vigente(public.product_variants) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 3) precio_para(): lo que se cobra. Misma firma; ahora parte del precio
--    con descuento.
-- ---------------------------------------------------------------------
create or replace function public.precio_para(p_variant_id uuid, p_user uuid)
returns numeric
language sql
security definer
set search_path = public
stable
as $$
  select case
    when m.lista_precio is not null and l.variant_id is not null
      then least(public.precio_de_lista(l, m.lista_precio), public.precio_vigente(pv))
    else public.precio_vigente(pv)
  end
  from public.product_variants pv
  left join public.product_price_levels l on l.variant_id = pv.id
  left join public.club57_members m on p_user is not null and m.id = p_user
  where pv.id = p_variant_id;
$$;

revoke execute on function public.precio_para(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 4) Precios de Club 57: solo cuando la lista del miembro mejora el precio
--    con descuento.
-- ---------------------------------------------------------------------
create or replace function public.mis_precios_club57(p_variant_ids uuid[])
returns table (variant_id uuid, precio numeric)
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  if auth.uid() is null or p_variant_ids is null then
    return;
  end if;
  if coalesce(array_length(p_variant_ids, 1), 0) > 500 then
    raise exception 'Demasiados productos en una sola consulta.';
  end if;

  return query
  select pv.id, public.precio_para(pv.id, auth.uid())
  from public.product_variants pv
  join public.products p on p.id = pv.product_id and p.active
  where pv.id = any (p_variant_ids)
    and public.precio_para(pv.id, auth.uid()) < public.precio_vigente(pv);
end;
$$;

revoke all on function public.mis_precios_club57(uuid[]) from public, anon;
grant execute on function public.mis_precios_club57(uuid[]) to authenticated;

create or replace function public.club57_precio_para_miembro(p_member_id uuid, p_product_id uuid, p_sku text)
returns table (precio numeric, precio_tienda numeric)
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v_variant uuid;
begin
  if not (
    public.is_admin()
    or exists (
      select 1 from public.club57_members m
      where m.id = p_member_id and m.creado_por_vendedor_id = auth.uid() and public.is_vendedor()
    )
  ) then
    raise exception 'No autorizado.';
  end if;

  select pv.id into v_variant
  from public.product_variants pv
  where pv.product_id = p_product_id
  order by (p_sku is not null and pv.sku = p_sku) desc, pv.position, pv.created_at
  limit 1;

  if v_variant is null then
    return;
  end if;

  return query
  select public.precio_para(v_variant, p_member_id), public.precio_vigente(pv)
  from public.product_variants pv
  where pv.id = v_variant;
end;
$$;

revoke all on function public.club57_precio_para_miembro(uuid, uuid, text) from public, anon;
grant execute on function public.club57_precio_para_miembro(uuid, uuid, text) to authenticated;

-- ---------------------------------------------------------------------
-- 5) Buscador: mismo ranking; el precio ya trae el descuento y el precio
--    tachado es el de tienda (o el de comparación, si es mayor).
-- ---------------------------------------------------------------------
create or replace function public.search_products(p_query text, p_limit integer default 8)
returns table (
  id uuid,
  slug text,
  name text,
  brand text,
  clave text,
  sku text,
  price numeric,
  compare_at_price numeric,
  image_url text,
  category_name text,
  in_stock boolean
)
language sql
stable
as $$
  with q as (
    select
      public.f57_search_normalize(p_query) as text_q,
      public.f57_code_normalize(p_query) as code_q
  ),
  candidates as (
    select p.id, 1 as priority, 1.0::real as sim
    from public.products p, q
    where p.active
      and q.code_q <> ''
      and public.f57_code_normalize(p.clave) = q.code_q

    union all

    select p.id, 1, 1.0
    from public.products p
    join public.product_variants v on v.product_id = p.id, q
    where p.active
      and q.code_q <> ''
      and public.f57_code_normalize(v.sku) = q.code_q

    union all

    select p.id, 2, 0.9
    from public.products p, q
    where p.active
      and q.code_q <> ''
      and public.f57_code_normalize(p.clave) like q.code_q || '%'

    union all

    select p.id, 2, 0.9
    from public.products p
    join public.product_variants v on v.product_id = p.id, q
    where p.active
      and q.code_q <> ''
      and public.f57_code_normalize(v.sku) like q.code_q || '%'

    union all

    select
      p.id, 3,
      greatest(
        similarity(public.f57_search_normalize(p.name), q.text_q),
        similarity(public.f57_search_normalize(p.brand), q.text_q),
        similarity(public.f57_search_normalize(c.name), q.text_q)
      )
    from public.products p
    join public.categories c on c.id = p.category_id, q
    where p.active
      and char_length(q.text_q) >= 2
      and (
        public.f57_search_normalize(p.name) like '%' || q.text_q || '%'
        or public.f57_search_normalize(p.brand) like '%' || q.text_q || '%'
        or public.f57_search_normalize(c.name) like '%' || q.text_q || '%'
      )
  ),
  ranked as (
    select id, min(priority) as best_priority, max(sim) as best_sim
    from candidates
    group by id
  )
  select
    p.id, p.slug, p.name, p.brand, p.clave,
    v.sku, v.precio, v.comparacion,
    (case when array_length(p.images, 1) > 0 then p.images[1] else null end) as image_url,
    c.name as category_name,
    (v.stock > 0) as in_stock
  from ranked r
  join public.products p on p.id = r.id
  join public.categories c on c.id = p.category_id
  left join lateral (
    select
      pv.sku,
      public.precio_vigente(pv) as precio,
      case
        when public.precio_vigente(pv) < pv.price then greatest(pv.price, coalesce(pv.compare_at_price, 0))
        else pv.compare_at_price
      end as comparacion,
      pv.stock
    from public.product_variants pv
    where pv.product_id = p.id
    order by pv.position asc
    limit 1
  ) v on true
  order by r.best_priority asc, r.best_sim desc, p.name asc
  limit least(greatest(p_limit, 1), 50);
$$;

grant execute on function public.search_products(text, integer) to anon, authenticated;
