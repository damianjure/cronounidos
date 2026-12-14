-- Owner decision (14/12/2026), partial replacement of «aceptación por equipo
-- siempre» (12/11/2026): whoever creates the account from the invitation is in
-- the teams of that same invitation without a second «Aceptar». An account that
-- already existed is still asked, and so is every other pending offer.
--
-- «Created from the invitation» = the account had no access yet and its invite
-- email (auth.users.invited_at) is the one of this request's send
-- (attempted_at; 2 minutes of clock slack). An older invitation that was
-- cancelled or expired does not count. The join goes through
-- respond_invitation_offer, so every check of a manual «Aceptar» applies; one
-- that fails stays pending and is asked in Inicio, without blocking the entry.
-- invited_at is read through to_jsonb because the schema tests' auth.users
-- stand-in does not have the column.
do $do$
declare fid oid; def text;
  old_text constant text := $a$    perform private.approve_directory_request(r.org_id, r.id, 'invitation', r.created_by);
$a$;
  new_text constant text := $a$    perform private.approve_directory_request(r.org_id, r.id, 'invitation', r.created_by);
    if exists(select 1 from auth.users a where a.id = auth.uid()
                and (to_jsonb(a) ->> 'invited_at')::timestamptz >= r.attempted_at - interval '2 minutes') then
      for offer in select id from public.invitation_team_offers
                    where request_id = r.id and user_id = auth.uid() and status = 'pending' order by id loop
        begin
          perform public.respond_invitation_offer(offer, true);
        exception when others then
          raise warning 'invitation offer % left pending: %', offer, sqlstate;
        end;
      end loop;
    end if;
$a$;
begin
  select p.oid into fid from pg_catalog.pg_proc p
    join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'claim_my_invitation' and p.pronargs = 0;
  if fid is null then raise exception 'claim_my_invitation: function not found'; end if;
  def := pg_catalog.pg_get_functiondef(fid);
  if (length(def) - length(replace(def, old_text, ''))) <> length(old_text)
     or position('has_access boolean;' in def) = 0 then
    raise exception 'claim_my_invitation: anchor must appear exactly once';
  end if;
  def := replace(def, old_text, new_text);
  def := replace(def, 'has_access boolean;', 'has_access boolean; offer uuid;');
  execute def;
end
$do$;
