-- "Borrar mis datos de la nube" (ADR 0034).
--
-- Cada persona puede borrar su propio usuario de Supabase. Al borrar la fila
-- de auth.users, Postgres borra en cascada sus personajes y marcas de borrado
-- (la clave foránea de `characters` tiene `on delete cascade`) y Supabase sus
-- identidades (Google) y sesiones.
--
-- `security definer`: la función corre con los permisos de quien la creó
-- (postgres), porque un usuario normal no puede tocar auth.users. Por eso
-- solo borra `auth.uid()`, el usuario que hace la llamada: nunca recibe un id
-- como parámetro, así nadie puede pedir borrar a otro.
create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  delete from auth.users where id = caller;
end;
$$;

-- Por defecto Postgres deja ejecutar funciones a todos (`public`). Solo los
-- usuarios con sesión (anónimos incluidos) pueden llamarla.
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
