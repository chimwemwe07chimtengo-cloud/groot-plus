-- Enforce the 15-minute edit window at the database permission layer.
-- The client must use public.edit_post(...) and public.edit_comment(...).
-- Those SECURITY DEFINER functions verify ownership and creation time.

revoke update on table public.posts from authenticated;
revoke update on table public.comments from authenticated;
