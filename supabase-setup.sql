-- =====================================================================
--  IVN Limpieza y Mantención · Base de datos para Supabase
--  Pega TODO este archivo en Supabase → SQL Editor → New query → Run.
--  Se puede ejecutar más de una vez sin romper nada.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. Administradores del panel
-- ---------------------------------------------------------------------
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ---------------------------------------------------------------------
-- 2. Ajustes generales del sitio (una sola fila)
-- ---------------------------------------------------------------------
create table if not exists public.settings (
  id integer primary key default 1 check (id = 1),
  whatsapp text not null default '',
  whatsapp_message text not null default 'Hola IVN Limpieza, quiero cotizar un servicio de aseo.',
  city text not null default '',
  comunas text not null default '',
  logo_url text,
  hero_image_url text,
  updated_at timestamptz not null default now()
);

-- Textos y correo editables desde el panel (si la tabla ya existía, solo agrega lo que falta)
alter table public.settings add column if not exists email text not null default 'ivn.valdivia@gmail.com';
alter table public.settings add column if not exists about text not null default 'Una empresa comprometida con la limpieza, el orden y la calidad, brindando confianza y satisfacción en cada servicio.';
alter table public.settings add column if not exists mission text not null default 'Brindar servicios de limpieza y mantención con responsabilidad, dedicación y calidad, creando espacios limpios, ordenados y agradables.';
alter table public.settings add column if not exists vision text not null default 'Ser una empresa reconocida por su trabajo, excelencia, confianza y compromiso, creciendo junto a las necesidades de nuestros clientes.';

insert into public.settings (id, whatsapp, city, comunas)
values (1, '56973789211', 'Talca', 'Talca y alrededores')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- 3. Servicios: precios e imágenes que se editan desde el panel
-- ---------------------------------------------------------------------
create table if not exists public.services (
  slug text primary key,
  name text not null,
  kind text not null,
  price integer check (price is null or (price >= 0 and price <= 100000000)),
  price_prefix text not null default 'Desde',
  price_suffix text not null default '',
  image_url text,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.services add column if not exists description text not null default '';
alter table public.services add column if not exists visible boolean not null default true;

alter table public.services drop constraint if exists services_kind_check;
alter table public.services add constraint services_kind_check
  check (kind in ('principal', 'area', 'plan', 'extra'));

insert into public.services (slug, name, kind, sort_order) values
  ('limpieza-rapida',   'Limpieza rápida',    'principal', 1),
  ('limpieza-profunda', 'Limpieza profunda',  'principal', 2),
  ('bano',              'Baño',               'area', 10),
  ('cocina',            'Cocina',             'area', 11),
  ('dormitorio',        'Dormitorio',         'area', 12),
  ('vidrios-ventanas',  'Vidrios y ventanas', 'area', 13),
  ('terraza',           'Terraza',            'area', 14),
  ('logia',             'Logia',              'area', 15),
  ('despensa',          'Despensa',           'area', 16)
on conflict (slug) do nothing;

-- Planes para el hogar (incluyen cocina) y extras, con los valores vigentes
insert into public.services (slug, name, kind, price, price_prefix, sort_order) values
  ('plan-1', '1 baño, cocina, 1 y 2 dormitorios',  'plan', 30000, '', 20),
  ('plan-2', '2 baños, cocina, 2 y 3 dormitorios', 'plan', 36000, '', 21),
  ('plan-3', '3 baños, cocina, 2 y 3 dormitorios', 'plan', 42000, '', 22),
  ('plan-4', '3 baños, cocina, 3 y 4 dormitorios', 'plan', 48000, '', 23),
  ('plan-5', '4 baños, cocina, 3 y 4 dormitorios', 'plan', 53000, '', 24),
  ('extra-banos',             'Baños (desinfección)',            'extra', 5000,  '', 30),
  ('extra-jacuzzi',           'Jacuzzi',                         'extra', 5000,  '', 31),
  ('extra-mascotas',          'Mascotas en el interior de la casa', 'extra', 5000, '', 32),
  ('extra-pieza',             'Pieza',                           'extra', 5000,  '', 33),
  ('extra-acumulacion',       'Acumulación',                     'extra', 5000,  '', 34),
  ('extra-dificil-acceso',    'Difícil acceso',                  'extra', 5000,  '', 35),
  ('extra-horno',             'Horno de cocina',                 'extra', null,  '', 36),
  ('extra-parrilla',          'Parrilla',                        'extra', null,  '', 37),
  ('extra-campana',           'Campana con tiempo sin limpiar',  'extra', null,  '', 38),
  ('extra-cocina-grande',     'Cocina grande',                   'extra', 5000,  '', 39),
  ('extra-logia',             'Logia',                           'extra', 5000,  '', 40),
  ('extra-sala-estar',        'Sala de estar',                   'extra', 5000,  '', 41),
  ('extra-pasillo',           'Pasillo',                         'extra', 5000,  '', 42),
  ('extra-closet',            'Orden de clóset',                 'extra', 12000, '', 43),
  ('extra-ventana',           'Ventana',                         'extra', 1000,  '', 44),
  ('extra-ventana-proteccion','Ventana con protección',          'extra', 2500,  '', 45),
  ('extra-loza',              'Lavar loza',                      'extra', 5000,  '', 46),
  ('extra-terraza',           'Terraza',                         'extra', 25000, '', 47),
  ('recargo-full',            'Limpieza full (tipos B y C, se suma al total)', 'extra', 25000, '+', 60)
on conflict (slug) do nothing;

-- Descripciones iniciales (solo se escriben si están vacías: no pisa tus cambios)
update public.services s set description = d.txt
from (values
  ('limpieza-rapida', 'Una limpieza práctica para mantener el orden y la frescura de tus espacios en el día a día. Ideal para una puesta al día general.'),
  ('limpieza-profunda', 'Una limpieza más detallada de las distintas áreas, para atender la suciedad acumulada y dejar los espacios renovados.'),
  ('bano', 'Limpieza profunda de piso, paredes con cerámica, WC, tina o jacuzzi, ventana, guardapolvos y puerta.'),
  ('cocina', 'Limpieza profunda de piso, paredes con cerámica, cocina encimera, horno, microondas, campana, exterior de muebles y superficies, guardapolvos, puerta y ventanas.'),
  ('dormitorio', 'Limpieza profunda de piso, ventanas, guardapolvos, puerta y exterior de muebles.'),
  ('vidrios-ventanas', 'Limpieza de vidrios y ventanas, según accesibilidad y condiciones del lugar.'),
  ('terraza', 'Limpieza de piso, ventanas y muebles de la terraza, según sus características.'),
  ('logia', 'Limpieza de repisas, exterior de lavadora y secadora, piso y paredes con cerámica.'),
  ('despensa', 'Limpieza interior y exterior de muebles, eliminación de productos vencidos, organización de productos, piso, pared con cerámica, puerta y ventanas.')
) as d (slug, txt)
where s.slug = d.slug and s.description = '';

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists settings_updated_at on public.settings;
create trigger settings_updated_at before update on public.settings
  for each row execute function public.set_updated_at();

drop trigger if exists services_updated_at on public.services;
create trigger services_updated_at before update on public.services
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 4. Estadísticas de visitas (anónimas: no se guarda IP ni datos personales)
-- ---------------------------------------------------------------------
create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  event text not null check (event in ('page_view', 'whatsapp_click')),
  path text check (char_length(path) <= 200),
  source text check (char_length(source) <= 40),
  referrer_host text check (char_length(referrer_host) <= 120),
  utm_source text check (char_length(utm_source) <= 100),
  utm_medium text check (char_length(utm_medium) <= 100),
  utm_campaign text check (char_length(utm_campaign) <= 100),
  device text check (device in ('mobile', 'tablet', 'desktop')),
  label text check (char_length(label) <= 80),
  visitor_id uuid,
  session_id uuid
);

create index if not exists analytics_events_created_at_idx
  on public.analytics_events (created_at desc);

-- ---------------------------------------------------------------------
-- 5. Seguridad (Row Level Security)
-- ---------------------------------------------------------------------
alter table public.admins enable row level security;
alter table public.settings enable row level security;
alter table public.services enable row level security;
alter table public.analytics_events enable row level security;

drop policy if exists "admins_ver_propio" on public.admins;
create policy "admins_ver_propio" on public.admins
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "settings_lectura_publica" on public.settings;
create policy "settings_lectura_publica" on public.settings
  for select to anon, authenticated using (true);

drop policy if exists "settings_edicion_admin" on public.settings;
create policy "settings_edicion_admin" on public.settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "services_lectura_publica" on public.services;
create policy "services_lectura_publica" on public.services
  for select to anon, authenticated using (true);

drop policy if exists "services_edicion_admin" on public.services;
create policy "services_edicion_admin" on public.services
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "services_agregar_admin" on public.services;
create policy "services_agregar_admin" on public.services
  for insert to authenticated with check (public.is_admin());

-- Solo se pueden borrar los ítems agregados desde el panel; los originales se ocultan.
drop policy if exists "services_borrar_admin" on public.services;
create policy "services_borrar_admin" on public.services
  for delete to authenticated using (public.is_admin() and slug like 'nuevo-%');

-- Cualquier visitante puede registrar una visita, pero nadie puede leerlas salvo el admin.
drop policy if exists "eventos_registrar" on public.analytics_events;
create policy "eventos_registrar" on public.analytics_events
  for insert to anon, authenticated
  with check (created_at > now() - interval '5 minutes' and created_at < now() + interval '5 minutes');

drop policy if exists "eventos_lectura_admin" on public.analytics_events;
create policy "eventos_lectura_admin" on public.analytics_events
  for select to authenticated using (public.is_admin());

grant usage on schema public to anon, authenticated;
grant select on public.settings, public.services to anon, authenticated;
grant update on public.settings, public.services to authenticated;
grant insert, delete on public.services to authenticated;
grant insert on public.analytics_events to anon, authenticated;
grant select on public.analytics_events to authenticated;
grant select on public.admins to authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------------------------------------------------------------------
-- 6. Resumen de estadísticas para el panel (solo administradores)
-- ---------------------------------------------------------------------
create or replace function public.get_stats(p_days integer default 30)
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_days integer := greatest(1, least(coalesce(p_days, 30), 366));
  v_today date := (now() at time zone 'America/Santiago')::date;
  v_start date := v_today - (v_days - 1);
  v_from timestamptz := (v_start::timestamp at time zone 'America/Santiago');
  v_prev_from timestamptz := ((v_start - v_days)::timestamp at time zone 'America/Santiago');
  v_result json;
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  with cur as (
    select * from public.analytics_events where created_at >= v_from
  ),
  prev as (
    select * from public.analytics_events where created_at >= v_prev_from and created_at < v_from
  )
  select json_build_object(
    'days', v_days,
    'views', (select count(*) from cur where event = 'page_view'),
    'visitors', (select count(distinct visitor_id) from cur where event = 'page_view'),
    'clicks', (select count(*) from cur where event = 'whatsapp_click'),
    'views_prev', (select count(*) from prev where event = 'page_view'),
    'visitors_prev', (select count(distinct visitor_id) from prev where event = 'page_view'),
    'clicks_prev', (select count(*) from prev where event = 'whatsapp_click'),
    'by_day', (
      select coalesce(json_agg(json_build_object(
               'day', to_char(g.d, 'YYYY-MM-DD'),
               'views', coalesce(x.views, 0),
               'visitors', coalesce(x.visitors, 0),
               'clicks', coalesce(x.clicks, 0)) order by g.d), '[]'::json)
      from generate_series(v_start::timestamp, v_today::timestamp, interval '1 day') as g(d)
      left join (
        select (created_at at time zone 'America/Santiago')::date as day,
               count(*) filter (where event = 'page_view') as views,
               count(distinct visitor_id) filter (where event = 'page_view') as visitors,
               count(*) filter (where event = 'whatsapp_click') as clicks
        from cur
        group by 1
      ) x on x.day = g.d::date
    ),
    'by_source', (
      select coalesce(json_agg(s order by s.views desc, s.clicks desc), '[]'::json)
      from (
        select coalesce(nullif(source, ''), 'directo') as source,
               count(*) filter (where event = 'page_view') as views,
               count(distinct visitor_id) filter (where event = 'page_view') as visitors,
               count(*) filter (where event = 'whatsapp_click') as clicks
        from cur
        group by 1
      ) s
    ),
    'by_page', (
      select coalesce(json_agg(p order by p.views desc), '[]'::json)
      from (
        select coalesce(nullif(path, ''), '/') as path, count(*) as views
        from cur where event = 'page_view'
        group by 1 order by 2 desc limit 10
      ) p
    ),
    'by_device', (
      select coalesce(json_agg(dv order by dv.views desc), '[]'::json)
      from (
        select coalesce(device, 'desktop') as device, count(*) as views
        from cur where event = 'page_view'
        group by 1
      ) dv
    ),
    'by_campaign', (
      select coalesce(json_agg(c order by c.views desc, c.clicks desc), '[]'::json)
      from (
        select utm_campaign as campaign,
               coalesce(max(source), '') as source,
               count(*) filter (where event = 'page_view') as views,
               count(*) filter (where event = 'whatsapp_click') as clicks
        from cur
        where coalesce(utm_campaign, '') <> ''
        group by 1 order by 3 desc limit 10
      ) c
    ),
    'by_button', (
      select coalesce(json_agg(b order by b.clicks desc), '[]'::json)
      from (
        select coalesce(nullif(label, ''), 'Sin nombre') as label, count(*) as clicks
        from cur where event = 'whatsapp_click'
        group by 1 order by 2 desc limit 10
      ) b
    )
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.get_stats(integer) from public, anon;
grant execute on function public.get_stats(integer) to authenticated;

-- ---------------------------------------------------------------------
-- 7. Carpeta de imágenes (Storage): lectura pública, subida solo admin
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('site-images', 'site-images', true)
on conflict (id) do update set public = true;

drop policy if exists "imagenes_lectura_publica" on storage.objects;
create policy "imagenes_lectura_publica" on storage.objects
  for select using (bucket_id = 'site-images');

drop policy if exists "imagenes_subir_admin" on storage.objects;
create policy "imagenes_subir_admin" on storage.objects
  for insert to authenticated with check (bucket_id = 'site-images' and public.is_admin());

drop policy if exists "imagenes_editar_admin" on storage.objects;
create policy "imagenes_editar_admin" on storage.objects
  for update to authenticated using (bucket_id = 'site-images' and public.is_admin());

drop policy if exists "imagenes_borrar_admin" on storage.objects;
create policy "imagenes_borrar_admin" on storage.objects
  for delete to authenticated using (bucket_id = 'site-images' and public.is_admin());

-- =====================================================================
--  ÚLTIMO PASO (después de crear tu usuario en Authentication → Users):
--  cambia el correo y ejecuta solo esta línea para darte acceso al panel.
-- =====================================================================
-- insert into public.admins (user_id)
-- select id from auth.users where email = 'tu-correo@ejemplo.cl'
-- on conflict (user_id) do nothing;
