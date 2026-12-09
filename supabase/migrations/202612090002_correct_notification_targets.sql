-- Correct canonical notification targets for follow and message events.
-- Follow clicks open the actor (the person who followed the recipient).
-- Message clicks open the conversation, not the individual message row.

update public.notifications
set destination_type = 'profile',
    destination_id = actor_id
where type = 'follow'
  and actor_id is not null;

update public.notifications
set destination_type = 'message',
    destination_id = conversation_id
where type = 'message'
  and conversation_id is not null;

create or replace function public.set_notification_destination()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.type = 'follow' and new.actor_id is not null then
    new.destination_type := 'profile';
    new.destination_id := new.actor_id;
  elsif new.type = 'message' and new.conversation_id is not null then
    new.destination_type := 'message';
    new.destination_id := new.conversation_id;
  elsif new.comment_id is not null then
    new.destination_type := 'comment';
    new.destination_id := new.comment_id;
  elsif new.post_id is not null then
    new.destination_type := 'post';
    new.destination_id := new.post_id;
  elsif new.target_profile_id is not null then
    new.destination_type := 'profile';
    new.destination_id := new.target_profile_id;
  elsif new.message_id is not null then
    -- Fallback only when the conversation reference is unavailable.
    new.destination_type := 'message';
    new.destination_id := new.message_id;
  end if;

  return new;
end;
$$;

drop trigger if exists notifications_set_destination on public.notifications;
create trigger notifications_set_destination
before insert or update of type, actor_id, post_id, comment_id, conversation_id,
  target_profile_id, message_id, destination_type, destination_id
on public.notifications
for each row execute function public.set_notification_destination();
