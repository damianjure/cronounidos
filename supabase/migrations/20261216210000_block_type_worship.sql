-- Alabanza (S2) · La actividad se reconoce por un tipo guardado en la tabla de
-- tipos de bloque, nunca por el título ni por meeting_blocks.kind: el editor
-- reinserta cada bloque en cada guardado sin ese campo
-- (20261014042412_meeting_editor.sql:66-67), así que un marcador ahí se borraría
-- solo. `kind` es el tipo de máquina del bloque; el nombre visible sigue siendo
-- editable («Alabanza» por defecto) y no se interpreta.
--
-- Aditiva: la columna es opcional (null = tipo común, como todos los de hoy),
-- las filas existentes quedan en null y no se tocan políticas ni grants —quien
-- ya planifica los tipos de bloque sigue igual—. El índice único parcial deja
-- que cada iglesia tenga a lo sumo un tipo 'worship' y ningún límite para los
-- demás.
-- Reversa: drop index if exists public.block_types_worship_unique;
-- alter table public.block_types drop constraint if exists block_types_kind_check;
-- alter table public.block_types drop column if exists kind;
alter table public.block_types add column kind text
  constraint block_types_kind_check check (kind is null or kind = 'worship');
create unique index block_types_worship_unique on public.block_types(org_id)
  where kind = 'worship';
