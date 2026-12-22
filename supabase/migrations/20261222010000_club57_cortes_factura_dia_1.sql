-- Club 57 Empresarial · el corte se factura al día siguiente, sin revisión.
--
-- Antes: al cerrar, el corte quedaba 3 días hábiles «en revisión» para que la
-- empresa diera su conformidad u observara pedidos, y solo después se podía
-- registrar la factura. Ahora (como lo explica la presentación a empresas):
--   · El corte cierra el día siguiente a su día de corte (el día 1 si el
--     corte es el último día del mes) y queda listo para facturar: cada
--     compra ya la autorizó la empresa, así que no hay revisión.
--   · El plazo de pago (días naturales del convenio, p. ej. 5) corre desde
--     que la empresa recibe la factura: la fecha de la factura o, si se
--     registra después, el día en que se registra. Factura del día 1 con
--     plazo de 5 → pago a más tardar el día 6.
--
-- Los cortes que hoy siguen «en revisión» pasan a «por facturar». Las
-- observaciones que ya existían se conservan y se pueden seguir resolviendo
-- desde el panel.
--
-- Idempotente: se puede correr más de una vez.

-- ---------------------------------------------------------------------
-- 1) Cierre: el corte queda listo para facturar (estado «conciliado»)
-- ---------------------------------------------------------------------
create or replace function public.club57_cerrar_ciclo_int(p_ciclo_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_c public.club57_ciclos;
  v_total numeric;
  v_siguiente uuid;
begin
  select * into v_c from public.club57_ciclos where id = p_ciclo_id for update;
  if not found or v_c.estado <> 'abierto' then
    return null;
  end if;
  v_total := public.club57_ciclo_total(p_ciclo_id);

  if v_total <= 0 then
    update public.club57_ciclos
    set estado = 'pagado', cerrado_at = now(), pagado_at = now(),
        nota = case when v_total < 0 then 'Saldo a favor trasladado al siguiente corte' else 'Sin cargos en el periodo' end
    where id = p_ciclo_id;
    if v_total < 0 then
      v_siguiente := public.club57_ciclo_para(v_c.empresa_id, v_c.periodo_fin + 1);
      insert into public.club57_ciclo_ajustes (ciclo_id, empresa_id, monto, concepto)
      values (v_siguiente, v_c.empresa_id, v_total, 'Saldo a favor del corte del ' || to_char(v_c.periodo_fin, 'DD/MM/YYYY'));
    end if;
    return 'pagado';
  end if;

  update public.club57_ciclos
  set estado = 'conciliado', cerrado_at = now(), revision_vence_at = null
  where id = p_ciclo_id;
  insert into public.club57_empresas_bitacora (empresa_id, accion, detalle, actor_id)
  values (v_c.empresa_id, 'corte', 'Corte del ' || to_char(v_c.periodo_fin, 'DD/MM/YYYY') || ' cerrado: ' || to_char(v_total, 'FM$999,999,990.00') || ' · por facturar', auth.uid());
  return 'conciliado';
end;
$$;

revoke all on function public.club57_cerrar_ciclo_int(uuid) from public, anon, authenticated;

-- Tarea diaria: cierra los ciclos cuyo día de corte ya pasó. Regresa los
-- que quedaron por facturar (para avisar a la empresa y a Ferretería 57).
create or replace function public.club57_cerrar_ciclos()
returns setof uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  for v_id in
    select c.id from public.club57_ciclos c
    where c.estado = 'abierto' and c.periodo_fin < public.today_in_queretaro()
    order by c.periodo_fin
  loop
    if public.club57_cerrar_ciclo_int(v_id) = 'conciliado' then
      return next v_id;
    end if;
  end loop;
end;
$$;

revoke all on function public.club57_cerrar_ciclos() from public, anon, authenticated;
grant execute on function public.club57_cerrar_ciclos() to service_role;

-- ---------------------------------------------------------------------
-- 2) Factura: el plazo de pago corre desde que la empresa la recibe
-- ---------------------------------------------------------------------
create or replace function public.club57_admin_registrar_factura(
  p_ciclo_id uuid,
  p_folio text,
  p_fecha date,
  p_monto numeric,
  p_pdf_path text,
  p_xml_path text
)
returns date
language plpgsql
security definer
set search_path = public
as $$
declare
  v_c public.club57_ciclos;
  v_plazo smallint;
  v_recibida date;
  v_vence date;
begin
  if not public.is_admin() then
    raise exception 'No autorizado.';
  end if;
  select * into v_c from public.club57_ciclos where id = p_ciclo_id for update;
  if not found then
    raise exception 'Corte no encontrado.';
  end if;
  if v_c.estado not in ('revision', 'conciliado', 'facturado') then
    raise exception 'Solo se factura un corte cerrado que aún no se paga.';
  end if;
  if length(btrim(coalesce(p_folio, ''))) = 0 or p_fecha is null or p_monto is null or p_monto < 0 then
    raise exception 'Captura folio, fecha y monto de la factura.';
  end if;
  if p_fecha > public.today_in_queretaro() then
    raise exception 'La fecha de la factura no puede ser futura.';
  end if;
  select plazo_pago_dias into v_plazo from public.club57_empresas where id = v_c.empresa_id;
  -- La empresa la recibe cuando se registra aquí (nunca antes de su fecha).
  -- Al corregir una factura ya registrada se conserva el día en que llegó.
  v_recibida := greatest(
    p_fecha,
    coalesce((v_c.factura_registrada_at at time zone 'America/Mexico_City')::date, public.today_in_queretaro())
  );
  v_vence := v_recibida + coalesce(v_plazo, 0);
  update public.club57_ciclos
  set estado = 'facturado', factura_folio = btrim(p_folio), factura_fecha = p_fecha, factura_monto = round(p_monto, 2),
      factura_pdf_path = coalesce(p_pdf_path, factura_pdf_path), factura_xml_path = coalesce(p_xml_path, factura_xml_path),
      factura_registrada_at = coalesce(factura_registrada_at, now()), factura_por = auth.uid(), pago_vence = v_vence,
      revision_vence_at = null
  where id = p_ciclo_id;
  insert into public.club57_empresas_bitacora (empresa_id, accion, detalle, actor_id)
  values (v_c.empresa_id, 'corte', 'Factura ' || btrim(p_folio) || ' registrada para el corte del ' || to_char(v_c.periodo_fin, 'DD/MM/YYYY') || ' · pago a más tardar el ' || to_char(v_vence, 'DD/MM/YYYY'), auth.uid());
  return v_vence;
end;
$$;

revoke all on function public.club57_admin_registrar_factura(uuid, text, date, numeric, text, text) from public, anon;
grant execute on function public.club57_admin_registrar_factura(uuid, text, date, numeric, text, text) to authenticated;

-- ---------------------------------------------------------------------
-- 3) Cortes que seguían en revisión: pasan a «por facturar»
-- ---------------------------------------------------------------------
update public.club57_ciclos
set estado = 'conciliado', revision_vence_at = null
where estado = 'revision';
