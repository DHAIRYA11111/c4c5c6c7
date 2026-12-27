-- Guest sessions retain the existing per-user RLS and payment ownership checks.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id,email,full_name) values (new.id,coalesce(new.email,'guest-'||new.id::text||'@guest.invalid'),coalesce(new.raw_user_meta_data ->> 'full_name',''))
  on conflict (id) do update set email=excluded.email,full_name=coalesce(nullif(excluded.full_name,''),profiles.full_name);
  return new;
end; $$;
