// Códigos de error estables de la base. La app decide por `error.code`, no por
// el texto del mensaje: un texto se puede reescribir sin querer; un código no.
//
// «Sin permiso» usa el SQLSTATE estándar 42501. El resto es un SQLSTATE propio
// de clase `CU` («Crono Unidos») que la función de la base emite con
// `raise exception '<texto>' using errcode = '<código>'`. PostgREST lo
// devuelve en `error.code` y supabase-js lo expone igual.
//
// `isDbError` decide SOLO por `error.code`. Hasta el 17/12/2026 aceptaba también
// el texto exacto mientras la migración no estuviera aplicada en todos los
// entornos; se retiró cuando el propietario confirmó las migraciones
// 20270218120200, …0300 y …0400. Un error que llegue sin código (p. ej. un
// objeto armado a mano con solo `message`) ya no coincide.
//
// `messages` se conserva: lo usan el generador de migraciones, el contrato con
// el esquema y el test guardia (que busca esos textos en `src`), no la decisión.
//
// Reservas de numeración (no mezclar): 0xx transversales · 1xx disponibilidad
// y dotación · 2xx en vivo · 3xx editor y revisión · 4xx música · 5xx personas
// y equipos. Los choques de versión NO usan 40001.
//
// `scripts/generar-migracion-codigos.mjs` arma la migración desde esta tabla, y
// `tests/integration/codigos-error-contrato.test.ts` falla si una función
// vigente emite uno de estos textos sin su código.
//
// Fuera de la tabla a propósito: «Base team is locked», que ya sale con 42501 y
// la app la distingue de otra falta de permiso por el texto. «Swap is stale» y
// «Resource (file) in use» tienen clave desde la migración
// `codigos_error_swap_y_recurso`.
export const DB_ERRORS = {
  // sin permiso
  forbidden: {
    code: "42501",
    messages: [
      "Forbidden",
      "Forbidden contacts",
      "Forbidden access",
      "Forbidden private data",
      "Not allowed",
    ],
  },
  // 0xx shared
  versionConflict: { code: "CU001", messages: ["Version conflict"] },
  meetingClosed: {
    code: "CU002",
    messages: ["Meeting closed", "Closed meeting"],
  },
  retryInputChanged: { code: "CU003", messages: ["Retry input changed"] },
  requestConflict: { code: "CU004", messages: ["Request conflict"] },
  requestAlreadyExists: { code: "CU005", messages: ["Request already exists"] },
  conflictChanged: { code: "CU006", messages: ["Conflict changed"] },
  resourceChanged: { code: "CU007", messages: ["Resource changed"] },
  invalidName: { code: "CU008", messages: ["Invalid name"] },
  invalidReason: { code: "CU009", messages: ["Invalid reason"] },
  pastDeadline: { code: "CU010", messages: ["Past deadline"] },
  invalidDeadline: { code: "CU011", messages: ["Invalid deadline"] },
  notPending: { code: "CU012", messages: ["Not pending"] },
  // 1xx availability and staffing
  personUnavailable: { code: "CU101", messages: ["Person unavailable"] },
  staffingConflict: { code: "CU102", messages: ["Staffing conflict"] },
  confirmationConflict: { code: "CU103", messages: ["Confirmation conflict"] },
  replacementChanged: { code: "CU104", messages: ["Replacement changed"] },
  alreadyAssigned: { code: "CU105", messages: ["Already assigned"] },
  personAlreadyAssigned: {
    code: "CU106",
    messages: ["Person already assigned"],
  },
  invalidDates: { code: "CU107", messages: ["Invalid dates"] },
  invalidRange: { code: "CU108", messages: ["Invalid range"] },
  invalidNote: { code: "CU109", messages: ["Invalid note", "Invalid notes"] },
  notAsked: { code: "CU110", messages: ["Not asked", "Not asked: not found"] },
  notRequested: { code: "CU111", messages: ["Not requested"] },
  alreadyTaken: { code: "CU112", messages: ["Already taken"] },
  invalidSwap: { code: "CU113", messages: ["Invalid swap"] },
  swapAlreadyPending: {
    code: "CU114",
    messages: ["A swap is already pending"],
  },
  swapNotPending: { code: "CU115", messages: ["Swap not pending"] },
  swapStale: { code: "CU116", messages: ["Swap is stale"] },
  nobodyToAsk: { code: "CU117", messages: ["Nobody to ask"] },
  // 2xx live
  anotherController: {
    code: "CU201",
    messages: ["Another operator has control"],
  },
  notController: { code: "CU202", messages: ["Not the controller"] },
  liveNotLive: { code: "CU203", messages: ["Not live", "Meeting not live"] },
  meetingNotRunning: { code: "CU204", messages: ["Meeting not running"] },
  meetingNotInterrupted: {
    code: "CU205",
    messages: ["Meeting not interrupted"],
  },
  noPendingInterruption: {
    code: "CU206",
    messages: ["No pending interruption"],
  },
  noPendingActivities: { code: "CU207", messages: ["No pending activities"] },
  interruptionAlreadyRequested: {
    code: "CU208",
    messages: ["Interruption already requested"],
  },
  controllerAnswerRequired: {
    code: "CU209",
    messages: ["Controller answer required"],
  },
  activityChoiceRequired: {
    code: "CU210",
    messages: ["Activity choice required"],
  },
  invalidActivityChoice: {
    code: "CU211",
    messages: ["Invalid activity choice"],
  },
  invalidActivity: { code: "CU212", messages: ["Invalid activity"] },
  currentActivityRemoved: {
    code: "CU213",
    messages: ["Current activity removed: confirmation required"],
  },
  confirmationRequired: { code: "CU214", messages: ["Confirmation required"] },
  confirmationRequiredToControl: {
    code: "CU215",
    messages: ["Confirmation required to take control"],
  },
  confirmationRequiredToStartOrClose: {
    code: "CU216",
    messages: ["Confirmation required to start or close the meeting"],
  },
  leadOnly: {
    code: "CU217",
    messages: ["Only the Responsable or Admin can start or close the meeting"],
  },
  invalidRemainingTime: { code: "CU218", messages: ["Invalid remaining time"] },
  invalidSubstitute: { code: "CU219", messages: ["Invalid substitute"] },
  invalidRecipient: { code: "CU220", messages: ["Invalid recipient"] },
  liveAlreadyStarted: { code: "CU221", messages: ["Live already started"] },
  liveVersionConflict: { code: "CU222", messages: ["Live version conflict"] },
  pendingChangesChanged: {
    code: "CU223",
    messages: ["Pending changes changed"],
  },
  publishedMeetingRequired: {
    code: "CU224",
    messages: ["Published meeting required"],
  },
  // 3xx editor, review, templates and series
  publishPermissionRequired: {
    code: "CU301",
    messages: ["Publish permission required"],
  },
  reviewOutOfDate: { code: "CU302", messages: ["Review out of date"] },
  draftRevisionRequired: {
    code: "CU303",
    messages: ["Draft revision required"],
  },
  noPendingReview: { code: "CU304", messages: ["No pending review"] },
  existingDraft: {
    code: "CU305",
    messages: ["Existing draft must be resolved first"],
  },
  liveRevisionFrozen: { code: "CU306", messages: ["Live revision frozen"] },
  templateVersionConflict: {
    code: "CU307",
    messages: ["Template version conflict"],
  },
  assignmentNotUniqueInDraft: {
    code: "CU308",
    messages: ["Assignment not unique in current draft"],
  },
  functionsChanged: { code: "CU309", messages: ["Functions changed"] },
  seriesArchived: { code: "CU310", messages: ["Series archived"] },
  seriesChanged: { code: "CU311", messages: ["Series changed"] },
  seriesHasPrivateMeetings: {
    code: "CU312",
    messages: ["Series has private meetings"],
  },
  seriesNameTaken: { code: "CU313", messages: ["Series name taken"] },
  invalidMeeting: { code: "CU314", messages: ["Invalid meeting"] },
  invalidMeetingType: { code: "CU315", messages: ["Invalid meeting type"] },
  invalidMeetingMetadata: {
    code: "CU316",
    messages: ["Invalid meeting metadata"],
  },
  invalidMention: {
    code: "CU317",
    messages: ["Invalid mention", "Invalid mentions"],
  },
  participantVersionConflict: {
    code: "CU318",
    messages: ["Participant version conflict"],
  },
  resourceInUse: {
    code: "CU319",
    messages: [
      "Resource in use",
      "Resource file in use",
      "Resource file still in use",
    ],
  },
  // 4xx music
  repertoireVersionConflict: {
    code: "CU401",
    messages: ["Repertoire version conflict"],
  },
  materialVersionConflict: {
    code: "CU402",
    messages: ["Material version conflict"],
  },
  repertoireChangedSince: {
    code: "CU403",
    messages: ["Repertoire changed since"],
  },
  chordsChangedSince: { code: "CU404", messages: ["Chords changed since"] },
  lyricsChangedSince: { code: "CU405", messages: ["Lyrics changed since"] },
  alreadyAnswered: { code: "CU406", messages: ["Already answered"] },
  liveStarted: { code: "CU407", messages: ["Live started"] },
  invalidChords: { code: "CU408", messages: ["Invalid chords"] },
  invalidKey: { code: "CU409", messages: ["Invalid key"] },
  invalidLeadVoices: { code: "CU410", messages: ["Invalid lead voices"] },
  invalidLeader: { code: "CU411", messages: ["Invalid leader"] },
  invalidLink: { code: "CU412", messages: ["Invalid link"] },
  invalidPlaylist: { code: "CU413", messages: ["Invalid playlist"] },
  invalidWorshipTeam: { code: "CU414", messages: ["Invalid worship team"] },
  emptyRepertoire: { code: "CU415", messages: ["Empty repertoire"] },
  noMaterial: { code: "CU416", messages: ["No material"] },
  nothingToUndo: { code: "CU417", messages: ["Nothing to undo"] },
  duplicateSong: { code: "CU418", messages: ["Duplicate song"] },
  // 5xx people, teams and rehearsals
  duplicate: { code: "CU501", messages: ["Duplicate"] },
  duplicateArea: { code: "CU502", messages: ["Duplicate area"] },
  duplicateCustomField: { code: "CU503", messages: ["Duplicate custom field"] },
  duplicateResponsible: { code: "CU504", messages: ["Duplicate responsible"] },
  accessAlreadyDefined: { code: "CU505", messages: ["Access already defined"] },
  legacyAccessRequest: {
    code: "CU506",
    messages: ["Legacy request: choose the new access"],
  },
  emptyFormation: { code: "CU507", messages: ["Empty formation"] },
  formationExists: { code: "CU508", messages: ["Formation exists"] },
  invalidFormation: { code: "CU509", messages: ["Invalid formation"] },
  alreadyInvited: { code: "CU510", messages: ["Already invited"] },
  invitationNotPending: {
    code: "CU511",
    messages: ["Invitation is not pending"],
  },
  invitationInProgress: { code: "CU512", messages: ["Invitation in progress"] },
  meetingIsLive: { code: "CU513", messages: ["Meeting is live"] },
  onlyAccepted: { code: "CU514", messages: ["Only accepted"] },
  onlyPending: { code: "CU515", messages: ["Only pending"] },
  rehearsalCannotBeDuplicated: {
    code: "CU516",
    messages: ["Rehearsal cannot be duplicated"],
  },
  invalidTeam: { code: "CU517", messages: ["Invalid team"] },
  invalidTeamOrRole: { code: "CU518", messages: ["Invalid team or role"] },
  invalidTeamPerson: { code: "CU519", messages: ["Invalid team person"] },
  invalidTeamRole: { code: "CU520", messages: ["Invalid team role"] },
  invalidTeams: { code: "CU521", messages: ["Invalid teams"] },
  invalidResponsibleRole: {
    code: "CU522",
    messages: ["Invalid responsible role"],
  },
  responsible: { code: "CU523", messages: ["Responsible"] },
  tooManyResponsibles: { code: "CU524", messages: ["Too many responsibles"] },
  tooManyPendingRequests: {
    code: "CU525",
    messages: ["Too many pending requests"],
  },
  teamWithoutResponsible: {
    code: "CU526",
    messages: ["Team has no Responsable"],
  },
  rolesChanged: { code: "CU527", messages: ["Roles changed"] },
  pendingTasks: { code: "CU528", messages: ["Pending tasks"] },
  personDataChanged: { code: "CU529", messages: ["Person data changed"] },
  birthdayFromAccount: {
    code: "CU530",
    messages: ["Birthday set by the account"],
  },
  teamConfirmationRequired: {
    code: "CU531",
    messages: ["Team confirmation required"],
  },
  teamCannotAnswer: { code: "CU540", messages: ["Team has nobody to answer"] },
} as const;

export type DbErrorKey = keyof typeof DB_ERRORS;

/** Lo mínimo que se lee de un error de supabase-js / PostgREST. */
export type DbErrorLike = {
  code?: string | null;
  message?: string | null;
};

/** ¿Es este error el de `key`? Solo por su código SQLSTATE. */
export function isDbError(
  error: DbErrorLike | null | undefined,
  key: DbErrorKey,
): boolean {
  return !!error && error.code === DB_ERRORS[key].code;
}
