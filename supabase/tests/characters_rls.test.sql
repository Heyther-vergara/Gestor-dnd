-- Prueba de Row Level Security de `characters` y de `delete_my_account()`
-- (ADR 0037). Corre en CI contra un Supabase local con `supabase test db`,
-- con las mismas migraciones que producción.
--
-- Cómo simula a cada persona: PostgREST hace lo mismo en cada petición. Cambia
-- al rol `authenticated` (o `anon` si no hay sesión) y deja el token en
-- `request.jwt.claims`; `auth.uid()` lee el `sub` de ahí.
--
-- Todo corre dentro de una transacción que al final se deshace: no deja datos.
begin;

create extension if not exists pgtap with schema extensions;

select plan(22);

-- Dos personas anónimas, Ana y Bruno, creadas como lo hace Supabase Auth.
insert into auth.users (id, aud, role, is_anonymous)
values
  ('00000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', true),
  ('00000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', true);

-- Un personaje válido: el sobre { version, savedAt, character } que guarda la app.
create function pg_temp.envelope(name text) returns jsonb
language sql as $$
  select jsonb_build_object('version', 1, 'savedAt', '2026-12-03T00:00:00Z',
    'character', jsonb_build_object('name', name))
$$;

create function pg_temp.act_as(who uuid) returns void
language plpgsql as $$
begin
  if who is null then
    perform set_config('role', 'anon', true);
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  else
    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims',
      json_build_object('sub', who, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  end if;
end;
$$;

-- ── Ana guarda un personaje ────────────────────────────────────────────────
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');

select lives_ok(
  $$ insert into public.characters (character_id, data)
     values ('ana-1', pg_temp.envelope('Thorga')) $$,
  'Ana puede guardar su personaje');

select is(
  (select user_id from public.characters where character_id = 'ana-1'),
  '00000000-0000-0000-0000-00000000000a'::uuid,
  'el dueño queda puesto solo (auth.uid() por defecto)');

select throws_ok(
  $$ insert into public.characters (user_id, character_id, data)
     values ('00000000-0000-0000-0000-00000000000b', 'falso', pg_temp.envelope('X')) $$,
  '42501', null,
  'Ana no puede guardar un personaje a nombre de Bruno');

-- ── Bruno no ve ni toca lo de Ana ──────────────────────────────────────────
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');

select is_empty(
  $$ select 1 from public.characters where character_id = 'ana-1' $$,
  'Bruno no ve el personaje de Ana');

select lives_ok(
  $$ insert into public.characters (character_id, data)
     values ('bruno-1', pg_temp.envelope('Bruno')) $$,
  'Bruno puede guardar el suyo');

select results_eq(
  $$ select character_id from public.characters $$,
  $$ values ('bruno-1') $$,
  'Bruno solo ve sus personajes');

-- UPDATE y DELETE sobre filas ajenas no fallan: simplemente no las encuentran.
select is_empty(
  $$ update public.characters set data = pg_temp.envelope('Robado')
     where character_id = 'ana-1' returning 1 $$,
  'Bruno no puede editar el personaje de Ana');

select is_empty(
  $$ delete from public.characters where character_id = 'ana-1' returning 1 $$,
  'Bruno no puede borrar el personaje de Ana');

select throws_ok(
  $$ update public.characters
     set user_id = '00000000-0000-0000-0000-00000000000a'
     where character_id = 'bruno-1' $$,
  '42501', null,
  'Bruno no puede pasarle su personaje a Ana');

-- ── Sin sesión no hay nada ─────────────────────────────────────────────────
select pg_temp.act_as(null);

select throws_ok(
  $$ select 1 from public.characters $$,
  '42501', null,
  'sin sesión no se puede leer la tabla');

select throws_ok(
  $$ insert into public.characters (user_id, character_id, data)
     values ('00000000-0000-0000-0000-00000000000a', 'anon', pg_temp.envelope('X')) $$,
  '42501', null,
  'sin sesión no se puede escribir');

select throws_ok(
  $$ select public.delete_my_account() $$,
  '42501', null,
  'sin sesión no se puede llamar a delete_my_account()');

-- ── Ana sigue intacta ──────────────────────────────────────────────────────
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');

select is(
  (select data->'character'->>'name' from public.characters where character_id = 'ana-1'),
  'Thorga',
  'el personaje de Ana no cambió');

-- ── Topes de tamaño (ADR 0023) ─────────────────────────────────────────────
select throws_ok(
  $$ insert into public.characters (character_id, data)
     values (repeat('x', 65), pg_temp.envelope('X')) $$,
  '23514', null,
  'la base rechaza un id de más de 64 caracteres');

select throws_ok(
  $$ insert into public.characters (character_id, data)
     values ('gigante', jsonb_build_object('relleno', repeat('x', 300000))) $$,
  '23514', null,
  'la base rechaza un personaje de más de 256 KB');

-- ── Un personaje borrado no revive (ADR 0029 de borrado, migración 20261201) ─
select lives_ok(
  $$ update public.characters set data = null where character_id = 'ana-1' $$,
  'Ana borra su personaje (queda una marca sin datos)');

select ok(
  (select data is null and deleted_at is not null
   from public.characters where character_id = 'ana-1'),
  'la marca de borrado no guarda datos');

select throws_ok(
  $$ update public.characters set data = pg_temp.envelope('Zombi')
     where character_id = 'ana-1' $$,
  'PT409', 'character_deleted',
  'un guardado viejo no puede revivir el personaje borrado');

select is_empty(
  $$ delete from public.characters where character_id = 'ana-1' returning 1 $$,
  'la marca de borrado no se puede quitar');

-- ── delete_my_account() borra solo a quien la llama (ADR 0034) ─────────────
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');

select lives_ok(
  $$ select public.delete_my_account() $$,
  'Bruno borra su cuenta');

reset role;

select is_empty(
  $$ select 1 from public.characters
     where user_id = '00000000-0000-0000-0000-00000000000b' $$,
  'los personajes de Bruno se borraron en cascada');

select results_eq(
  $$ select id from auth.users
     where id in ('00000000-0000-0000-0000-00000000000a',
                  '00000000-0000-0000-0000-00000000000b') $$,
  $$ values ('00000000-0000-0000-0000-00000000000a'::uuid) $$,
  'la cuenta de Ana sigue ahí');

select * from finish();
rollback;
