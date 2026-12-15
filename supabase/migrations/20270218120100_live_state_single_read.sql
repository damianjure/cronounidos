-- Una sola lectura para la pantalla en vivo. Hasta acá cada sincronización
-- hacía hasta 7 llamadas seguidas desde cada dispositivo (snapshot, pedido de
-- interrupción, cambios pendientes, opciones para reanudar, relevo, control y
-- «¿puedo tomar el control?»). Esta función hace las mismas llamadas, con las
-- mismas condiciones que aplicaba el cliente, en una sola ida y vuelta.
--
-- Es security invoker: corre con la sesión de quien llama, así que cada función
-- que usa aplica sus propios permisos exactamente como antes. No agrega acceso.
-- Si el snapshot falla (sin permiso, reunión inexistente), el error sube igual
-- que antes; si falla una lectura secundaria, esa parte vuelve en null, que es
-- lo que el cliente ya hacía con cada error aislado.
create function public.get_live_state(p_meeting uuid) returns jsonb
language plpgsql volatile security invoker set search_path = '' as $$
declare
  v_snapshot jsonb := public.get_live_snapshot(p_meeting);
  v_status text := v_snapshot->>'status';
  v_operate boolean := coalesce((v_snapshot->>'canOperate')::boolean, false);
  v_lead boolean := coalesce((v_snapshot->>'canLead')::boolean, false);
  v_interruption jsonb;
  v_pending jsonb;
  v_resume jsonb;
  v_relay jsonb;
  v_control jsonb;
  v_can_take boolean;
begin
  if v_status = 'running' then
    begin
      v_interruption := public.get_live_interruption(p_meeting);
    exception when others then
      v_interruption := null;
    end;
  end if;

  if v_operate and v_status in ('running', 'interrupted') then
    begin
      v_pending := public.get_live_pending_changes(p_meeting);
    exception when others then
      v_pending := null;
    end;
  end if;

  if v_lead and v_status = 'interrupted' then
    begin
      v_resume := public.get_live_resume_options(p_meeting);
    exception when others then
      v_resume := null;
    end;
  end if;

  begin
    v_relay := public.get_live_relay(p_meeting);
  exception when others then
    v_relay := null;
  end;
  -- Sin relevo legible queda el estado de control simple, como en el cliente.
  if v_relay is null then
    begin
      v_control := public.get_live_control(p_meeting);
    exception when others then
      v_control := null;
    end;
  end if;

  if v_operate and v_status in ('running', 'ready') then
    begin
      v_can_take := public.live_can_take_control(p_meeting);
    exception when others then
      v_can_take := null;
    end;
  end if;

  return jsonb_build_object(
    'snapshot', v_snapshot,
    'interruption', v_interruption,
    'pendingChanges', v_pending,
    'resumeOptions', v_resume,
    'relay', v_relay,
    'control', v_control,
    'canTake', v_can_take
  );
end $$;
revoke all on function public.get_live_state(uuid) from public, anon;
grant execute on function public.get_live_state(uuid) to authenticated;
