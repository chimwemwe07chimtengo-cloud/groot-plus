-- Allow existing notification types plus comment-reply notifications.
-- Preserve legacy likes and message notifications while adding replies.

alter table public.notifications
  drop constraint if exists notifications_type_check;

alter table public.notifications
  add constraint notifications_type_check
  check (type in (
    'comment',
    'comment_like',
    'message',
    'post_like',
    'reply'
  ));
