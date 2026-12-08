-- Grootplus interests and private-profile follow requests.
-- Additive migration; does not modify existing tables or production data.

create table if not exists public.interest_topics (
  id text primary key,
  label text not null,
  category text not null,
  sort_order integer not null default 0,
  is_active boolean not null default true
);

insert into public.interest_topics (id,label,category,sort_order) values
('technology','Technology','Technology',10),
('programming','Programming & software','Technology',20),
('art-design','Art & design','Creativity',30),
('photography','Photography','Creativity',40),
('music','Music','Entertainment',50),
('film-tv','Film & television','Entertainment',60),
('books-writing','Books & writing','Learning',70),
('education','Education & learning','Learning',80),
('science','Science','Learning',90),
('business','Business & entrepreneurship','Business',100),
('finance','Personal finance','Business',110),
('careers','Careers & jobs','Business',120),
('agriculture','Agriculture','Community',130),
('health-wellness','Health & wellbeing','Lifestyle',140),
('fitness-sport','Fitness & sport','Lifestyle',150),
('food-cooking','Food & cooking','Lifestyle',160),
('travel-culture','Travel & culture','Lifestyle',170),
('fashion-beauty','Fashion & beauty','Lifestyle',180),
('gaming','Gaming','Entertainment',190),
('community','Community development','Community',200),
('environment','Environment & climate','Community',210),
('news-current','News & current affairs','Community',220),
('faith-reflection','Faith & reflection','Lifestyle',230),
('parenting-family','Family & parenting','Lifestyle',240),
('language','Languages','Learning',250)
on conflict (id) do update set label=excluded.label, category=excluded.category, sort_order=excluded.sort_order;

create table if not exists public.profile_interests (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  interest_id text not null references public.interest_topics(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (profile_id, interest_id)
);

create table if not exists public.follow_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  target_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (requester_id,target_id),
  check (requester_id <> target_id)
);

alter table public.interest_topics enable row level security;
alter table public.profile_interests enable row level security;
alter table public.follow_requests enable row level security;

create policy "Signed-in users can read active interest topics"
on public.interest_topics for select to authenticated using (is_active = true);

create policy "Members can read their own interests"
on public.profile_interests for select to authenticated using (profile_id = auth.uid());

create policy "Members can add their own interests"
on public.profile_interests for insert to authenticated with check (profile_id = auth.uid());

create policy "Members can remove their own interests"
on public.profile_interests for delete to authenticated using (profile_id = auth.uid());

create policy "Participants can view follow requests"
on public.follow_requests for select to authenticated
using (requester_id = auth.uid() or target_id = auth.uid());

create policy "Members can request to follow"
on public.follow_requests for insert to authenticated
with check (requester_id = auth.uid() and status = 'pending');

create policy "Requesters can cancel pending requests"
on public.follow_requests for update to authenticated
using (requester_id = auth.uid() and status = 'pending')
with check (requester_id = auth.uid() and status = 'cancelled');

create policy "Profile owners can accept or decline requests"
on public.follow_requests for update to authenticated
using (target_id = auth.uid() and status = 'pending')
with check (target_id = auth.uid() and status in ('accepted','declined'));

create or replace function public.accept_follow_request()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.status = 'accepted' and old.status = 'pending' then
    insert into public.follows (follower_id, following_id)
    values (new.requester_id, new.target_id)
    on conflict do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists follow_request_accept_trigger on public.follow_requests;
create trigger follow_request_accept_trigger
after update of status on public.follow_requests
for each row execute function public.accept_follow_request();

create index if not exists profile_interests_interest_idx on public.profile_interests (interest_id);
create index if not exists follow_requests_target_status_idx on public.follow_requests (target_id,status);
