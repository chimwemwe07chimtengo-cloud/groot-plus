-- Reply-to-message support for Grootplus conversations.
-- A reply must reference a message in the same conversation.

alter table public.messages
  add column if not exists reply_to_message_id uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'messages_reply_to_message_id_fkey'
      and conrelid = 'public.messages'::regclass
  ) then
    alter table public.messages
      add constraint messages_reply_to_message_id_fkey
      foreign key (reply_to_message_id)
      references public.messages(id)
      on delete set null;
  end if;
end $$;

create index if not exists messages_reply_to_message_id_idx
  on public.messages(reply_to_message_id)
  where reply_to_message_id is not null;

create or replace function public.validate_message_reply_target()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if new.reply_to_message_id is not null and not exists (
    select 1
    from public.messages target
    where target.id = new.reply_to_message_id
      and target.conversation_id = new.conversation_id
  ) then
    raise exception 'Reply target must belong to the same conversation.';
  end if;
  return new;
end;
$$;

drop trigger if exists validate_message_reply_target on public.messages;
create trigger validate_message_reply_target
before insert or update of reply_to_message_id, conversation_id
on public.messages
for each row execute function public.validate_message_reply_target();
