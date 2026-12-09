-- Canonical notification destinations.
alter table public.notifications
  drop constraint if exists notifications_type_check;

alter table public.notifications
  add constraint notifications_type_check
  check (type in (
    'comment', 'reply', 'post_like', 'comment_like',
    'follow', 'mention', 'message', 'share', 'system'
  ));

-- Every event can carry one explicit destination without relying on timestamp guesses.
alter table public.notifications
  add column if not exists destination_type text,
  add column if not exists destination_id uuid;

alter table public.notifications
  drop constraint if exists notifications_destination_type_check;

alter table public.notifications
  add constraint notifications_destination_type_check
  check (
    destination_type is null
    or destination_type in ('post', 'comment', 'profile', 'message')
  );

-- Backfill existing notifications from their typed destination columns.
update public.notifications
set
  destination_type = case
    when comment_id is not null then 'comment'
    when post_id is not null then 'post'
    when target_profile_id is not null then 'profile'
    when message_id is not null then 'message'
    else destination_type
  end,
  destination_id = case
    when comment_id is not null then comment_id
    when post_id is not null then post_id
    when target_profile_id is not null then target_profile_id
    when message_id is not null then message_id
    else destination_id
  end
where destination_id is null or destination_type is null;

create index if not exists notifications_destination_idx
  on public.notifications (destination_type, destination_id)
  where destination_id is not null;

create or replace function public.set_notification_destination()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.destination_id is not null and new.destination_type is not null then
    return new;
  end if;

  if new.comment_id is not null then
    new.destination_type := coalesce(new.destination_type, 'comment');
    new.destination_id := coalesce(new.destination_id, new.comment_id);
  elsif new.post_id is not null then
    new.destination_type := coalesce(new.destination_type, 'post');
    new.destination_id := coalesce(new.destination_id, new.post_id);
  elsif new.target_profile_id is not null then
    new.destination_type := coalesce(new.destination_type, 'profile');
    new.destination_id := coalesce(new.destination_id, new.target_profile_id);
  elsif new.message_id is not null then
    new.destination_type := coalesce(new.destination_type, 'message');
    new.destination_id := coalesce(new.destination_id, new.message_id);
  end if;

  return new;
end;
$$;

drop trigger if exists notifications_set_destination on public.notifications;
create trigger notifications_set_destination
before insert or update of post_id, comment_id, target_profile_id, message_id, destination_type, destination_id
on public.notifications
for each row execute function public.set_notification_destination();

-- Future share notifications should point to the original post:
-- insert notifications with type='share', post_id=<original post UUID>,
-- destination_type='post', destination_id=<original post UUID>.
