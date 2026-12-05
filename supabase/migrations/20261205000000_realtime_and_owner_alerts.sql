-- Panel en vivo y aviso inmediato al dueño.
-- 1) Las reservas se publican por Realtime. Realtime respeta RLS: cada dueño solo recibe las
--    reservas de sus servicios (y el cliente, las suyas).
-- 2) El dueño recibe un aviso (correo y, si está configurado, WhatsApp) en cuanto entra una reserva
--    nueva, también cuando llega como solicitud pendiente. Antes solo se avisaba al confirmarse.

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'bookings'
  ) then
    alter publication supabase_realtime add table public.bookings;
  end if;
end $$;

create or replace function public.queue_booking_emails()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  customer_email text;
  owner_email text;
  owner_phone text;
  payload jsonb;
  owner_payload jsonb;
  queued integer := 0;
  step integer;
  became_new boolean;
  became_confirmed boolean;
  became_cancelled boolean;
begin
  became_new := tg_op = 'INSERT'
    and new.status in ('pending', 'confirmed')
    and coalesce(new.source, '') <> 'manual';
  became_confirmed := new.status = 'confirmed'
    and (tg_op = 'INSERT' or old.status is distinct from 'confirmed');
  became_cancelled := tg_op = 'UPDATE'
    and old.status in ('confirmed', 'pending') and new.status = 'cancelled';

  if not became_new and not became_confirmed and not became_cancelled then
    return new;
  end if;

  payload := public.reminder_payload(new.id);

  if new.customer_id is not null then
    select nullif(trim(email), '') into customer_email from auth.users where id = new.customer_id;
  end if;

  select nullif(trim(u.email), ''), nullif(trim(biz.phone), '')
    into owner_email, owner_phone
    from public.services s
    join public.businesses biz on biz.id = s.business_id
    left join auth.users u on u.id = biz.owner_id
   where s.id = new.service_id;

  -- Aviso al dueño: reserva o solicitud nueva.
  if became_new then
    owner_payload := payload || jsonb_build_object('pending', new.status = 'pending');

    if owner_email is not null then
      insert into public.booking_reminders
        (booking_id, kind, channel, recipient, due_at, to_name, to_email, message, params)
      values
        (new.id, 'new_booking', 'email', 'owner', now(), payload->>'business', owner_email,
         format('Reserva nueva: %s, %s', payload->>'service', payload->>'customer'), owner_payload)
      on conflict (booking_id, kind, channel, recipient) do nothing;
      get diagnostics step = row_count;
      queued := queued + step;
    end if;

    if owner_phone is not null then
      insert into public.booking_reminders
        (booking_id, kind, channel, recipient, due_at, to_name, to_phone, message, params)
      values
        (new.id, 'new_booking', 'whatsapp', 'owner', now(), payload->>'business', owner_phone,
         format('Reserva nueva: %s, %s', payload->>'service', payload->>'customer'), owner_payload)
      on conflict (booking_id, kind, channel, recipient) do nothing;
      get diagnostics step = row_count;
      queued := queued + step;
    end if;
  end if;

  -- Confirmación al cliente.
  if became_confirmed and customer_email is not null then
    insert into public.booking_reminders
      (booking_id, kind, channel, recipient, due_at, to_name, to_email, message, params)
    values
      (new.id, 'confirm', 'email', 'customer', now(), payload->>'customer', customer_email,
       format('Reserva confirmada: %s en %s', payload->>'service', payload->>'business'), payload)
    on conflict (booking_id, kind, channel, recipient) do nothing;
    get diagnostics step = row_count;
    queued := queued + step;
  end if;

  if became_cancelled then
    -- Solo se avisa de la cancelación si la reserva llegó a estar confirmada.
    if old.status = 'confirmed' then
      if customer_email is not null then
        insert into public.booking_reminders
          (booking_id, kind, channel, recipient, due_at, to_name, to_email, message, params)
        values
          (new.id, 'cancelled', 'email', 'customer', now(), payload->>'customer', customer_email,
           format('Reserva cancelada: %s en %s', payload->>'service', payload->>'business'), payload)
        on conflict (booking_id, kind, channel, recipient) do nothing;
        get diagnostics step = row_count;
        queued := queued + step;
      end if;

      if owner_email is not null then
        insert into public.booking_reminders
          (booking_id, kind, channel, recipient, due_at, to_name, to_email, message, params)
        values
          (new.id, 'cancelled', 'email', 'owner', now(), payload->>'business', owner_email,
           format('Se canceló una reserva: %s, %s', payload->>'service', payload->>'customer'), payload)
        on conflict (booking_id, kind, channel, recipient) do nothing;
        get diagnostics step = row_count;
        queued := queued + step;
      end if;
    end if;

    update public.booking_reminders
       set status = 'skipped', error = 'Reserva cancelada'
     where booking_id = new.id and status = 'queued'
       and (kind in ('24h', '2h', '30m') or (kind = 'new_booking' and recipient = 'owner'));
  end if;

  if queued > 0 then
    perform public.send_queued_reminders();
  end if;

  return new;
end;
$function$;
