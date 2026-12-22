-- Catálogo público en una sola consulta.
--
-- Antes, cada refresco del inicio hacía una consulta de horas ocupadas por servicio (unas 40), y la
-- página de un negocio encadenaba seis. Esta función devuelve de una vez lo que ya era público:
-- negocios activos, sus servicios activos, horarios y horas ocupadas (sin decir de quién son).
--
-- No expone nada nuevo: ni ids de dueños, ni nombres, teléfonos o notas de clientes.
-- También agrega una marca para los negocios de demostración, para que la app lo diga siempre y nadie los
-- confunda con un local real. Solo la puede cambiar el admin (así son las políticas de businesses).
alter table public.businesses add column if not exists is_demo boolean not null default false;
comment on column public.businesses.is_demo is 'Negocio ficticio de demostración: la app lo etiqueta y avisa al reservar.';

create or replace function public.get_public_catalog(p_days integer default 15)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with active_services as (
    select s.id, s.business_id, s.name, s.price, s.slot_duration_minutes, s.is_roofed, s.created_at
      from public.services s
      join public.businesses b on b.id = s.business_id
     where s.is_active and b.is_active
  ),
  -- Siete posiciones por servicio (0 = domingo): [apertura, cierre] en minutos, o null si cierra.
  hours as (
    select a.id as service_id,
           jsonb_agg(
             case
               when h.is_closed or h.open_time is null or h.close_time is null then null
               else jsonb_build_array(
                 (extract(epoch from h.open_time) / 60)::integer,
                 (extract(epoch from h.close_time) / 60)::integer
               )
             end
             order by d.dow
           ) as week
      from active_services a
      cross join generate_series(0, 6) as d(dow)
      left join public.schedules h on h.service_id = a.id and h.day_of_week = d.dow
     group by a.id
  ),
  service_list as (
    select a.business_id,
           jsonb_agg(
             jsonb_build_object(
               'id', a.id,
               'name', a.name,
               'price', a.price,
               'minutes', a.slot_duration_minutes,
               'roofed', a.is_roofed,
               'week', h.week
             )
             order by a.created_at, a.price, a.id
           ) as services
      from active_services a
      join hours h on h.service_id = a.id
     group by a.business_id
  ),
  recent as (
    select a.business_id, count(*)::integer as total
      from public.bookings k
      join active_services a on a.id = k.service_id
     where k.status in ('pending', 'confirmed')
       and k.created_at >= now() - interval '30 days'
     group by a.business_id
  )
  select jsonb_build_object(
    'at', (extract(epoch from now()) * 1000)::bigint,
    'businesses', coalesce((
      select jsonb_agg(
               jsonb_build_object(
                 'id', b.id,
                 'name', b.name,
                 'zone', b.zone,
                 'category', b.category,
                 'cover', b.cover_image_url,
                 'amenities', coalesce(b.amenities, '[]'::jsonb),
                 'description', b.description,
                 'phone', b.phone,
                 'maps', b.maps_url,
                 'policy', b.cancellation_policy,
                 'owned', b.owner_id is not null,
                 'featuredUntil', b.featured_until,
                 'demo', b.is_demo,
                 'createdAt', b.created_at,
                 'recent', coalesce(r.total, 0),
                 'services', coalesce(l.services, '[]'::jsonb)
               )
               order by b.created_at, b.id
             )
        from public.businesses b
        left join service_list l on l.business_id = b.id
        left join recent r on r.business_id = b.id
       where b.is_active
    ), '[]'::jsonb),
    -- [servicio, inicio, fin] en segundos desde 1970: compacto y sin zona horaria que interpretar.
    'busy', coalesce((
      select jsonb_agg(jsonb_build_array(
               k.service_id,
               extract(epoch from k.start_time)::bigint,
               extract(epoch from k.end_time)::bigint
             ) order by k.start_time)
        from public.bookings k
        join active_services a on a.id = k.service_id
       where k.status in ('pending', 'confirmed', 'blocked')
         and k.end_time > now()
         and k.start_time < now() + make_interval(days => least(greatest(coalesce(p_days, 15), 1), 31))
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.get_public_catalog(integer) from public;
grant execute on function public.get_public_catalog(integer) to anon, authenticated, service_role;

-- Índices para las búsquedas que se repiten en cada carga.
create index if not exists services_business_id_idx on public.services (business_id);
create index if not exists bookings_service_time_idx on public.bookings (service_id, start_time) where status <> 'cancelled';
create index if not exists bookings_customer_id_idx on public.bookings (customer_id) where customer_id is not null;
create index if not exists businesses_owner_id_idx on public.businesses (owner_id) where owner_id is not null;
