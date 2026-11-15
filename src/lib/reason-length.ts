/** COMP-13: the accepted length of a free-text reason, shared by dialogs and actions. */
export const REASON_MIN_LENGTH = 3;
export const REASON_MAX_LENGTH = 300;
export const reasonLengthOk = (reason: string) =>
  reason.length >= REASON_MIN_LENGTH && reason.length <= REASON_MAX_LENGTH;
