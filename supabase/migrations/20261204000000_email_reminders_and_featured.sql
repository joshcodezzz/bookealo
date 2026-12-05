-- Recordatorios y avisos por correo.
--
-- La cola booking_reminders ahora tiene canal (whatsapp | email) y destinatario (customer | owner).
--   · Al confirmarse una reserva: correo de confirmación al cliente y aviso de reserva nueva al dueño.
--   · Al cancelarse: aviso al cliente y al dueño.
--   · 24 horas y 2 horas antes: recordatorio al cliente.
-- Los invitados sin cuenta no tienen correo, así que no reciben correos.
--
-- Supabase llama a /api/reminders/send (pg_net) cada 5 minutos y en cuanto se agenda un aviso
-- nuevo. Se autentica con una clave aleatoria que la base genera y guarda en Vault: nadie la escribe
-- y no hay que copiarla a Vercel. La web la lee con la clave de servicio para comparar.

create extension if not exists pg_net with schema extensions;

-- 1. Canal, destinatario y correo en la cola
alter table public.booking_reminders
  add column if not exists channel text not null default 'whatsapp',
  add column if not exists recipient text not null default 'customer',
  add column if not exists to_email text;

alter table public.booking_reminders drop constraint if exists booking_reminders_kind_check;
alter table public.booking_reminders
  add constraint booking_reminders_kind_check
  check (kind in ('24h', '2h', '30m', 'confirm', 'new_booking', 'cancelled'));

alter table public.booking_reminders drop constraint if exists booking_reminders_channel_check;
alter table public.booking_reminders
  add constraint booking_reminders_channel_check check (channel in ('whatsapp', 'email'));

alter table public.booking_reminders drop constraint if exists booking_reminders_recipient_check;
alter table public.booking_reminders
  add constraint booking_reminders_recipient_check check (recipient in ('customer', 'owner'));

alter table public.booking_reminders drop constraint if exists booking_reminders_booking_id_kind_key;
alter table public.booking_reminders drop constraint if exists booking_reminders_unique_notice;
alter table public.booking_reminders
  add constraint booking_reminders_unique_notice unique (booking_id, kind, channel, recipient);

-- 2. Datos de la reserva para armar el correo (sin teléfonos ni correos de terceros)
create or replace function public.reminder_payload(p_booking uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'name', coalesce(nullif(split_part(coalesce(p.full_name, b.guest_name, ''), ' ', 1), ''), 'cliente'),
    'customer', coalesce(nullif(trim(coalesce(p.full_name, b.guest_name, '')), ''), 'Cliente'),
    'business', biz.name,
    'service', s.name,
    'zone', biz.zone,
    'maps_url', biz.maps_url,
    'start', b.start_time,
    'price', b.total_price
  )
  from public.bookings b
  join public.services s on s.id = b.service_id
  join public.businesses biz on biz.id = s.business_id
  left join public.profiles p on p.id = b.customer_id
  where b.id = p_booking
$$;

revoke all on function public.reminder_payload(uuid) from public, anon, authenticated;

-- 3. Clave interna y dirección del envío, en Vault
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'reminders_cron_secret') then
    perform vault.create_secret(
      replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
      'reminders_cron_secret',
      'Clave con la que Supabase llama a /api/reminders/send'
    );
  end if;
  if not exists (select 1 from vault.secrets where name = 'reminders_endpoint') then
    perform vault.create_secret(
      'https://bookealo-seven.vercel.app/api/reminders/send',
      'reminders_endpoint',
      'Dirección del envío de avisos. Cámbiala al conectar el dominio propio.'
    );
  end if;
end;
$$;

-- La web la lee con la clave de servicio para comprobar quién llama.
create or replace function public.reminders_cron_secret()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'reminders_cron_secret' limit 1
$$;

revoke all on function public.reminders_cron_secret() from public, anon, authenticated;
grant execute on function public.reminders_cron_secret() to service_role;

-- 4. Pide a la web que envíe lo que esté en cola (asíncrono: no frena la reserva)
create or replace function public.send_queued_reminders()
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  endpoint text;
  secret text;
  request_id bigint;
begin
  if not exists (select 1 from public.booking_reminders where status = 'queued' and due_at <= now()) then
    return null;
  end if;

  select decrypted_secret into endpoint from vault.decrypted_secrets where name = 'reminders_endpoint' limit 1;
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'reminders_cron_secret' limit 1;
  if endpoint is null or secret is null then
    return null;
  end if;

  select net.http_post(
    url := endpoint,
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 25000
  ) into request_id;

  return request_id;
end;
$$;

revoke all on function public.send_queued_reminders() from public, anon, authenticated;

-- 5. Recordatorios con tiempo: WhatsApp (24 h, 2 h, 30 min) y correo (24 h y 2 h)
create or replace function public.enqueue_due_reminders()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  inserted integer := 0;
  step integer;
  k record;
begin
  for k in
    select * from (values
      ('24h', interval '24 hours', 'mañana', true),
      ('2h',  interval '2 hours',  'en 2 horas', true),
      ('30m', interval '30 minutes', 'en 30 minutos', false)
    ) as t(kind, lead, phrase, by_email)
  loop
    -- WhatsApp
    insert into public.booking_reminders
      (booking_id, kind, channel, recipient, due_at, to_name, to_phone, message, params, status, error)
    select
      b.id,
      k.kind,
      'whatsapp',
      'customer',
      b.start_time - k.lead,
      coalesce(p.full_name, b.guest_name),
      coalesce(nullif(trim(p.phone), ''), nullif(trim(b.guest_phone), '')),
      format(
        'Hola %s, te recordamos tu reserva en %s (%s) %s: %s a las %s. Si no puedes asistir, cancélala desde Bookealo.',
        coalesce(nullif(split_part(coalesce(p.full_name, b.guest_name, ''), ' ', 1), ''), ''),
        biz.name,
        s.name,
        k.phrase,
        to_char(b.start_time at time zone 'America/Panama', 'DD/MM'),
        trim(to_char(b.start_time at time zone 'America/Panama', 'HH12:MI AM'))
      ),
      jsonb_build_object(
        'name', coalesce(nullif(split_part(coalesce(p.full_name, b.guest_name, ''), ' ', 1), ''), 'cliente'),
        'business', biz.name,
        'service', s.name,
        'when', k.phrase,
        'date', to_char(b.start_time at time zone 'America/Panama', 'DD/MM'),
        'time', trim(to_char(b.start_time at time zone 'America/Panama', 'HH12:MI AM'))
      ),
      case when coalesce(nullif(trim(p.phone), ''), nullif(trim(b.guest_phone), '')) is null then 'skipped' else 'queued' end,
      case when coalesce(nullif(trim(p.phone), ''), nullif(trim(b.guest_phone), '')) is null then 'Sin teléfono' else null end
    from public.bookings b
    join public.services s on s.id = b.service_id
    join public.businesses biz on biz.id = s.business_id
    left join public.profiles p on p.id = b.customer_id
    where b.status = 'confirmed'
      and b.start_time > now()
      and b.start_time - k.lead <= now()
      and b.start_time - k.lead > now() - interval '15 minutes'
      and b.created_at <= b.start_time - k.lead
    on conflict (booking_id, kind, channel, recipient) do nothing;

    get diagnostics step = row_count;
    inserted := inserted + step;

    -- Correo (solo clientes con cuenta)
    if k.by_email then
      insert into public.booking_reminders
        (booking_id, kind, channel, recipient, due_at, to_name, to_email, message, params)
      select
        b.id,
        k.kind,
        'email',
        'customer',
        b.start_time - k.lead,
        p.full_name,
        u.email,
        format('Recordatorio %s: %s en %s', k.phrase, s.name, biz.name),
        public.reminder_payload(b.id)
      from public.bookings b
      join public.services s on s.id = b.service_id
      join public.businesses biz on biz.id = s.business_id
      join auth.users u on u.id = b.customer_id
      left join public.profiles p on p.id = b.customer_id
      where b.status = 'confirmed'
        and nullif(trim(u.email), '') is not null
        and b.start_time > now()
        and b.start_time - k.lead <= now()
        and b.start_time - k.lead > now() - interval '15 minutes'
        and b.created_at <= b.start_time - k.lead
      on conflict (booking_id, kind, channel, recipient) do nothing;

      get diagnostics step = row_count;
      inserted := inserted + step;
    end if;
  end loop;

  -- Si la reserva se canceló, sus recordatorios pendientes ya no se envían.
  update public.booking_reminders r
     set status = 'skipped', error = 'Reserva cancelada'
    from public.bookings b
   where b.id = r.booking_id
     and r.status = 'queued'
     and r.kind in ('24h', '2h', '30m')
     and b.status <> 'confirmed';

  return inserted;
end;
$$;

revoke all on function public.enqueue_due_reminders() from public, anon, authenticated;

-- 6. Avisos al momento: confirmación, reserva nueva y cancelación
create or replace function public.queue_booking_emails()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  customer_email text;
  owner_email text;
  payload jsonb;
  queued integer := 0;
  step integer;
  became_confirmed boolean;
  became_cancelled boolean;
begin
  became_confirmed := new.status = 'confirmed'
    and (tg_op = 'INSERT' or old.status is distinct from 'confirmed');
  became_cancelled := tg_op = 'UPDATE'
    and old.status = 'confirmed' and new.status = 'cancelled';

  if not became_confirmed and not became_cancelled then
    return new;
  end if;

  payload := public.reminder_payload(new.id);

  if new.customer_id is not null then
    select nullif(trim(email), '') into customer_email from auth.users where id = new.customer_id;
  end if;

  select nullif(trim(u.email), '') into owner_email
    from public.services s
    join public.businesses biz on biz.id = s.business_id
    join auth.users u on u.id = biz.owner_id
   where s.id = new.service_id;

  if became_confirmed then
    if customer_email is not null then
      insert into public.booking_reminders
        (booking_id, kind, channel, recipient, due_at, to_name, to_email, message, params)
      values
        (new.id, 'confirm', 'email', 'customer', now(), payload->>'customer', customer_email,
         format('Reserva confirmada: %s en %s', payload->>'service', payload->>'business'), payload)
      on conflict (booking_id, kind, channel, recipient) do nothing;
      get diagnostics step = row_count;
      queued := queued + step;
    end if;

    -- Si el dueño la anotó él mismo, no hace falta avisarle.
    if owner_email is not null and coalesce(new.source, '') <> 'manual' then
      insert into public.booking_reminders
        (booking_id, kind, channel, recipient, due_at, to_name, to_email, message, params)
      values
        (new.id, 'new_booking', 'email', 'owner', now(), payload->>'business', owner_email,
         format('Reserva nueva: %s, %s', payload->>'service', payload->>'customer'), payload)
      on conflict (booking_id, kind, channel, recipient) do nothing;
      get diagnostics step = row_count;
      queued := queued + step;
    end if;
  end if;

  if became_cancelled then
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

    update public.booking_reminders
       set status = 'skipped', error = 'Reserva cancelada'
     where booking_id = new.id and status = 'queued' and kind in ('24h', '2h', '30m');
  end if;

  if queued > 0 then
    perform public.send_queued_reminders();
  end if;

  return new;
end;
$$;

revoke all on function public.queue_booking_emails() from public, anon, authenticated;

drop trigger if exists queue_booking_emails on public.bookings;
create trigger queue_booking_emails
  after insert or update of status on public.bookings
  for each row execute function public.queue_booking_emails();

-- 7. Cada 5 minutos: armar los recordatorios y pedir el envío
select cron.schedule(
  'bookealo-reminders',
  '*/5 * * * *',
  $cron$select public.enqueue_due_reminders(); select public.send_queued_reminders();$cron$
);

-- ─────────────────────────────────────────────────────────────────────────────
-- Destacado: USD 25 por 30 días.
--   · businesses.featured_until: hasta cuándo el negocio aparece destacado.
--   · payments.purpose: 'plan_pro' o 'featured'. El precio lo fija la base, nunca la app.
--   · El dueño no puede marcarse destacado: businesses solo lo modifica el super admin, y la
--     columna no se concede para UPDATE a nadie. Se activa al pagar o desde el admin.
-- ─────────────────────────────────────────────────────────────────────────────

alter table public.businesses add column if not exists featured_until timestamptz;
grant select (featured_until) on public.businesses to anon, authenticated;

create index if not exists businesses_featured_until_idx
  on public.businesses (featured_until) where featured_until is not null;

alter table public.payments drop constraint if exists payments_purpose_check;
alter table public.payments
  add constraint payments_purpose_check check (purpose in ('plan_pro', 'featured'));

drop function if exists public.start_plan_payment(text);

create or replace function public.start_plan_payment(p_provider text, p_purpose text default 'plan_pro')
returns table(payment_id uuid, order_id text, amount numeric)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_business uuid;
  v_order text;
  v_amount numeric;
  v_row public.payments;
begin
  if auth.uid() is null then
    raise exception 'Inicia sesión para pagar';
  end if;
  if p_provider not in ('yappy', 'tilopay') then
    raise exception 'Método de pago no válido';
  end if;
  v_amount := case p_purpose when 'plan_pro' then 15.00 when 'featured' then 25.00 end;
  if v_amount is null then
    raise exception 'Producto no válido';
  end if;

  select b.id into v_business
  from public.businesses b
  where b.owner_id = auth.uid()
  order by b.created_at
  limit 1;
  if v_business is null then
    raise exception 'Tu cuenta no tiene un negocio asignado';
  end if;

  if (
    select count(*) from public.payments p
    where p.business_id = v_business and p.created_at > now() - interval '10 minutes'
  ) >= 6 then
    raise exception 'Hiciste varios intentos seguidos. Espera unos minutos.';
  end if;

  v_order := 'BK' || upper(substr(md5(gen_random_uuid()::text), 1, 13));

  insert into public.payments (business_id, created_by, provider, order_id, amount, purpose)
  values (v_business, auth.uid(), p_provider, v_order, v_amount, p_purpose)
  returning * into v_row;

  return query select v_row.id, v_row.order_id, v_row.amount;
end;
$$;

revoke all on function public.start_plan_payment(text, text) from public, anon;
grant execute on function public.start_plan_payment(text, text) to authenticated;

create or replace function public.settle_plan_payment(p_order_id text, p_status text, p_provider_ref text default null)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_payment public.payments;
begin
  if p_status not in ('paid', 'failed', 'cancelled', 'expired') then
    raise exception 'Estado no válido';
  end if;

  select * into v_payment from public.payments where order_id = p_order_id for update;
  if not found then
    return 'not_found';
  end if;
  if v_payment.status = 'paid' then
    return 'already_paid';
  end if;

  if p_status = 'paid' then
    update public.payments
      set status = 'paid', paid_at = now(), provider_ref = left(p_provider_ref, 120)
      where id = v_payment.id;

    if v_payment.purpose = 'featured' then
      update public.businesses
        set featured_until = greatest(coalesce(featured_until, now()), now()) + interval '30 days'
        where id = v_payment.business_id;
    else
      update public.businesses
        set plan = 'pro',
            plan_expires_at = greatest(coalesce(plan_expires_at, now()), now()) + interval '30 days'
        where id = v_payment.business_id;
    end if;
    return 'paid';
  end if;

  update public.payments
    set status = p_status, provider_ref = coalesce(left(p_provider_ref, 120), provider_ref)
    where id = v_payment.id and status = 'pending';
  return p_status;
end;
$$;

revoke all on function public.settle_plan_payment(text, text, text) from public, anon, authenticated;
grant execute on function public.settle_plan_payment(text, text, text) to service_role;

-- El super admin destaca o quita a mano (cortesía, prueba o cobro fuera de la web).
create or replace function public.admin_set_featured(p_business uuid, p_days integer)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_until timestamptz;
begin
  if not public.is_super_admin() then
    raise exception 'Solo el administrador puede destacar negocios';
  end if;
  if p_days is null or p_days < 0 or p_days > 366 then
    raise exception 'Días no válidos';
  end if;

  update public.businesses
     set featured_until = case
       when p_days = 0 then null
       else greatest(coalesce(featured_until, now()), now()) + make_interval(days => p_days)
     end
   where id = p_business
  returning featured_until into v_until;

  if not found then
    raise exception 'Negocio no encontrado';
  end if;
  return v_until;
end;
$$;

revoke all on function public.admin_set_featured(uuid, integer) from public, anon;
grant execute on function public.admin_set_featured(uuid, integer) to authenticated;
