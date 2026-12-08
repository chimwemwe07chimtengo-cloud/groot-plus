-- Persistent in-app notifications for comments and replies.
-- Additive migration: existing post/comment data and policies remain intact.

alter table public.comments
  add column if not exists parent_comment_id uuid
  references public.comments(id) on delete cascade;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  type text not null check (type in ('comment', 'reply')),
  post_id uuid not null references public.posts(id) on delete cascade,
  comment_id uuid not null references public.comments(id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists notifications_recipient_created_idx
  on public.notifications (recipient_id, created_at desc);
create index if not exists notifications_unread_idx
  on public.notifications (recipient_id)
  where read_at is null;

alter table public.notifications enable row level security;

drop policy if exists "Members can view their notifications" on public.notifications;
create policy "Members can view their notifications"
  on public.notifications for select to authenticated
  using (recipient_id = auth.uid());

drop policy if exists "Members can mark their notifications read" on public.notifications;
create policy "Members can mark their notifications read"
  on public.notifications for update to authenticated
  using (recipient_id = auth.uid())
  with check (recipient_id = auth.uid());

grant select, update on public.notifications to authenticated;

create or replace function public.create_comment_notification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_user_id uuid;
  target_type text;
begin
  if new.parent_comment_id is not null then
    select author_id
      into target_user_id
      from public.comments
      where id = new.parent_comment_id
        and post_id = new.post_id;
    target_type := 'reply';
  else
    select author_id
      into target_user_id
      from public.posts
      where id = new.post_id;
    target_type := 'comment';
  end if;

  if target_user_id is not null and target_user_id <> new.author_id then
    insert into public.notifications (
      recipient_id, actor_id, type, post_id, comment_id
    )
    values (
      target_user_id, new.author_id, target_type, new.post_id, new.id
    );
  end if;

  return new;
end;
$$;

drop trigger if exists comments_create_notification on public.comments;
create trigger comments_create_notification
  after insert on public.comments
  for each row execute function public.create_comment_notification();

-- Enable Realtime delivery for newly-created notification rows.
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end;
$$;
