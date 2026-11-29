-- Reserva como invitado: sin cuenta, solo con nombre y teléfono.
-- La función valida todo en la base de datos porque se puede llamar sin sesión.
create or replace function public.create_guest_booking(
  p_service_id uuid,
  p_start timestamptz,
  p_name text,
  p_phone text
)
returns table (booking_id uuid, slot_start timestamptz, slot_end timestamptz, price numeric)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := trim(coalesce(p_name, ''));
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g');
  v_digits text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_duration integer;
  v_local timestamp;
  v_open time;
  v_close time;
  v_closed boolean;
  v_minutes integer;
  v_open_min integer;
  v_close_min integer;
  v_row public.bookings;
begin
  if char_length(v_name) < 2 or char_length(v_name) > 80 then
    raise exception 'Escribe tu nombre';
  end if;
  if char_length(v_digits) < 7 or char_length(v_digits) > 15 then
    raise exception 'Escribe un teléfono válido';
  end if;

  select s.slot_duration_minutes into v_duration
  from public.services s
  join public.businesses b on b.id = s.business_id
  where s.id = p_service_id and s.is_active and b.is_active;
  if not found or v_duration is null or v_duration <= 0 then
    raise exception 'Este servicio no está disponible';
  end if;

  if p_start is null or p_start <= now() then
    raise exception 'Ese horario ya pasó';
  end if;
  if p_start > now() + interval '15 days' then
    raise exception 'Solo puedes reservar con hasta 14 días de anticipación';
  end if;

  -- El turno debe caer dentro del horario del día y en una franja exacta.
  v_local := p_start at time zone 'America/Panama';
  select sc.open_time, sc.close_time, sc.is_closed into v_open, v_close, v_closed
  from public.schedules sc
  where sc.service_id = p_service_id and sc.day_of_week = extract(dow from v_local)::int
  limit 1;
  if not found or v_closed or v_open is null or v_close is null then
    raise exception 'Este servicio está cerrado en la fecha seleccionada';
  end if;

  v_minutes := extract(hour from v_local)::int * 60 + extract(minute from v_local)::int;
  v_open_min := extract(hour from v_open)::int * 60 + extract(minute from v_open)::int;
  v_close_min := extract(hour from v_close)::int * 60 + extract(minute from v_close)::int;
  if extract(second from v_local) <> 0
     or v_minutes < v_open_min
     or v_minutes + v_duration > v_close_min
     or (v_minutes - v_open_min) % v_duration <> 0 then
    raise exception 'Ese horario no es válido';
  end if;

  -- Límites contra abuso: por teléfono y por servicio.
  if (
    select count(*) from public.bookings b
    where b.customer_id is null
      and b.status in ('pending', 'confirmed')
      and b.start_time > now()
      and regexp_replace(coalesce(b.guest_phone, ''), '[^0-9]', '', 'g') = v_digits
  ) >= 2 then
    raise exception 'Ya tienes 2 reservas activas con ese teléfono. Crea una cuenta para reservar más.';
  end if;
  if (
    select count(*) from public.bookings b
    where b.customer_id is null
      and b.status = 'pending'
      and b.service_id = p_service_id
      and b.created_at > now() - interval '10 minutes'
  ) >= 5 then
    raise exception 'Hay muchas solicitudes para este servicio. Intenta de nuevo en unos minutos.';
  end if;

  -- El trigger prepare_booking fija el precio y rechaza horarios ocupados.
  insert into public.bookings (service_id, customer_id, guest_name, guest_phone, start_time, end_time, status)
  values (p_service_id, null, v_name, v_phone, p_start, p_start + make_interval(mins => v_duration), 'pending')
  returning * into v_row;

  return query select v_row.id, v_row.start_time, v_row.end_time, v_row.total_price;
end;
$$;

revoke all on function public.create_guest_booking(uuid, timestamptz, text, text) from public;
grant execute on function public.create_guest_booking(uuid, timestamptz, text, text) to anon, authenticated;
