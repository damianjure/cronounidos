-- Audit H1: RLS filters rows, not fields within area_notes. A read_content
-- grant on the block must not expose the operator note or other areas' notes.
-- Existing SECURITY DEFINER editor/live RPCs already project those fields for
-- the caller, so close the raw table instead of maintaining a second policy.
-- No rows are changed; published revisions and their parts stay immutable.
revoke select on public.block_parts from public, anon, authenticated;
