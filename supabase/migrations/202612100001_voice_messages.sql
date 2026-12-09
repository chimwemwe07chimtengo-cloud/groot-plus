-- Grootplus voice messages storage and metadata.
-- Run this once in Supabase SQL Editor before enabling the voice-note UI.

alter table public.messages
  add column if not exists message_type text not null default 'text',
  add column if not exists media_path text,
  add column if not exists duration_seconds integer;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'messages_message_type_check'
      and conrelid = 'public.messages'::regclass
  ) then
    alter table public.messages
      add constraint messages_message_type_check
      check (message_type in ('text', 'voice'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'messages_voice_metadata_check'
      and conrelid = 'public.messages'::regclass
  ) then
    alter table public.messages
      add constraint messages_voice_metadata_check
      check (
        (message_type = 'text' and media_path is null and duration_seconds is null)
        or
        (message_type = 'voice' and media_path is not null and duration_seconds between 1 and 600)
      );
  end if;
end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'message-voice-notes',
  'message-voice-notes',
  false,
  26214400,
  array['audio/webm', 'audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg', 'audio/mpeg', 'audio/wav']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Conversation members can upload voice notes" on storage.objects;
create policy "Conversation members can upload voice notes"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'message-voice-notes'
  and (storage.foldername(name))[2] = auth.uid()::text
  and exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id::text = (storage.foldername(name))[1]
      and cm.user_id = auth.uid()
  )
);

drop policy if exists "Conversation members can read voice notes" on storage.objects;
create policy "Conversation members can read voice notes"
on storage.objects for select to authenticated
using (
  bucket_id = 'message-voice-notes'
  and exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id::text = (storage.foldername(name))[1]
      and cm.user_id = auth.uid()
  )
);

drop policy if exists "Owners can delete their voice notes" on storage.objects;
create policy "Owners can delete their voice notes"
on storage.objects for delete to authenticated
using (
  bucket_id = 'message-voice-notes'
  and (storage.foldername(name))[2] = auth.uid()::text
  and exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id::text = (storage.foldername(name))[1]
      and cm.user_id = auth.uid()
  )
);
