-- Ensure every newly authenticated member receives a profile row.
-- Replaces the initial trigger function with safer metadata fallbacks.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  resolved_display_name text;
begin
  resolved_display_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    nullif(trim(new.raw_user_meta_data->>'display_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Grootplus member'
  );

  insert into public.profiles (id, display_name)
  values (new.id, resolved_display_name)
  on conflict (id) do nothing;

  return new;
end;
$$;

-- The existing on_auth_user_created trigger continues to call this function.
