/**
 * The public agenda, or «Inicio» for who already has an approved account.
 * The installed app and «Volver al inicio» open this, so a member does not
 * land on the public agenda and a guest does not land on the login.
 */
export const OWN_HOME_PARAM = "ir";
export const OWN_HOME_VALUE = "inicio";
export const OWN_HOME = `/?${OWN_HOME_PARAM}=${OWN_HOME_VALUE}`;
