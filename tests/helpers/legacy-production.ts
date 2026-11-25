// Producción (special_roles.role = 'production') was retired by
// 20261215090000_production_cleanup.sql. Suites that rehearse what that role
// historically granted run over the migrations BEFORE it; every other suite
// runs over the full set, where the role cannot exist.
export const PRODUCTION_CLEANUP = "20261215090000";
