-- Grootplus messaging backend (additive migration).
-- Apply once in Supabase SQL Editor. Does not modify existing tables or policies.

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references public.profiles(id) on delete cascade,
  title text,
  is_group boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_read_at timestamptz,
  primary key (conversation_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 10000),
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz,
  constraint message_deleted_body_check check (deleted_at is null or body = '')
);

create table if not exists public.message_reactions (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null check (char_length(emoji) between 1 and 16),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

create index if not exists conversations_updated_at_idx on public.conversations(updated_at desc);
create index if not exists conversation_members_user_idx on public.conversation_members(user_id, conversation_id);
create index if not exists messages_conversation_created_idx on public.messages(conversation_id, created_at desc);
create index if not exists message_reactions_message_idx on public.message_reactions(message_id);

alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.message_reactions enable row level security;

-- Explicit client permissions; RLS still decides which rows each user can access.
grant select on public.conversations, public.conversation_members, public.messages, public.message_reactions to authenticated;
grant insert on public.messages, public.message_reactions to authenticated;
grant delete on public.message_reactions to authenticated;

-- SECURITY DEFINER helper avoids recursive row-level-security checks.
create or replace function public.is_conversation_member(target_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = target_conversation_id and cm.user_id = auth.uid()
  );
$$;
revoke all on function public.is_conversation_member(uuid) from public;
grant execute on function public.is_conversation_member(uuid) to authenticated;

create policy "Members can view their conversations"
on public.conversations for select to authenticated
using (public.is_conversation_member(id));

create policy "Members can view conversation participants"
on public.conversation_members for select to authenticated
using (public.is_conversation_member(conversation_id));

create policy "Participants can view messages"
on public.messages for select to authenticated
using (public.is_conversation_member(conversation_id));

create policy "Participants can send messages as themselves"
on public.messages for insert to authenticated
with check (
  sender_id = auth.uid()
  and deleted_at is null
  and edited_at is null
  and exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = messages.conversation_id and cm.user_id = auth.uid()
  )
);

create policy "Participants can view message reactions"
on public.message_reactions for select to authenticated
using (exists (
  select 1 from public.messages m
  join public.conversation_members cm on cm.conversation_id = m.conversation_id
  where m.id = message_reactions.message_id and cm.user_id = auth.uid()
));

create policy "Members add their own reactions"
on public.message_reactions for insert to authenticated
with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.messages m
    join public.conversation_members cm on cm.conversation_id = m.conversation_id
    where m.id = message_reactions.message_id and cm.user_id = auth.uid()
  )
);

create policy "Members remove their own reactions"
on public.message_reactions for delete to authenticated
using (user_id = auth.uid());

-- Create a private conversation and its membership rows atomically.
create or replace function public.create_conversation(
  participant_ids uuid[],
  conversation_title text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_conversation_id uuid;
  participant_count integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if participant_ids is null then
    raise exception 'Choose at least one participant';
  end if;

  select count(distinct u.participant_id) into participant_count
  from unnest(participant_ids) as u(participant_id)
  where u.participant_id is not null and u.participant_id <> auth.uid();

  if participant_count < 1 or participant_count > 49 then
    raise exception 'A conversation must have 2 to 50 participants';
  end if;

  if exists (
    select 1 from unnest(participant_ids) as u(participant_id)
    left join public.profiles p on p.id = u.participant_id
    where p.id is null
  ) then
    raise exception 'One or more participants do not exist';
  end if;

  insert into public.conversations (created_by, title, is_group)
  values (auth.uid(), nullif(trim(conversation_title), ''), participant_count > 1)
  returning id into new_conversation_id;

  insert into public.conversation_members (conversation_id, user_id)
  values (new_conversation_id, auth.uid())
  on conflict do nothing;

  insert into public.conversation_members (conversation_id, user_id)
  select new_conversation_id, u.participant_id
  from unnest(participant_ids) as u(participant_id)
  where u.participant_id <> auth.uid()
  on conflict do nothing;

  return new_conversation_id;
end;
$$;

-- Editing is limited to the agreed 15-minute window.
create or replace function public.edit_message(message_id uuid, new_body text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if new_body is null or char_length(trim(new_body)) < 1 or char_length(new_body) > 10000 then
    raise exception 'Message must contain 1 to 10000 characters';
  end if;

  update public.messages
  set body = trim(new_body), edited_at = now()
  where id = message_id
    and sender_id = auth.uid()
    and deleted_at is null
    and created_at >= now() - interval '15 minutes';

  if not found then
    raise exception 'Message not found or the 15-minute edit window has expired';
  end if;
end;
$$;

-- Deletion is a soft delete so the conversation can show a deleted-message marker.
create or replace function public.delete_message(message_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  update public.messages
  set body = '', deleted_at = now(), edited_at = null
  where id = message_id and sender_id = auth.uid() and deleted_at is null;

  if not found then
    raise exception 'Message not found or already deleted';
  end if;
end;
$$;

create or replace function public.mark_conversation_read(target_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  update public.conversation_members
  set last_read_at = now()
  where conversation_id = target_conversation_id and user_id = auth.uid();

  if not found then
    raise exception 'Conversation not found';
  end if;
end;
$$;

revoke all on function public.create_conversation(uuid[], text) from public;
revoke all on function public.edit_message(uuid, text) from public;
revoke all on function public.delete_message(uuid) from public;
revoke all on function public.mark_conversation_read(uuid) from public;
grant execute on function public.create_conversation(uuid[], text) to authenticated;
grant execute on function public.edit_message(uuid, text) to authenticated;
grant execute on function public.delete_message(uuid) to authenticated;
grant execute on function public.mark_conversation_read(uuid) to authenticated;

-- Keep the conversation ordering current when a new message arrives.
create or replace function public.touch_conversation_on_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.conversations set updated_at = now() where id = new.conversation_id;
  return new;
end;
$$;

drop trigger if exists touch_conversation_on_message_trigger on public.messages;
create trigger touch_conversation_on_message_trigger
after insert on public.messages
for each row execute function public.touch_conversation_on_message();

-- Enable realtime delivery for messages and conversation metadata when available.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
    ) then
      alter publication supabase_realtime add table public.messages;
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'conversations'
    ) then
      alter publication supabase_realtime add table public.conversations;
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'conversation_members'
    ) then
      alter publication supabase_realtime add table public.conversation_members;
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'message_reactions'
    ) then
      alter publication supabase_realtime add table public.message_reactions;
    end if;
  end if;
end;
$$;
