-- Slides link of a message (Canva or another HTTPS link). Additive: one
-- nullable column; existing rows and policies are untouched. The database
-- keeps the same rule as the app: HTTPS only, no credentials, bounded length.
-- Reads follow messages.read_rows (read_content); writes follow update_rows /
-- insert_rows (plan). Anonymous roles still have no grant on messages.
alter table public.messages
  add column slides_url text
  check (slides_url is null or (
    length(slides_url) <= 2048
    and slides_url ~ '^https://[A-Za-z0-9.-]+(:[0-9]{1,5})?([/?#][^[:space:]@]*)?$'
  ));
