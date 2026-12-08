# Live posts and notifications migration

## Required database step

Before testing the live feed or notifications, apply this migration to the Supabase project connected to Grootplus:

`supabase/migrations/202612080001_live_posts_notifications.sql`

In Supabase:
1. Open the Grootplus project.
2. Open **SQL Editor** and create a new query.
3. Copy the complete migration file into the query editor.
4. Run it once and confirm there are no SQL errors.

The migration is additive. It creates the post-media bucket, comment likes, notification records and event triggers; enables Realtime for the social feed; and adds secure 15-minute post/comment edit functions. It does not publish the Vercel preview to production.

## What creates notifications

Database triggers create notifications when a member:
- follows another member;
- likes a post;
- comments on a post;
- likes a comment;
- sends a message to a conversation member.

The notification table is readable only by its recipient. Members can update only the read timestamp. The notification badge and notification list subscribe to Supabase Realtime.

## Media

The `grootplus-posts` bucket accepts public delivery of uploaded post media. Uploads are restricted to the authenticated member's own folder and limited to 50 MB. Use a separate private bucket for sensitive content; do not upload private documents here.
