import { readdirSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DB_ERRORS } from "@/lib/db-errors";
import { World, U, id, org } from "../helpers/access-world";

// Contrato entre `DB_ERRORS` y el esquema FINAL (todas las migraciones): cada
// `raise exception` de un texto registrado lleva su código. Si una migración
// futura copia un cuerpo viejo, sin `errcode`, esto falla.
const migration = readdirSync("supabase/migrations").find((f) =>
  f.endsWith("_codigos_error_estables.sql"),
);

type Fn = {
  sig: string;
  def: string;
  definer: boolean;
  config: string | null;
  acl: string | null;
  owner: string;
};

async function functions(w: World): Promise<Fn[]> {
  const { rows } = await w.db.query<Fn>(
    `select p.oid::regprocedure::text sig, pg_get_functiondef(p.oid) def,
            p.prosecdef definer, p.proconfig::text config, p.proacl::text acl,
            pg_get_userbyid(p.proowner) owner
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname in ('public','private') and p.prokind = 'f'
      order by 1`,
  );
  return rows;
}

const codeByMessage = new Map<string, string>(
  Object.values(DB_ERRORS).flatMap((e) =>
    e.messages.map((m) => [m, e.code] as [string, string]),
  ),
);

/** Los `raise exception '<texto registrado>'` que no llevan su código. */
function uncoded(fns: Fn[]) {
  const bad: string[] = [];
  for (const { sig, def } of fns)
    for (const [, message, rest] of def.matchAll(
      /raise\s+exception\s+'((?:[^']|'')*)'([^;]*);/gi,
    )) {
      const code = codeByMessage.get(message);
      if (code && !new RegExp(`errcode\\s*=\\s*'${code}'`, "i").test(rest))
        bad.push(`${sig}: '${message}' sin ${code}`);
    }
  return bad;
}

/** Quita lo único que la migración puede cambiar, para comparar el resto. */
function withoutCodes(def: string) {
  return def
    .replace(/\s+using\s+errcode\s*=\s*'[^']*'\s*;/gi, ";")
    .replace(/errcode\s*=\s*'[^']*'\s*,\s*/gi, "")
    .replace(
      /when\s+(raise_exception|insufficient_privilege|sqlstate\s+'CU\d{3}')\s+then/gi,
      "when <refusal> then",
    );
}

let before: Fn[];
let w: World;
let after: Fn[];
beforeAll(async () => {
  const old = await World.create(0, migration);
  before = await functions(old);
  await old.db.close();
  w = await World.create();
  after = await functions(w);
}, 120_000);
afterAll(() => w?.db.close());

describe("esquema final", () => {
  it("ninguna función emite un texto registrado sin su código", () => {
    expect(uncoded(after)).toEqual([]);
  });

  it("no hay códigos CU fuera de la tabla", () => {
    const known = new Set<string>(Object.values(DB_ERRORS).map((e) => e.code));
    const used = after.flatMap(({ def }) =>
      [...def.matchAll(/'(CU\d{3})'/g)].map((m) => m[1]),
    );
    expect([...new Set(used)].filter((c) => !known.has(c))).toEqual([]);
  });

  it("cada texto de la tabla existe en alguna función (no hay entradas muertas)", () => {
    const all = after.map((f) => f.def).join("\n");
    expect(
      [...codeByMessage.keys()].filter(
        (m) => !all.includes(`raise exception '${m}'`),
      ),
    ).toEqual([]);
  });

  it("lista cerrada de funciones que atrapan un rechazo de otra", () => {
    const handlers = after.flatMap(({ sig, def }) =>
      [
        ...def.matchAll(
          /when\s+(raise_exception|insufficient_privilege|sqlstate\s+'[^']+')\s+then/gi,
        ),
      ].map((m) => `${sig.split("(")[0]}: ${m[1]}`),
    );
    expect(handlers.sort()).toEqual([
      "create_meeting_whole: sqlstate 'CR001'",
      "private.copy_meeting_staffing: sqlstate 'CU101'",
      "private.copy_meeting_staffing: sqlstate 'P0900'",
      "private.load_position: sqlstate 'CU101'",
      "private.load_position: sqlstate 'P0900'",
      "repertoire_song_counts: insufficient_privilege",
      `save_usual_meeting: sqlstate '${DB_ERRORS.invalidTeam.code}'`,
    ]);
  });
});

// Migraciones posteriores que cambian la firma de una función o la agregan
// (biblioteca: «sin enlaces»): no son parte de lo que esta migración tocó.
const reshapedLater = [
  "search_song_library",
  "library_song_gaps",
  // asignar_solo_responsable_en_equipos_con_responsable: helpers nuevos y
  // funciones cuya regla de asignar ahora pregunta por el equipo.
  "team_has_responsible",
  "user_in_team",
  "user_exempt_from_team_rule",
  "can_assign_in_team",
  "staff_meeting_position",
  "decide_swap",
  "request_swap",
  "get_meeting_staffing",
  // puestos_vacios_del_borrador y lidera_hoy_deducido: función nueva y
  // función cuyo cuerpo ahora deduce quién lidera.
  "list_my_open_posts",
  "participation_leads",
  // Indicaciones en vivo: agrega `private.serves_in_live` y reescribe el cuerpo.
  "serves_in_live",
  "get_live_snapshot",
  // Simplificar por rol: el ensayo privado no se informa fuera de su público.
  "team_stepped_down",
  // Dejar el equipo no es responder «No puedo»: función nueva y dos lecturas.
  "left_with_team",
  "get_block_staffing",
  "remove_team_member",
  "notify_unavailable_response",
  "admin_report",
  "action_history",
  // «Te toca» con la hora del turno: agrega una columna al retorno.
  "my_assignment_calendar",
  // Notas: quién la lee, última respuesta en la lista y equipo de cada candidato.
  "list_team_notes",
  "open_team_note",
  "team_note_candidates",
  // Notas de equipo: la condición de estado de quién lee y de cuándo pierde acceso.
  "note_readers",
  "note_access_on_confirmation",
  // El Responsable lee siempre las notas y los mensajes en vivo a su equipo.
  "note_lead_reads",
  "note_access_on_lead_end",
  "team_note_reach",
  "live_message_leads",
  // Pedido de un puesto: al Responsable, y abierto mientras el puesto esté vacío.
  "request_audience",
  "request_user_reads",
  "request_answer_stands",
  "request_outcome",
  "request_notice",
  // Un pedido o una invitación necesita a alguien que lo reciba.
  "team_accounts",
  "team_reach",
  // Un pedido de una reunión privada llega solo a quien puede abrirla.
  "request_team_accounts",
  "request_reach",
  "create_request",
  "invite_team_to_rehearsal",
  "request_position",
  "answer_request",
  "list_requests",
  "notify_request_covered",
  "prune_request_notices",
  "request_notices_on_leave",
  "guard_led_team",
  "request_notices_on_change",
  "request_post_removed",
  "live_message_teams",
  "send_live_message",
  // Diapositivas del mensaje para Multimedia: tres funciones nuevas.
  "set_message_slides_shared",
  "list_message_slides_marks",
  "get_message_slides",
  // El Pastor carga el mensaje que predica: cinco funciones nuevas.
  "open_church_meeting",
  "message_used_elsewhere",
  "preaches_message",
  "my_meeting_messages",
  "save_my_message",
  // El Pastor renombra la actividad de su mensaje: excepción acotada al nombre.
  "freeze_block",
  // Simplificar por rol: quien pregunta no se pregunta a sí mismo; el tablero dice quién tiene cuenta.
  "request_availability",
  "team_availability",
  // Elegir qué correos llegan: preferencias nuevas y los dos reclamos de envío.
  "mail_muted",
  "my_mail_muted",
  "set_my_mail_muted",
  "claim_assignment_emails",
  "claim_feedback_emails",
  // Cola de correos sin reunión: funciones nuevas, y `set_my_mail_muted` valida
  // contra la lista de tipos registrados.
  "mail_daily_limit",
  "mail_sent_today",
  "mail_quiet",
  "mail_quiet_now",
  "mutable_mail_kinds",
  // Avisos tanda 2: a qué interruptor de Mi cuenta pertenece cada correo.
  "mail_topic",
  "enqueue_mail",
  "claim_mail_emails",
  "finish_mail_email",
  // El despachador del cron también despierta al worker por esta cola.
  "kick_feedback_email_worker",
  // Tanda 2: correos de cuenta aprobada y de Google conectado.
  "queue_account_approved_mail",
  "queue_google_identity_mail",
  // Tanda 3: recordatorio de la víspera y «sin respuesta».
  "dispatch_meeting_reminders",
  "meeting_people_places",
  "dispatch_no_answer_mails",
  "mail_first_name",
  // Tanda 5: invitación por vencer (claim_mail_emails ya figura arriba).
  "dispatch_invitation_mails",
  "invitation_team_names",
  // Tanda 4: pedidos que esperan respuesta (claim_mail_emails ya figura arriba).
  "queue_request_mail",
  "request_mail_open",
  // Tanda 6a: correo «Días», mensual y a pedido del Responsable.
  "dispatch_days_mails",
  "days_mail_people",
  "request_team_days",
  // Tanda 6: resumen de los lunes.
  "dispatch_week_mails",
  // Avisos tanda 1: aviso por equipo al publicar. El disparador nuevo sobre
  // meetings no cambia funciones; el vencimiento suma el tipo.
  "team_published_window_open",
  "team_takes_part",
  "notify_team_published",
  "queue_team_published_notices",
  "queue_team_published_mail",
  "team_published_mail_open",
  "expire_operational_notices",
  // Mi servicio: «puedo» y «no puedo» se guardan juntos.
  "set_day_answers",
  // Avisos tanda 2: correo de «enviar a revisión» y «devuelto». El disparador
  // nuevo sobre meeting_reviews no cambia las dos funciones públicas.
  "queue_review_mail",
  "review_mail_stamp",
  "review_mail_open",
  // Avisos tanda 3: suplentes de un equipo sin Responsable, «faltan responder»,
  // reunión cancelada y cuántas personas se avisó al publicar.
  "team_responsibles",
  "team_notice_people",
  "assignment_email_content",
  "team_pending_people",
  "send_team_pending_notices",
  "send_assignment_reminders",
  "send_planner_unsure_notices",
  "meeting_notice_teams",
  "notify_team_cancelled",
  "queue_team_cancelled_notices",
  "queue_team_notice_mail",
  "team_pending_mail_open",
  "team_cancelled_mail_open",
  "publish_notified_count",
  "rehearsal_ok_as",
  "meeting_team_notice_people",
  // Retención de correos: los registros de envío se borran a los 90 días.
  "purge_old_mail",
  // Quién está a cargo y canciones para quien puede abrir la reunión.
  "get_program_people",
  "get_program_songs",
  // Cambio de fecha: se vuelve a preguntar al equipo invitado y los programas
  // paralelos se mueven con la reunión principal.
  "reopen_rehearsal_invitations",
  "take_team_off_rehearsal",
  "withdraw_rehearsal_team",
  "respond_rehearsal_invitation",
  "my_rehearsal_invitations",
  "rehearsal_invitations_for",
  "freeze_revision",
  "move_parallel_programs",
  // Correo frenado por el proveedor: los dos cierres que faltaban y sus ayudas
  // (los reclamos y finish_mail_email ya figuran arriba).
  "finish_feedback_email",
  "finish_assignment_email",
  "mail_provider_room",
  "mail_provider_probed",
  "mail_provider_blocked",
  "mail_provider_accepted",
  "mail_provider_status",
  "mail_problems",
  // «Lo mío» con el puesto de toda la reunión y las partes; a quién reemplaza
  // cada persona de una actividad mientras falta publicar.
  "get_agenda_relevance",
  "get_block_staffing",
  // Decisiones del 23/12: choques, Responsables en la lista, Historial de
  // canciones y «¿Vos también vas a servir?».
  "staffing_pairs",
  "mark_lead_row",
  "keep_lead_mark",
  "lead_row_follows_role",
  "lead_row_follows_link",
  "drop_stale_lead_rows",
  "can_read_person_private",
  "can_manage_person",
  "sync_member_team_list",
  "team_list_follows_role",
  "log_song_deleted",
  "lead_serves",
  "serves_in_team",
  "meeting_lead_service",
  "set_meeting_lead_service",
  "meeting_talkback",
  "set_meeting_talkback",
  "talkback_candidate",
  "area_key_for",
  "ensure_base_teams",
  "confirm_if_available",
  "load_position",
  "reset_confirmations_on_date_change",
  "ask_states",
  // Las funciones de un Responsable: solo esa persona o Administración.
  "can_set_team_functions",
  "set_person_team_functions",
  "set_primary_function",
  // Equipo del día sin líder; a quien salió de un equipo ya no se le pregunta.
  "save_worship_day_team",
  "list_my_availability_requests",
  // Guardar un cargo comprueba también el rol especial, y «Retirar la
  // propuesta» tiene su propia función.
  "save_member_access_guarded",
  "readmit_member_access",
  "withdraw_team_responsible_proposal",
  // Enlace para una persona: cuatro funciones nuevas, y el canje general y la
  // vista previa ahora distinguen la fila de persona.
  "may_link_person",
  "person_record_reserved",
  "person_link_targets",
  "create_person_link",
  "redeem_person_link",
  "redeem_member_link",
  "peek_member_link",
  // «Equipo listo» comprueba las tareas necesarias.
  "team_ready_state",
  "mark_team_ready",
  "set_area_state",
  "set_area_task_done",
  // Antes de los testers: tres funciones nuevas, y la confirmación automática
  // ya no pisa un «No puedo» de esa reunión.
  "member_link_state",
  "unreachable_people",
  "single_cancel_notice",
  "confirm_if_available",
  // La regla del «No puedo» vale también al mover la fecha y al preguntar.
  "declined_in_meeting",
  "reset_confirmations_on_date_change",
  "ask_states",
  // El calendario conserva las reuniones terminadas.
  "calendar_overview",
  // «Mi servicio» le pide sus fechas a la base.
  "my_service_dates",
  // Antes de los testers, tanda 2: aviso al publicar lo enviado a revisión y
  // los cambios pendientes de quien sale del equipo.
  "clear_meeting_review",
  "cancel_left_swaps",
  "swaps_follow_team",
  "keep_shared_song",
  // Tres decisiones del 26/12/2026: «Volver» en vivo y «Quitar del puesto».
  "live_previous_step",
  "transition_live",
  "validate_replacement_chain",
  "release_meeting_position",
  // permisos_plan_guardado (26/12/2026): misma respuesta con el plan guardado;
  // la biblioteca pregunta el permiso una vez. Lo cuida
  // permisos-plan-guardado.test.ts.
  "can",
  "is_member",
  "library_song_artists",
  // zona_sin_leer_la_lista (26/12/2026): la zona de siempre se acepta sin leer
  // la lista del servidor. Lo cuida zona-sin-leer-la-lista.test.ts.
  "validate_meeting",
  "validate_revision",
  "write_editor_revision",
  // programa_un_solo_permiso (26/12/2026): los permisos, una vez por versión. Lo
  // cuida program-people-and-songs.test.ts.
  "get_program_people",
  // vigente_sin_recorrer_reuniones (26/12/2026): mira una sola reunión. Lo cuida
  // permisos-plan-guardado.test.ts.
  "confirmation_current",
  // mantener_activa (27/12/2026): función nueva que visita la portada. La cuida
  // keep-app-awake.test.ts.
  "keep_app_awake",
  // despertar_supabase (30/12/2026): dos funciones nuevas, sin datos de la app.
  // Las cuida keep-supabase-awake.test.ts.
  "keep_supabase_awake",
  "purge_cron_history",
  // Sin cuenta no hay lista de reuniones: la agenda y lo que está en curso solo
  // responden por id, y una función nueva da los datos del enlace.
  "public_agenda",
  "public_now",
  "public_meeting_card",
  // El mensaje de escenario avisa también antes de iniciar: función nueva.
  "broadcast_waiting_stage_message",
  // lectura_pantalla_externa (28/12/2026): funciones nuevas, para ProDeck. Las
  // cuida external-screen.test.ts.
  "external_screen",
  "regenerate_screen_key",
  "revoke_screen_key",
  "screen_key_status",
  // ficha_datos_privados (29/12/2026): la nota no es para la propia persona y el
  // cumpleaños de la cuenta manda; el resto son funciones nuevas. Las cuida
  // ficha-datos-privados.test.ts.
  "account_birthday",
  "person_invitation",
  "person_private_sheet",
  "save_person_birthday",
  "save_person_birthday_guarded",
  "save_person_note",
  "save_person_note_guarded",
  "set_person_birthday_guarded",
  "set_person_note_guarded",
  // agregar_persona_confirmada (29/12/2026): Coordinación pide y el equipo
  // confirma. Las cuida agregar-persona.test.ts.
  "adds_to_team_directly",
  "asks_to_add",
  "ask_team_person",
  "request_team_person",
  "resolve_team_person_request",
  "settle_team_person_requests",
  "list_team_person_requests",
  "list_addable_teams",
  "team_add_people",
  "invite_person_access",
  "create_member_link",
  "may_make_qr",
  "tell_person_request_leads",
  "tell_new_lead_of_person_requests",
  "resolve_team_request",
  "can_read_request_note",
  // dejo_el_equipo_un_aviso (29/12/2026): un aviso y un correo por persona con
  // todos los puestos. Lo cuida team-left-posts.test.ts.
  "expire_team_left_notices",
  "notify_team_left",
  "team_left_mail",
  "list_left_posts",
  // consultas_vigentes (29/12/2026): a quién se pregunta, cuándo deja de pedir
  // respuesta y el aviso único a quien preguntó. Lo cuida
  // availability-standing.test.ts.
  "has_team_post",
  "meeting_on_day",
  "ask_stands",
  "resend_availability",
  "respond_availability",
  "team_offered_days",
  "team_day_posts",
  "team_asked_days",
  "tell_availability_answered",
  // consultas_vigentes_ajustes (29/12/2026): la revisión de permisos de lo
  // anterior. Lo cuida availability-standing-review.test.ts.
  "live_meetings",
  "asks_team",
  "ask_renews",
  "link_availability_to_meeting",
  "retry_availability_link",
  "availability_link_status",
  "prune_answered_notices",
  "answered_notices_on_change",
  // una_sola_lista_de_canciones y grupos_y_especiales (29/12/2026): el Setlist es
  // la única lista. Las cuidan one-song-list.test.ts,
  // one-song-list-limits.test.ts y group-songs.test.ts.
  "can_load_setlist",
  "setlist_items",
  "adopt_program_songs",
  "is_library_writer",
  "get_repertoire",
  "repertoire_projection",
  "repertoire_snapshot",
  "get_material",
  "material_fingerprint",
  "meeting_content_by_team",
  "save_repertoire",
  "save_repertoire_versioned",
  "undo_repertoire",
  "list_repertoire_history",
  "share_repertoire",
  "save_song_lead_voices",
  "get_worship_day",
  "save_worship_day_team",
  "save_worship_note",
  "get_program_parts",
  "get_worship_view",
  "duplicate_editor_meeting",
  "song_last_played",
  "setlist_songs",
  "settled_setlists",
  "sings_in",
  "note_version",
  "can_load_group_song",
  "add_material_note",
  "update_material_note",
  "get_group_songs",
  "setlist_revision",
  "setlist_version",
  "setlist_settled",
  "setlist_repeats",
  "setlist_repeats_json",
  "meetings_with_song",
  "share_advance",
  "mark_material_prepared",
  "dispatch_lyrics_reminders",
  "song_lyrics_changed",
  "song_lyrics_review",
  "song_text_changed",
  "lyrics_review_changes",
  // agenda_publica_al_publicar (31/12/2026): nombres y renglones propios, la
  // plantilla de la iglesia y lo agregado en vivo, que queda oculto. Las cuidan
  // agenda-template.test.ts y live-pending-changes.test.ts.
  "editor_snapshot",
  "clean_public_lines",
  "public_agenda_template",
  "save_public_agenda_template",
  "apply_live_changes",
  "lyrics_review_status",
  "mark_lyrics_reviewed_everywhere",
  "live_lyrics_updates",
  // solo_admin_nombra_responsables
  "can_name_team_responsible",
  "set_team_responsible",
  "respond_team_responsible",
  "withdraw_team_responsible_proposal",
  "user_may_invite",
  // respuesta_a_la_oferta_de_control
  "decline_live_handover",
  "dismiss_live_handover_outcome",
  "hand_over_live_control",
  "live_handover_pending",
  "live_handover_state",
  // respuestas_a_quien_pidio
  "notify_answer",
  "notify_task_answer",
  "respond_live_replacement",
  "respond_task_responsible",
  "cancel_task_responsible_proposal",
  "accept_area_task_proposal",
  "reject_area_task_proposal",
  // pedido_de_sumarse_en_la_bandeja
  "join_requests_to_answer",
  "submit_my_team_requests",
  "my_team_invitation",
  // puesto_propio_en_vivo
  "my_live_posts",
  "live_replacements_to_choose",
  "return_live_replacement",
  // cuenta_no_aprobada
  "stamp_membership_rejected",
  "request_account_review",
  "dismiss_account_review",
  // siete_ajustes_de_roles (30/12/2026): quién lee el setlist, el material y los
  // borradores, y quién cambia lo oculto. Lo cuida roles-siete-puntos.test.ts.
  "is_coordination",
  "coordinates_meeting",
  "led_drafts",
  "led_draft",
  "can_open_material",
  "list_block_links",
  "get_message_slides",
  "set_message_preacher",
  // quien_puede_reemplazar_en_el_correo (30/12/2026): el correo «no puedo» suma
  // quién está libre. Lo cuida replacement-choices-mail.test.ts.
  "assignment_email_message",
  "replacement_choices",
  // Arreglos del Code Review: asignaciones con motivo, altas y Setlist.
  "guard_unavailable_assignment",
  "require_participant_available",
  "justify_unavailable_assignment",
  "justify_unavailable_assignment_on",
  "record_unavailable_assignment_reason",
  "staff_meeting_position_with_reason",
  "replace_block_person_with_reason",
  "add_block_participant_with_reason",
  "team_person_invitation_can_retry",
  "save_repertoire_with_version",
  "update_song_bpm",
];
const notReshaped = (fns: Fn[]) =>
  fns.filter(
    (f) => !reshapedLater.some((n) => new RegExp(`(^|\\.)${n}\\(`).test(f.sig)),
  );

const revokedLater = [
  "can_manage_church_calendar",
  "feedback_mention_options",
  "list_task_suggestions",
  "series_renumber_preview",
  // ficha_datos_privados: solo se guarda con las que comparan lo abierto.
  "set_person_birthday",
  "set_person_note",
];

describe("la migración solo agrega códigos", () => {
  it("existe", () => {
    expect(migration).toBeDefined();
  });

  it("mismas funciones, mismo cuerpo salvo códigos y capturas, mismos permisos", () => {
    const kept = notReshaped(after);
    const oldKept = notReshaped(before);
    expect(kept.map((f) => f.sig)).toEqual(oldKept.map((f) => f.sig));
    for (const [i, f] of kept.entries()) {
      const old = oldKept[i];
      const def = f.def.replace(
        / SET "?TimeZone"? TO 'America\/Argentina\/Buenos_Aires'\n/i,
        "",
      );
      expect(withoutCodes(def), f.sig).toBe(withoutCodes(old.def));
      // Migraciones posteriores (revocar_funciones_sin_uso, ficha_datos_privados)
      // quitan el EXECUTE a estas: su acl ya no es la de antes de esta migración.
      const acl = revokedLater.some((n) => f.sig.startsWith(`${n}(`))
        ? old.acl
        : f.acl;
      // dia_de_buenos_aires les suma solo la zona horaria a las que usan current_date.
      const config = f.config?.replace(
        ",TimeZone=America/Argentina/Buenos_Aires",
        "",
      );
      expect([f.definer, config, acl, f.owner], `${f.sig}: permisos`).toEqual([
        old.definer,
        old.config,
        old.acl,
        old.owner,
      ]);
    }
  });

  // Re-applies every later migration; under a loaded full run it has taken 72 s.
  it("aplicarla dos veces no cambia nada", async () => {
    await w.applyFrom(migration!);
    expect(await functions(w)).toEqual(after);
  }, 120_000);
});

describe("comportamiento por RPC", () => {
  type PgError = { code?: string; message?: string };
  const failure = async (user: number, sql: string): Promise<PgError> => {
    try {
      await w.as(user, sql);
    } catch (e) {
      return e as PgError;
    }
    throw new Error(`no falló: ${sql}`);
  };
  const meeting = id(9801);
  beforeAll(async () => {
    await w.save(U.programResp, null, [
      { team: w.teams.program, level: "responsible" },
    ]);
    await w.db.exec(
      `insert into public.meetings(id,org_id,title,date,start_local_time)
       values('${meeting}','${org}','Domingo','2030-03-04','10:00')`,
    );
  });

  it("sin permiso: 42501 con el texto de siempre", async () => {
    const e = await failure(
      U.plain,
      `select public.save_usual_meeting('${org}',null,'${w.teams.music}','Base',array[0]::smallint[],'10:00','Título',null,null,'{}'::uuid[])`,
    );
    expect([e.code, e.message]).toEqual(["42501", "Forbidden"]);
  });

  it("save_usual_meeting sigue convirtiendo un equipo inválido en «Invalid base»", async () => {
    const e = await failure(
      U.admin,
      `select public.save_usual_meeting('${org}',null,'${w.teams.music}','Base',array[0]::smallint[],'10:00','Título',null,null,array['${id(9999)}']::uuid[])`,
    );
    expect(e.message).toBe("Invalid base");
  });

  it("repertoire_song_counts deja afuera la reunión rechazada, sin error", async () => {
    const { rows } = await w.as(
      U.plain,
      `select * from public.repertoire_song_counts(array['${meeting}']::uuid[])`,
    );
    expect(rows).toEqual([]);
    const refused = await failure(
      U.plain,
      `select public.get_repertoire('${meeting}')`,
    );
    expect([refused.code, refused.message]).toEqual(["42501", "Forbidden"]);
  });
});
