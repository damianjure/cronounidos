-- Hardening: these two SECURITY DEFINER helpers kept the EXECUTE that Postgres
-- grants to PUBLIC by default. `private` is not exposed by the API and anon has
-- no USAGE on it, so this changes no reachable behavior. Their only callers are
-- SECURITY DEFINER RPCs owned by postgres (replace_unlinked_resource_file,
-- queue_unattached_resource_file) and the resources trigger, whose privilege is
-- checked only at CREATE TRIGGER time.
revoke execute on function private.queue_resource_file_cleanup() from public;
revoke execute on function private.require_resource_file(uuid, text) from public;
