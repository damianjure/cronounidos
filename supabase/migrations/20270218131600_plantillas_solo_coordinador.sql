-- Meeting templates are written only by Admin and the Coordinador (owner
-- decision 26/12/2026): the same rule as the general usual meetings
-- (`private.manages_general_bases`). An Integrante de Coordinación keeps reading
-- them, to choose one in «Nueva reunión». Activity templates do not change.
-- Reverse: recreate the six policies with private.can(org_id,'plan').
do $$
declare t text;
begin
  foreach t in array array['meeting_templates', 'template_area_tasks'] loop
    execute format('drop policy if exists insert_rows on public.%I', t);
    execute format('drop policy if exists update_rows on public.%I', t);
    execute format('drop policy if exists delete_rows on public.%I', t);
    execute format('create policy insert_rows on public.%I for insert to authenticated with check (private.manages_general_bases(org_id))', t);
    execute format('create policy update_rows on public.%I for update to authenticated using (private.manages_general_bases(org_id)) with check (private.manages_general_bases(org_id))', t);
    execute format('create policy delete_rows on public.%I for delete to authenticated using (private.manages_general_bases(org_id))', t);
  end loop;
end $$;
