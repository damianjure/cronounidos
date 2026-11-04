-- Separate commit boundary: PostgreSQL cannot use new enum values before commit.
-- Reserves the `publish` permission so a later slice can split "edit" from "publish".
-- Nothing grants or checks it yet; no existing behavior changes.
alter type public.permission_action add value if not exists 'publish';
