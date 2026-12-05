-- Grootplus initial Supabase schema.
-- Run in Supabase SQL Editor after creating the project.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  display_name text not null default '',
  bio text not null default '',
  avatar_url text,
  cover_url text,
  website_url text,
  is_private boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null default '',
  media_url text,
  media_type text check (media_type in ('image','video')),
  visibility text not null default 'public' check (visibility in ('public','followers','private')),
  created_at timestamptz not null default now()
);

create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create table if not exists public.post_likes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  organisation text not null,
  location text not null,
  employment_type text not null,
  compensation text,
  description text not null,
  requirements text,
  application_instructions text,
  verification_status text not null default 'unverified' check (verification_status in ('unverified','pending','verified','rejected')),
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('profile','post','comment','job')),
  target_id uuid not null,
  reason text not null,
  details text,
  status text not null default 'open',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.follows enable row level security;
alter table public.post_likes enable row level security;
alter table public.comments enable row level security;
alter table public.jobs enable row level security;
alter table public.reports enable row level security;

create policy "Profiles are viewable by signed-in users" on public.profiles for select to authenticated using (not is_private or id = auth.uid());
create policy "Users create own profile" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "Users update own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "Public posts visible to signed-in users" on public.posts for select to authenticated using (visibility = 'public' or author_id = auth.uid() or (visibility = 'followers' and exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.following_id = author_id)));
create policy "Users create own posts" on public.posts for insert to authenticated with check (author_id = auth.uid());
create policy "Users edit own posts" on public.posts for update to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy "Users delete own posts" on public.posts for delete to authenticated using (author_id = auth.uid());
create policy "Follow relationships visible to participants" on public.follows for select to authenticated using (follower_id = auth.uid() or following_id = auth.uid());
create policy "Users follow as themselves" on public.follows for insert to authenticated with check (follower_id = auth.uid());
create policy "Users unfollow as themselves" on public.follows for delete to authenticated using (follower_id = auth.uid());
create policy "Likes visible on viewable posts" on public.post_likes
for select to authenticated
using (
  exists (
    select 1 from public.posts p
    where p.id = post_likes.post_id
      and (
        p.visibility = 'public'
        or p.author_id = auth.uid()
        or (
          p.visibility = 'followers'
          and exists (
            select 1 from public.follows f
            where f.follower_id = auth.uid()
              and f.following_id = p.author_id
          )
        )
      )
  )
);
create policy "Users like as themselves" on public.post_likes for insert to authenticated with check (user_id = auth.uid());
create policy "Users remove own likes" on public.post_likes for delete to authenticated using (user_id = auth.uid());
create policy "Comments visible on viewable posts" on public.comments
for select to authenticated
using (
  exists (
    select 1 from public.posts p
    where p.id = comments.post_id
      and (
        p.visibility = 'public'
        or p.author_id = auth.uid()
        or (
          p.visibility = 'followers'
          and exists (
            select 1 from public.follows f
            where f.follower_id = auth.uid()
              and f.following_id = p.author_id
          )
        )
      )
  )
);
create policy "Users create own comments" on public.comments for insert to authenticated with check (author_id = auth.uid());
create policy "Users edit own comments" on public.comments for update to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy "Users delete own comments" on public.comments for delete to authenticated using (author_id = auth.uid());
create policy "Jobs visible to signed-in users" on public.jobs for select to authenticated using (true);
create policy "Employers create own jobs" on public.jobs for insert to authenticated with check (employer_id = auth.uid());
create policy "Employers update own jobs" on public.jobs for update to authenticated using (employer_id = auth.uid()) with check (employer_id = auth.uid());
create policy "Employers delete own jobs" on public.jobs for delete to authenticated using (employer_id = auth.uid());
create policy "Users submit reports as themselves" on public.reports for insert to authenticated with check (reporter_id = auth.uid());
create policy "Users view own reports" on public.reports for select to authenticated using (reporter_id = auth.uid());

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();
