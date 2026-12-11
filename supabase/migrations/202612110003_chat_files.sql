-- Private photo and video sharing in Grootplus conversations.
-- Run after the voice-message and reply migrations.

alter table public.messages
  add column if not exists media_mime_type text,
  add column if not exists media_size_bytes bigint;

alter table public.messages
  drop constraint if exists messages_message_type_check,
  drop constraint if exists messages_voice_metadata_check,
  drop constraint if exists messages_media_metadata_check;

alter table public.messages
  add constraint messages_message_type_check
  check (message_type in ('text', 'voice', 'image', 'video'));

alter table public.messages
  add constraint messages_media_metadata_check
  check (
    (
      message_type = 'text'
      and media_path is null
      and duration_seconds is null
      and media_mime_type is null
      and media_size_bytes is null
    )
    or
    (
      message_type = 'voice'
      and media_path is not null
      and duration_seconds between 1 and 600
      and media_mime_type is null
      and media_size_bytes is null
    )
    or
    (
      message_type = 'image'
      and media_path is not null
      and duration_seconds is null
      and media_mime_type in ('image/jpeg', 'image/png', 'image/webp', 'image/gif')
      and media_size_bytes between 1 and 20971520
    )
    or
    (
      message_type = 'video'
      and media_path is not null
      and duration_seconds is null
      and media_mime_type in ('video/mp4', 'video/webm', 'video/quicktime')
      and media_size_bytes between 1 and 1073741824
    )
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'message-media',
  'message-media',
  false,
  1073741824,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Conversation members can upload chat media" on storage.objects;
create policy "Conversation members can upload chat media"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'message-media'
  and (storage.foldername(name))[2] = auth.uid()::text
  and exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id::text = (storage.foldername(name))[1]
      and cm.user_id = auth.uid()
  )
);

drop policy if exists "Conversation members can read chat media" on storage.objects;
create policy "Conversation members can read chat media"
on storage.objects for select to authenticated
using (
  bucket_id = 'message-media'
  and exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id::text = (storage.foldername(name))[1]
      and cm.user_id = auth.uid()
  )
);

drop policy if exists "Owners can delete their chat media" on storage.objects;
create policy "Owners can delete their chat media"
on storage.objects for delete to authenticated
using (
  bucket_id = 'message-media'
  and (storage.foldername(name))[2] = auth.uid()::text
  and exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id::text = (storage.foldername(name))[1]
      and cm.user_id = auth.uid()
  )
);

-- Keep existing chat media buckets aligned when the earlier media migration
-- has already been applied before this document migration.
update storage.buckets
set file_size_limit = 1073741824,
    allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime']
where id = 'message-media';
