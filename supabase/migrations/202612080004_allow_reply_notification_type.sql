-- Allow both post-comment and comment-reply notifications.
-- The notifications table existed before the reply feature, so its original
-- type constraint must be updated explicitly.

alter table public.notifications
  drop constraint if exists notifications_type_check;

alter table public.notifications
  add constraint notifications_type_check
  check (type in ('comment', 'reply'));
