-- Decisión del propietario (29/11/2026, ítem 33) · «Cómo llegar» en la agenda
-- pública sale de un campo de dirección de la iglesia, cargado una vez en los
-- ajustes. Migración aditiva.
--
-- · organizations.address: texto opcional de hasta 200 caracteres.
-- · set_church_address(org, address): solo Administración; recorta, y un texto
--   vacío borra la dirección. Es la única puerta de escritura pensada para la
--   pantalla; la política edit_org ya existente sigue valiendo para Administración.
-- · public_meeting_place(meeting): la dirección de la iglesia de una reunión
--   PUBLICADA (misma regla que public_agenda). Devuelve solo ese texto: nunca
--   borradores, nombres ni otras columnas. Es el único dato nuevo que ve el
--   anónimo.
--
-- Reversa: drop function public.public_meeting_place(uuid);
-- drop function public.set_church_address(uuid, text);
-- alter table public.organizations drop column address;
alter table public.organizations
  add column address text check (address is null or char_length(address) <= 200);

create function public.set_church_address(p_org uuid, p_address text) returns void
language plpgsql security definer set search_path = '' as $$
declare clean text := nullif(btrim(p_address), '');
begin
  if auth.uid() is null or not private.can(p_org, 'administer') then
    raise exception 'Forbidden';
  end if;
  if clean is not null and char_length(clean) > 200 then
    raise exception 'La dirección es demasiado larga';
  end if;
  update public.organizations set address = clean where id = p_org;
end $$;
revoke all on function public.set_church_address(uuid, text) from public, anon;
grant execute on function public.set_church_address(uuid, text) to authenticated;

create function public.public_meeting_place(p_meeting uuid) returns text
language sql stable security definer set search_path = '' as $$
  select o.address
    from public.meetings m
    join public.meeting_revisions r on r.id = m.published_revision_id and r.meeting_id = m.id
    join public.organizations o on o.id = m.org_id
   where m.id = p_meeting and m.status = 'published' and r.published_at is not null
$$;
revoke all on function public.public_meeting_place(uuid) from public;
grant execute on function public.public_meeting_place(uuid) to anon, authenticated;
