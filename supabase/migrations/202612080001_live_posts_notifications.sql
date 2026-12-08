-- Live posts, notification events, and social interaction foundations.
-- Additive migration. Apply in Supabase SQL Editor before testing the preview.

create extension if not exists pgcrypto;

alter table public.posts add column if not exists updated_at timestamptz not null default now();
alter table public.comments add column if not exists updated_at timestamptz not null default now();
alter table public.comments add column if not exists parent_comment_id uuid references public.comments(id) on delete cascade;

create index if not exists posts_created_at_idx on public.posts(created_at desc);
create index if not exists posts_author_created_idx on public.posts(author_id, created_at desc);
create index if not exists comments_post_created_idx on public.comments(post_id, created_at asc);

create table if not exists public.comment_likes (
  comment_id uuid not null references public.comments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);
alter table public.comment_likes enable row level security;
grant select, insert, delete on public.comment_likes to authenticated;

grant select, insert, update, delete on public.posts, public.post_likes, public.comments, public.follows to authenticated;

drop policy if exists "Comment likes visible on accessible comments" on public.comment_likes;
drop policy if exists "Members like comments as themselves" on public.comment_likes;
drop policy if exists "Members remove their own comment likes" on public.comment_likes;
create policy "Comment likes visible on accessible comments"
on public.comment_likes for select to authenticated
using (exists (
  select 1 from public.comments c
  join public.posts p on p.id = c.post_id
  where c.id = comment_likes.comment_id
    and (p.visibility = 'public' or p.author_id = auth.uid()
      or (p.visibility = 'followers' and exists (
        select 1 from public.follows f
        where f.follower_id = auth.uid() and f.following_id = p.author_id
      )))
));
create policy "Members like comments as themselves"
on public.comment_likes for insert to authenticated
with check (user_id = auth.uid());
create policy "Members remove their own comment likes"
on public.comment_likes for delete to authenticated
using (user_id = auth.uid());

-- Notifications are created by trusted database triggers, never directly by clients.
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  type text not null check (type in ('follow','post_like','comment','comment_like','message')),
  entity_type text check (entity_type in ('post','comment','message','profile')),
  entity_id uuid,
  message text not null default '',
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists notifications_recipient_created_idx
on public.notifications(recipient_id, created_at desc);
alter table public.notifications enable row level security;
grant select on public.notifications to authenticated;
revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy "Members view their own notifications"
on public.notifications for select to authenticated
using (recipient_id = auth.uid());
create policy "Members mark their own notifications read"
on public.notifications for update to authenticated
using (recipient_id = auth.uid())
with check (recipient_id = auth.uid());

create or replace function public.create_social_notification(
  target_user uuid,
  actor uuid,
  event_type text,
  target_kind text,
  target_id uuid,
  event_message text
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if target_user is null or actor is null or target_user = actor then return; end if;
  insert into public.notifications(recipient_id, actor_id, type, entity_type, entity_id, message)
  values (target_user, actor, event_type, target_kind, target_id, event_message);
end;
$$;
revoke all on function public.create_social_notification(uuid, uuid, text, text, uuid, text) from public;

create or replace function public.notify_on_follow()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  perform public.create_social_notification(new.following_id, new.follower_id, 'follow', 'profile', new.follower_id, 'started following you');
  return new;
end;
$$;
drop trigger if exists follows_notification_trigger on public.follows;
create trigger follows_notification_trigger after insert on public.follows
for each row execute function public.notify_on_follow();

create or replace function public.notify_on_post_like()
returns trigger language plpgsql security definer set search_path = public
as $$
declare owner_id uuid;
begin
  select author_id into owner_id from public.posts where id = new.post_id;
  perform public.create_social_notification(owner_id, new.user_id, 'post_like', 'post', new.post_id, 'liked your post');
  return new;
end;
$$;
drop trigger if exists post_likes_notification_trigger on public.post_likes;
create trigger post_likes_notification_trigger after insert on public.post_likes
for each row execute function public.notify_on_post_like();

create or replace function public.notify_on_comment()
returns trigger language plpgsql security definer set search_path = public
as $$
declare owner_id uuid;
begin
  select author_id into owner_id from public.posts where id = new.post_id;
  perform public.create_social_notification(owner_id, new.author_id, 'comment', 'post', new.post_id, 'commented on your post');
  return new;
end;
$$;
drop trigger if exists comments_notification_trigger on public.comments;
create trigger comments_notification_trigger after insert on public.comments
for each row execute function public.notify_on_comment();

create or replace function public.notify_on_comment_like()
returns trigger language plpgsql security definer set search_path = public
as $$
declare owner_id uuid;
begin
  select author_id into owner_id from public.comments where id = new.comment_id;
  perform public.create_social_notification(owner_id, new.user_id, 'comment_like', 'comment', new.comment_id, 'liked your comment');
  return new;
end;
$$;
drop trigger if exists comment_likes_notification_trigger on public.comment_likes;
create trigger comment_likes_notification_trigger after insert on public.comment_likes
for each row execute function public.notify_on_comment_like();

create or replace function public.notify_on_message()
returns trigger language plpgsql security definer set search_path = public
as $$
declare member_row record;
begin
  for member_row in
    select user_id from public.conversation_members
    where conversation_id = new.conversation_id and user_id <> new.sender_id
  loop
    perform public.create_social_notification(member_row.user_id, new.sender_id, 'message', 'message', new.id, 'sent you a message');
  end loop;
  return new;
end;
$$;
drop trigger if exists messages_notification_trigger on public.messages;
create trigger messages_notification_trigger after insert on public.messages
for each row execute function public.notify_on_message();

-- Public media bucket; uploads are restricted to each authenticated user's folder.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('grootplus-posts', 'grootplus-posts', true, 52428800,
  array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime'])
on conflict (id) do nothing;

drop policy if exists "Public can view Grootplus post media" on storage.objects;
create policy "Public can view Grootplus post media"
on storage.objects for select to public
using (bucket_id = 'grootplus-posts');
drop policy if exists "Members upload to their own Grootplus folder" on storage.objects;
create policy "Members upload to their own Grootplus folder"
on storage.objects for insert to authenticated
with check (bucket_id = 'grootplus-posts' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Members update their own Grootplus media" on storage.objects;
create policy "Members update their own Grootplus media"
on storage.objects for update to authenticated
using (bucket_id = 'grootplus-posts' and owner = auth.uid()::text)
with check (bucket_id = 'grootplus-posts' and owner = auth.uid()::text);
drop policy if exists "Members delete their own Grootplus media"
on storage.objects for delete to authenticated
using (bucket_id = 'grootplus-posts' and owner = auth.uid()::text);

-- Realtime feed, likes, comments, and notifications.
do $$
declare table_name text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach table_name in array array['posts','post_likes','comments','comment_likes','notifications'] loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = table_name
      ) then
        execute format('alter publication supabase_realtime add table public.%I', table_name);
      end if;
    end loop;
  end if;
end;
$$;
