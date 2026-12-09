-- Repair notification tables created by an earlier/partial schema.
-- CREATE TABLE IF NOT EXISTS does not add columns to an existing table.

alter table public.notifications
  add column if not exists post_id uuid references public.posts(id) on delete cascade,
  add column if not exists comment_id uuid references public.comments(id) on delete cascade;

create index if not exists notifications_recipient_created_idx
  on public.notifications (recipient_id, created_at desc);

create index if not exists notifications_unread_idx
  on public.notifications (recipient_id)
  where read_at is null;
