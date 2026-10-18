-- Biblioteca existente: URLs normalizadas, sin ampliar grants ni RLS.
alter table public.songs
 add column spotify_url text,
 add column youtube_url text,
 add constraint songs_spotify_url_check check (spotify_url is null or (length(spotify_url)<=2048 and spotify_url ~ '^https://open[.]spotify[.]com/track/[A-Za-z0-9]{22}$')),
 add constraint songs_youtube_url_check check (youtube_url is null or (length(youtube_url)<=2048 and youtube_url ~ '^https://www[.]youtube[.]com/watch[?]v=[A-Za-z0-9_-]{11}$'));
