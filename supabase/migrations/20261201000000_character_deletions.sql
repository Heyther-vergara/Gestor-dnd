alter table public.characters
  alter column data drop not null,
  add column deleted_at timestamptz,
  add constraint characters_data_or_deletion
    check ((data is null) = (deleted_at is not null));

-- A concurrent upsert takes the same row lock as the deletion.
create function public.protect_character_deletion()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if old.deleted_at is not null then
      if new.data is not null then
        raise sqlstate 'PT409' using message = 'character_deleted';
      end if;
      return old;
    end if;
  end if;

  if new.data is null then
    new.deleted_at := statement_timestamp();
  end if;
  return new;
end;
$$;

create trigger protect_character_deletion
  before insert or update on public.characters
  for each row execute function public.protect_character_deletion();

-- The sample sheet reset can remove an active snapshot. It cannot remove
-- a deletion marker. The account foreign key still cascades on account deletion.
alter policy "Borrar mis personajes" on public.characters
  using ((select auth.uid()) = user_id and deleted_at is null);
