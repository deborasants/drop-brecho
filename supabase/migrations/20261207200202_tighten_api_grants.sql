-- Default privileges on this local stack grant every command to anon.
-- Keep only the reads the sala needs. Phones and sales stay off the public API.
-- RLS remains on, and there is no write policy for these roles.

revoke all on table
  public.drops,
  public.pieces,
  public.piece_photos,
  public.participants,
  public.queue_entries,
  public.sales
from anon, authenticated;

grant select on table
  public.drops,
  public.pieces,
  public.piece_photos,
  public.queue_entries
to anon, authenticated;
