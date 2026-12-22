-- La reserva sin cuenta, en un enlace.
--
-- Quien reserva como invitado recibe la dirección /reserva/<id>. El id es un UUID aleatorio que solo
-- conocen esa persona y el negocio, así que funciona como llave: con él se puede ver el estado y
-- cancelar, sin crear cuenta. Nunca devuelve el teléfono ni el nombre completo.
create or replace function public.get_guest_booking(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
           'id', k.id,
           'status', k.status,
           'start', (extract(epoch from k.start_time))::bigint,
           'end', (extract(epoch from k.end_time))::bigint,
           'price', k.total_price,
           'guest', split_part(trim(coalesce(k.guest_name, '')), ' ', 1),
           'service', s.name,
           'serviceId', s.id,
           'business', jsonb_build_object(
             'id', b.id, 'name', b.name, 'zone', b.zone, 'phone', b.phone,
             'maps', b.maps_url, 'policy', b.cancellation_policy, 'demo', b.is_demo
           )
         )
    from public.bookings k
    join public.services s on s.id = k.service_id
    join public.businesses b on b.id = s.business_id
   where k.id = p_id
     and k.customer_id is null
     and k.source <> 'manual'
     and k.status <> 'blocked'
     -- Las reservas viejas dejan de verse con el enlace a los 30 días.
     and k.end_time > now() - interval '30 days';
$$;

create or replace function public.cancel_guest_booking(p_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status public.booking_status;
begin
  -- Solo reservas sin cuenta que todavía no empiezan. El aviso al negocio lo agenda el trigger.
  update public.bookings
     set status = 'cancelled'
   where id = p_id
     and customer_id is null
     and source <> 'manual'
     and status in ('pending', 'confirmed')
     and start_time > now()
  returning status into v_status;

  if found then
    return 'cancelled';
  end if;

  select status into v_status from public.bookings
   where id = p_id and customer_id is null and source <> 'manual';
  if not found then
    raise exception 'No encontramos esa reserva';
  end if;
  if v_status = 'cancelled' then
    return 'cancelled';
  end if;
  raise exception 'Esta reserva ya empezó o no se puede cancelar aquí. Escríbele al negocio.';
end;
$$;

revoke all on function public.get_guest_booking(uuid) from public;
revoke all on function public.cancel_guest_booking(uuid) from public;
grant execute on function public.get_guest_booking(uuid) to anon, authenticated, service_role;
grant execute on function public.cancel_guest_booking(uuid) to anon, authenticated, service_role;
