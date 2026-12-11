-- Private document attachments for Grootplus conversations.
-- Run after 202612110002_chat_media.sql and the voice/reply migrations.
-- All chat file buckets stay within the Supabase Free Plan 50 MB per-file limit.

alter table public.messages
  add column if not exists file_name text;

alter table public.messages
  drop constraint if exists messages_message_type_check,
  drop constraint if exists messages_media_metadata_check;

alter table public.messages
  add constraint messages_message_type_check
  check (message_type in ('text', 'voice', 'image', 'video', 'file'));

alter table public.messages
  add constraint messages_media_metadata_check
  check (
    (
      message_type = 'text'
      and media_path is null
      and duration_seconds is null
      and media_mime_type is null
      and media_size_bytes is null
      and file_name is null
    )
    or
    (
      message_type = 'voice'
      and media_path is not null
      and duration_seconds between 1 and 600
      and media_mime_type is null
      and media_size_bytes is null
      and file_name is null
    )
    or
    (
      message_type = 'image'
      and media_path is not null
      and duration_seconds is null
      and media_mime_type in ('image/jpeg', 'image/png', 'image/webp', 'image/gif')
      and media_size_bytes between 1 and 20971520
      and file_name is null
    )
    or
    (
      message_type = 'video'
      and media_path is not null
      and duration_seconds is null
      and media_mime_type in ('video/mp4', 'video/webm', 'video/quicktime')
      and media_size_bytes between 1 and 52428800
      and file_name is null
    )
    or
    (
      message_type = 'file'
      and media_path is not null
      and duration_seconds is null
      and media_mime_type in (
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'text/csv',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'text/plain',
        'application/rtf'
      )
      and media_size_bytes between 1 and 52428800
      and file_name is not null
    )
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'message-files',
  'message-files',
  false,
  52428800,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/csv',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain',
    'application/rtf'
  ]
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Conversation members can upload chat files" on storage.objects;
create policy "Conversation members can upload chat files"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'message-files'
  and (storage.foldername(name))[2] = auth.uid()::text
  and exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id::text = (storage.foldername(name))[1]
      and cm.user_id = auth.uid()
  )
);

drop policy if exists "Conversation members can read chat files" on storage.objects;
create policy "Conversation members can read chat files"
on storage.objects for select to authenticated
using (
  bucket_id = 'message-files'
  and exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id::text = (storage.foldername(name))[1]
      and cm.user_id = auth.uid()
  )
);

drop policy if exists "Owners can delete their chat files" on storage.objects;
create policy "Owners can delete their chat files"
on storage.objects for delete to authenticated
using (
  bucket_id = 'message-files'
  and (storage.foldername(name))[2] = auth.uid()::text
  and exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id::text = (storage.foldername(name))[1]
      and cm.user_id = auth.uid()
  )
);

-- If the previous oversized migration was already applied, bring its bucket back
-- within the Free Plan cap as well.
update storage.buckets
set public = false,
    file_size_limit = 52428800,
    allowed_mime_types = array[
      'image/jpeg', 'image/png', 'image/webp', 'image/gif',
      'video/mp4', 'video/webm', 'video/quicktime'
    ]
where id = 'message-media';
