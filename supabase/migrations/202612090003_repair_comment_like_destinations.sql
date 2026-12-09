-- Repair legacy "liked your comment" notifications.
-- First use the typed comment_id when present; otherwise recover only an
-- unambiguous comment_likes event by actor, recipient-owned post and timestamp.

update public.notifications n
set destination_type = 'comment',
    destination_id = n.comment_id
where n.type = 'comment_like'
  and n.comment_id is not null
  and (
    n.destination_type is distinct from 'comment'
    or n.destination_id is distinct from n.comment_id
  );

do $$
begin
  if to_regclass('public.comment_likes') is not null then
    execute $sql$
      with candidates as (
        select n.id as notification_id,
               cl.comment_id,
               c.post_id,
               count(*) over (partition by n.id) as candidate_count
        from public.notifications n
        join public.comment_likes cl
          on cl.user_id = n.actor_id
         and cl.created_at between n.created_at - interval '5 minutes'
                               and n.created_at + interval '5 minutes'
        join public.comments c on c.id = cl.comment_id
        join public.posts p on p.id = c.post_id
        where n.type = 'comment_like'
          and n.comment_id is null
          and n.destination_id is null
          and p.author_id = n.recipient_id
      ),
      unique_candidates as (
        select notification_id, comment_id
        from candidates
        where candidate_count = 1
      )
      update public.notifications n
      set comment_id = u.comment_id,
          post_id = c.post_id,
          destination_type = 'comment',
          destination_id = u.comment_id
      from unique_candidates u
      join public.comments c on c.id = u.comment_id
      where n.id = u.notification_id
    $sql$;
  end if;
end;
$$;

-- Keep comment-like destinations explicit on all future rows. The shared
-- destination trigger already maps comment_id to the comment destination.
