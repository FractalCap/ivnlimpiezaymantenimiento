-- =====================================================================
--  IVN Limpieza y Mantención · Reseñas de clientes
--  Ejecuta primero supabase-setup.sql (solo la primera vez).
--  Después pega TODO este archivo en Supabase → SQL Editor → New query → Run.
--  Se puede ejecutar más de una vez: no borra las reseñas.
-- =====================================================================

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  visitor_id uuid not null unique,          -- una reseña por persona (por navegador)
  name text not null check (char_length(name) between 2 and 60),
  rating smallint not null check (rating between 1 and 5),
  comment text not null check (char_length(comment) between 5 and 600),
  visible boolean not null default true     -- se puede ocultar desde el panel
);

create index if not exists reviews_created_at_idx on public.reviews (created_at desc);

-- ---------------------------------------------------------------------
-- Seguridad: todos leen las visibles; solo el administrador oculta o borra.
-- El código del visitante (visitor_id) no se puede leer desde la web.
-- ---------------------------------------------------------------------
alter table public.reviews enable row level security;

drop policy if exists "resenas_lectura" on public.reviews;
create policy "resenas_lectura" on public.reviews
  for select to anon, authenticated using (visible or public.is_admin());

drop policy if exists "resenas_ocultar_admin" on public.reviews;
create policy "resenas_ocultar_admin" on public.reviews
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "resenas_borrar_admin" on public.reviews;
create policy "resenas_borrar_admin" on public.reviews
  for delete to authenticated using (public.is_admin());

revoke all on public.reviews from anon, authenticated;
grant select (id, created_at, name, rating, comment, visible) on public.reviews to anon, authenticated;
grant update (visible) on public.reviews to authenticated;
grant delete on public.reviews to authenticated;

-- ---------------------------------------------------------------------
-- Agregar una reseña: es la única forma de escribir en la tabla.
-- ---------------------------------------------------------------------
create or replace function public.add_review(p_visitor uuid, p_name text, p_rating integer, p_comment text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_comment text := trim(regexp_replace(coalesce(p_comment, ''), '\s+', ' ', 'g'));
  v_id uuid;
begin
  if p_visitor is null
     or char_length(v_name) not between 2 and 60
     or char_length(v_comment) not between 5 and 600
     or p_rating is null or p_rating not between 1 and 5 then
    raise exception 'datos_invalidos';
  end if;

  -- Sin enlaces, para evitar publicidad
  if (v_name || ' ' || v_comment) ~* '(https?://|www\.)' then
    raise exception 'sin_enlaces';
  end if;

  if exists (select 1 from public.reviews where visitor_id = p_visitor) then
    raise exception 'ya_existe';
  end if;

  -- Freno contra robots: máximo 20 reseñas por hora en todo el sitio
  if (select count(*) from public.reviews where created_at > now() - interval '1 hour') >= 20 then
    raise exception 'muchas_resenas';
  end if;

  insert into public.reviews (visitor_id, name, rating, comment)
  values (p_visitor, v_name, p_rating, v_comment)
  returning id into v_id;

  return v_id;
exception
  when unique_violation then
    raise exception 'ya_existe';
end;
$$;

revoke all on function public.add_review(uuid, text, integer, text) from public;
grant execute on function public.add_review(uuid, text, integer, text) to anon, authenticated;

-- Avisa a Supabase que hay una tabla y una función nuevas
notify pgrst, 'reload schema';
