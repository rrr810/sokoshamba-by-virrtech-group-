-- Resilient handle_new_user trigger with exception handling
create or replace function public.handle_new_user()
returns trigger
security definer set search_path = public
language plpgsql
as $$
begin
  insert into public.profiles (id, full_name, email, phone, account_type, county, location)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.email,
    coalesce(new.raw_user_meta_data->>'phone', ''),
    coalesce(new.raw_user_meta_data->>'account_type', 'buyer'),
    coalesce(new.raw_user_meta_data->>'county', 'Nairobi'),
    coalesce(new.raw_user_meta_data->>'location', '')
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = coalesce(public.profiles.full_name, excluded.full_name);

  if (coalesce(new.raw_user_meta_data->>'account_type', '') = 'rider') then
    insert into public.rider_profiles (id, active_county)
    values (new.id, coalesce(new.raw_user_meta_data->>'county', 'Nairobi'))
    on conflict (id) do nothing;
  end if;

  return new;
exception
  when others then
    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
