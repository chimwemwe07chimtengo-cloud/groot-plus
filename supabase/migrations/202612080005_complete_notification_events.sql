-- Grootplus notification foundation: comments, replies, likes, follows,
-- mentions, messages and platform announcements.
-- Additive only: preserves all existing notification rows and event types.

alter table public.notifications
  alter column post_id drop not null,
  alter column comment_id drop not null;

alter table public.notifications
  add column if not exists conversation_id uuid references public.conversations(id) on delete cascade,
  add column if not exists message_id uuid references public.messages(id) on delete cascade,
  add column if not exists target_profile_id uuid references public.profiles(id) on delete set null,
  add column if not exists metadata jsonb not null default '{}'::jsonb;

alter table public.notifications
  drop constraint if exists notifications_type_check;

alter table public.notifications
  add constraint notifications_type_check
  check (type in (
    'comment',
    'reply',
    'post_like',
    'comment_like',
    'follow',
    'mention',
    'message',
    'system'
  ));

create index if not exists notifications_conversation_idx
  on public.notifications (conversation_id, created_at desc)
  where conversation_id is not null;

create index if not exists notifications_target_profile_idx
  on public.notifications (target_profile_id)
  where target_profile_id is not null;

-- Notify the author when another member likes their post.
create or replace function public.notify_post_like()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  post_author_id uuid;
begin
  select author_id into post_author_id
  from public.posts
  where id = new.post_id;

  if post_author_id is not null and post_author_id <> new.user_id then
    insert into public.notifications (recipient_id, actor_id, type, post_id)
    values (post_author_id, new.user_id, 'post_like', new.post_id);
  end if;
  return new;
end;
$$;

drop trigger if exists post_likes_create_notification on public.post_likes;
create trigger post_likes_create_notification
after insert on public.post_likes
for each row execute function public.notify_post_like();

-- Notify a member when someone follows them.
create or replace function public.notify_new_follower()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notifications (
    recipient_id, actor_id, type, target_profile_id
  )
  values (
    new.following_id, new.follower_id, 'follow', new.follower_id
  );
  return new;
end;
$$;

drop trigger if exists follows_create_notification on public.follows;
create trigger follows_create_notification
after insert on public.follows
for each row execute function public.notify_new_follower();

-- Notify the other members of a conversation when a message arrives.
create or replace function public.notify_new_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notifications (
    recipient_id, actor_id, type, conversation_id, message_id, metadata
  )
  select cm.user_id, new.sender_id, 'message',
         new.conversation_id, new.id, '{}'::jsonb
  from public.conversation_members cm
  where cm.conversation_id = new.conversation_id
    and cm.user_id <> new.sender_id;
  return new;
end;
$$;

drop trigger if exists messages_create_notification on public.messages;
create trigger messages_create_notification
after insert on public.messages
for each row execute function public.notify_new_message();

-- Notify members mentioned as @username in a post or comment.
create or replace function public.notify_content_mentions()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  content_body text;
  content_author_id uuid;
  related_post_id uuid;
  related_comment_id uuid;
begin
  content_body := coalesce(to_jsonb(new)->>'body', '');
  content_author_id := (to_jsonb(new)->>'author_id')::uuid;

  if tg_table_name = 'posts' then
    related_post_id := (to_jsonb(new)->>'id')::uuid;
  elsif tg_table_name = 'comments' then
    related_post_id := (to_jsonb(new)->>'post_id')::uuid;
    related_comment_id := (to_jsonb(new)->>'id')::uuid;
  end if;

  insert into public.notifications (
    recipient_id, actor_id, type, post_id, comment_id, target_profile_id
  )
  select distinct p.id, content_author_id, 'mention',
         related_post_id, related_comment_id, p.id
  from regexp_matches(content_body, '@([A-Za-z0-9_.]+)', 'g') as mention
  join public.profiles p on lower(p.username) = lower(mention[1])
  where p.id <> content_author_id;

  return new;
end;
$$;

drop trigger if exists posts_create_mention_notifications on public.posts;
create trigger posts_create_mention_notifications
after insert on public.posts
for each row execute function public.notify_content_mentions();

drop trigger if exists comments_create_mention_notifications on public.comments;
create trigger comments_create_mention_notifications
after insert on public.comments
for each row execute function public.notify_content_mentions();

create or replace function public.notify_comment_like()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  row_data jsonb;
  liker_id uuid;
  liked_comment_id uuid;
  comment_author_id uuid;
  related_post_id uuid;
begin
  row_data := to_jsonb(new);
  liker_id := coalesce((row_data->>'user_id')::uuid, (row_data->>'author_id')::uuid);
  liked_comment_id := (row_data->>'comment_id')::uuid;

  select author_id, post_id
    into comment_author_id, related_post_id
  from public.comments
  where id = liked_comment_id;

  if liker_id is not null and comment_author_id is not null
     and liker_id <> comment_author_id then
    insert into public.notifications (
      recipient_id, actor_id, type, post_id, comment_id
    )
    values (
      comment_author_id, liker_id, 'comment_like',
      related_post_id, liked_comment_id
    );
  end if;

  return new;
end;
$$;

-- Notifications remain private to their recipient. Platform/system events
-- are inserted by trusted server-side code using the service role.


-- Keep comment-like notifications ready for deployments that already have
-- a comment_likes table. The trigger reads the conventional user_id/comment_id
-- columns without requiring that optional table to exist in every deployment.
do $$
begin
  if to_regclass('public.comment_likes') is not null then
    execute 'drop trigger if exists comment_likes_create_notification on public.comment_likes';
    execute 'create trigger comment_likes_create_notification
      after insert on public.comment_likes
      for each row execute function public.notify_comment_like()';
  end if;
end;
$$;


-- Trusted server-side entry point for platform announcements.
create or replace function public.create_system_notification(
  target_user_id uuid,
  notification_message text,
  extra_metadata jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  created_notification_id uuid;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'Only trusted server-side services can create system notifications';
  end if;

  insert into public.notifications (recipient_id, type, metadata)
  values (
    target_user_id,
    'system',
    coalesce(extra_metadata, '{}'::jsonb) || jsonb_build_object('message', notification_message)
  )
  returning id into created_notification_id;

  return created_notification_id;
end;
$$;

revoke all on function public.create_system_notification(uuid, text, jsonb) from public;
grant execute on function public.create_system_notification(uuid, text, jsonb) to service_role;
